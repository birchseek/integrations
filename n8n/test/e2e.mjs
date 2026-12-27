// Makes a workflow with the trigger in a running n8n, sends the delivery suite, and reads the
// executions. Usage: e2e.mjs URL

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const url = process.argv[2];
const SECRET = 'whsec_n8n_test_0123456789abcdef';
const tool = new URL('../../tools/deliver.mjs', import.meta.url).pathname;
const fixture = JSON.parse(readFileSync(new URL('../../fixtures/article.json', import.meta.url), 'utf8'));

let cookie = '';
async function call(method, path, body, { allowFailure = false } = {}) {
	const response = await fetch(`${url}/rest${path}`, {
		method,
		headers: { 'content-type': 'application/json', cookie, 'browser-id': 'test' },
		body: body && JSON.stringify(body),
	});
	const text = await response.text();
	if (!response.ok && allowFailure) return null;
	assert.ok(response.ok, `${method} ${path}: ${response.status} ${text.slice(0, 500)}`);
	const set = response.headers.getSetCookie().map((c) => c.split(';')[0]);
	if (set.length > 0) cookie = set.join('; ');
	return JSON.parse(text).data;
}

const person = { email: 'a@example.com', password: 'Password1234' };
await call('POST', '/owner/setup', { ...person, firstName: 'A', lastName: 'B' });

const data = { signingSecret: SECRET };
const type = 'birchSeekWebhookApi';
const credential = await call('POST', '/credentials', { name: 'BirchSeek', type, data });
const test = (signingSecret) =>
	call('POST', '/credentials/test', { credentials: { id: credential.id, name: 'x', type, data: { signingSecret } } });
assert.equal((await test(SECRET)).status, 'OK');
assert.equal((await test('hello')).status, 'Error');

const webhookId = randomUUID();
const trigger = {
	id: randomUUID(),
	name: 'BirchSeek Trigger',
	type: 'n8n-nodes-birchseek.birchSeekTrigger',
	typeVersion: 1,
	position: [0, 0],
	webhookId,
	parameters: { options: { publicUrl: 'https://example.com/blog/{slug}' } },
	credentials: { [type]: { id: credential.id, name: 'BirchSeek' } },
};
const next = { id: randomUUID(), name: 'Next', type: 'n8n-nodes-base.noOp', typeVersion: 1, position: [220, 0], parameters: {} };
const workflow = await call('POST', '/workflows', {
	name: 'Articles',
	nodes: [trigger, next],
	connections: { [trigger.name]: { main: [[{ node: 'Next', type: 'main', index: 0 }]] } },
	settings: { executionOrder: 'v1', saveDataSuccessExecution: 'all' },
	active: false,
});
const { versionId } = workflow;
(await call('POST', `/workflows/${workflow.id}/activate`, { versionId }, { allowFailure: true })) ??
	(await call('PATCH', `/workflows/${workflow.id}`, { active: true, versionId }));

const endpoint = `${url}/webhook/${webhookId}/birchseek`;
const suite = spawnSync(process.execPath, [tool, '--url', endpoint, '--secret', SECRET, '--suite'], { encoding: 'utf8' });
console.log(suite.stdout, suite.stderr);
// n8n answers 422 to a body that is not JSON before the node runs.
const failed = suite.stdout.split('\n').filter((line) => line.startsWith('FAIL'));
assert.equal(failed.length, 1);
assert.match(failed[0], /not JSON answers 400: got {"status":422/);

const t = Math.floor(Date.now() / 1000);
const id = randomUUID();
const body = JSON.stringify({ ...fixture, article: { ...fixture.article, id } });
const response = await fetch(endpoint, {
	method: 'POST',
	headers: {
		'content-type': 'application/json',
		'x-birchseek-delivery-id': randomUUID(),
		'x-birchseek-signature': `t=${t},v1=${createHmac('sha256', SECRET).update(`${t}.${body}`).digest('hex')}`,
	},
	body,
});
assert.deepEqual(await response.json(), {
	ok: true,
	id,
	status: 'published',
	url: `https://example.com/blog/${fixture.article.slug}`,
});

await new Promise((resolve) => setTimeout(resolve, 3000));
const { results } = await call('GET', '/executions');
// The suite sends two articles and one repeated delivery. A ping, a test and a refused delivery start nothing.
assert.equal(results.length, 3);
assert.ok(results.every((execution) => execution.status === 'success'));
const last = await call('GET', `/executions/${results[0].id}`);
assert.ok(last.data.includes(id) && last.data.includes(fixture.article.title));
assert.ok(!last.data.includes(SECRET));
console.log('ok: executions');
