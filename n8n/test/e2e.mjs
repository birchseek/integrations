// Makes a workflow with the trigger in a running n8n, sends the delivery suite, and reads the
// executions. Usage: e2e.mjs URL

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { connect } from './n8n.mjs';

const url = process.argv[2];
const SECRET = 'whsec_n8n_test_0123456789abcdef';
const tool = new URL('../../tools/deliver.mjs', import.meta.url).pathname;
const fixture = JSON.parse(readFileSync(new URL('../../fixtures/article.json', import.meta.url), 'utf8'));

const n8n = await connect(url);

const data = { signingSecret: SECRET };
const type = 'birchSeekWebhookApi';
const credential = await n8n.credential(type, data);
const test = (signingSecret) => n8n.testCredential(credential.id, type, { signingSecret });
assert.equal((await test(SECRET)).status, 'OK');
assert.equal((await test('hello')).status, 'Error');

const webhookId = randomUUID();
await n8n.activate([
	{
		name: 'BirchSeek Trigger',
		type: 'n8n-nodes-birchseek.birchSeekTrigger',
		typeVersion: 1,
		webhookId,
		parameters: { options: { publicUrl: 'https://example.com/blog/{slug}' } },
		credentials: { [type]: { id: credential.id, name: 'BirchSeek' } },
	},
	{ name: 'Next', type: 'n8n-nodes-base.noOp', typeVersion: 1 },
]);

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
const { results } = await n8n.call('GET', '/executions');
// The suite sends two articles and one repeated delivery. A ping, a test and a refused delivery start nothing.
assert.equal(results.length, 3);
assert.ok(results.every((execution) => execution.status === 'success'));
const last = await n8n.call('GET', `/executions/${results[0].id}`);
assert.ok(last.data.includes(id) && last.data.includes(fixture.article.title));
assert.ok(!last.data.includes(SECRET));
console.log('ok: executions');
