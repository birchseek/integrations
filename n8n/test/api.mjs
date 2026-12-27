// Runs each operation of the action node in a running n8n against a BirchSeek test server.
// Usage: api.mjs URL, with
//   BIRCHSEEK_API    base URL of the test server's API
//   BIRCHSEEK_SEED   JSON: a token with all scopes, and the IDs of a project with 25 or more
//                    keywords, 3 published articles and a tested connector, and of 1 article
//   BIRCHSEEK_STATE  a command that puts a run in a state: `park RUN GATE` or `fail RUN`

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { connect } from './n8n.mjs';

const url = process.argv[2];
const seed = JSON.parse(process.env.BIRCHSEEK_SEED);
const state = (...args) => execFileSync(process.env.BIRCHSEEK_STATE, args, { stdio: 'ignore' });
const projectId = seed.project;

const n8n = await connect(url);
const type = 'birchSeekApi';
const credential = await n8n.credential(type, { apiToken: seed.token });
const credentials = { [type]: { id: credential.id, name: 'BirchSeek' } };
assert.equal((await n8n.testCredential(credential.id, type, { apiToken: seed.token })).status, 'OK');
assert.equal((await n8n.testCredential(credential.id, type, { apiToken: 'bsk_mcp_no' })).status, 'Error');

const nodeType = { name: 'n8n-nodes-birchseek.birchSeek', version: 1 };
async function options(methodName, currentNodeParameters) {
	const body = { path: 'x', nodeTypeAndVersion: nodeType, methodName, currentNodeParameters, credentials };
	return await n8n.call('POST', '/dynamic-node-parameters/options', body);
}
assert.ok((await options('getProjects', {})).some((option) => option.value === projectId));
assert.deepEqual((await options('getConnectors', { projectId })).map((o) => o.value), [seed.connector]);

/** Runs the node once for each item, and answers with its output items. */
async function run(resource, operation, parameters, { items = [{}], node = {} } = {}) {
	const path = randomUUID();
	await n8n.activate([
		{ name: 'Webhook', type: 'n8n-nodes-base.webhook', typeVersion: 2, webhookId: path, parameters: { path, httpMethod: 'POST', responseMode: 'lastNode', responseData: 'allEntries' } },
		{ name: 'Split', type: 'n8n-nodes-base.splitOut', typeVersion: 1, parameters: { fieldToSplitOut: 'body.items', options: {} } },
		{ name: 'BirchSeek', type: nodeType.name, typeVersion: 1, credentials, parameters: { resource, operation, ...parameters }, ...node },
	]);
	const call = () =>
		fetch(`${url}/webhook/${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ items }),
		});
	let response = await call();
	// n8n 2 answers the activation before it registers the webhook.
	for (let tries = 0; response.status === 404 && tries < 40; tries++) {
		await new Promise((resolve) => setTimeout(resolve, 250));
		response = await call();
	}
	const output = await response.json();
	if (!response.ok) {
		const { results } = await n8n.call('GET', '/executions');
		const { data } = await n8n.call('GET', `/executions/${results[0].id}`);
		assert.fail(`${resource} ${operation}: ${JSON.stringify(output)} ${data.slice(-3000)}`);
	}
	console.log(`ok: ${resource} ${operation}`);
	return output;
}

const projects = await run('project', 'getAll', {});
assert.ok(projects.some((project) => project.id === projectId));
assert.equal((await run('project', 'get', { projectId }))[0].project.id, projectId);

const everything = await run('keyword', 'getAll', { projectId, returnAll: true });
assert.ok(everything.length >= 25);
assert.equal((await run('keyword', 'getAll', { projectId, limit: 3, filters: { status: 'suggested' } })).length, 3);
const phrase = `phrase ${randomUUID()}`;
const [added] = await run('keyword', 'add', { projectId, phrases: `${phrase}\n\n ${phrase} b ` });
assert.equal(added.added, 2);

const filters = { status: 'published', date_field: 'published', from: '2026-01-01T00:00:00' };
const articles = await run('article', 'getAll', { projectId, limit: 2, filters });
assert.equal(articles.length, 2);
assert.equal(articles[0].state, 'published');
const [article] = await run('article', 'get', { articleId: seed.article });
assert.match(article.html, /<h2>/);
const [raw] = await run('article', 'get', { articleId: seed.article, includeBody: false, simplify: false });
assert.equal(raw.article.id, seed.article);
assert.equal(raw.body, undefined);
assert.equal((await run('article', 'getClaims', { articleId: seed.article }))[0].claim_type, 'price');
await run('article', 'getResults', { articleId: seed.article });

const start = (parameters, more) => run('run', 'start', { projectId, ...parameters }, more);
const topics = [{ topic: `a ${randomUUID()}` }, { topic: `b ${randomUUID()}` }];
const started = await start({ topic: '={{ $json.topic }}' }, { items: topics });
assert.equal(new Set(started.map((r) => r.id)).size, 2);
assert.ok(started.every((r) => r.created === true && r.next_action.kind === 'wait'));
const cancel = async (runId) => assert.equal((await run('run', 'cancel', { runId }))[0].status, 'cancelled');
await cancel(started[1].id);

// The same key is one run, in different workflows too.
const own = { topic: `c ${randomUUID()}`, additionalFields: { idempotencyKey: randomUUID(), title_override: 'A title', reference_url: '' } };
const [first] = await start(own);
const [again] = await start(own);
assert.equal(again.id, first.id);
assert.equal(again.created, false);
await cancel(first.id);

const [byKeyword] = await start({ subject: 'keyword', opportunityId: everything[0].id });
await cancel(byKeyword.id);

const runId = started[0].id;
state('park', runId, 'brief_approval');
const [waiting] = await run('run', 'get', { runId });
assert.equal(waiting.next_action.gate, 'brief_approval');
const parked = await run('run', 'getAll', { projectId, filters: { status: 'awaiting_approval' } });
assert.deepEqual(parked.map((r) => r.id), [runId]);

// A refusal has the API's own words, and an item that fails does not stop the others.
const [refused] = await run('run', 'approveGate', { runId, gate: 'draft_review' }, { node: { onError: 'continueRegularOutput' } });
assert.match(refused.error, /draft_review/);

state('park', runId, 'publish_approval');
const publish = { runId, gate: 'publish_approval', projectId, connectorId: seed.connector, publishOptions: { publishDate: '2099-01-15T09:00:00', slug: 'x' } };
const [blocked] = await run('run', 'approveGate', publish, { node: { onError: 'continueRegularOutput' } });
assert.match(blocked.error, /not green/);
assert.equal((await run('run', 'rejectGate', { runId, gate: 'publish_approval', note: 'no' }))[0].status, 'cancelled');

const [research] = await start({ subject: 'research' });
state('park', research.id, 'topic_approval');
const topic = { runId: research.id, gate: 'topic_approval', topicOpportunityId: everything[1].id };
assert.equal((await run('run', 'approveGate', topic))[0].status, 'running');
state('fail', research.id);
assert.equal((await run('run', 'retry', { runId: research.id }))[0].status, 'running');
await cancel(research.id);
console.log('ok: action node');
