// Runs each action and source against a BirchSeek test server.
// Usage: live.mjs COMPONENTS, where COMPONENTS is a copy of `birchseek/` that calls the test server and
// can load @pipedream/platform, with
//   BIRCHSEEK_SEED   JSON: a token with all scopes, and the IDs of a project, its connector and an article
//   BIRCHSEEK_STATE  a command that puts a run in a state: `park RUN GATE` or `fail RUN`

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(process.argv[2]);
const seed = JSON.parse(process.env.BIRCHSEEK_SEED);
const state = (...args) => execFileSync(process.env.BIRCHSEEK_STATE, args, { stdio: 'ignore' });
const load = async (path) => (await import(resolve(root, path))).default;
const { methods, propDefinitions } = await load('birchseek.app.mjs');
const app = { ...methods, $auth: { api_token: seed.token } };
const left = new Set(readdirSync(resolve(root, 'actions')));

async function action(name, props = {}) {
	const component = await load(`actions/${name}/${name}.mjs`);
	for (const prop of Object.keys(props)) assert.ok(component.props[prop], `${name}: ${prop}`);
	const summaries = [];
	const $ = { export: (key, value) => summaries.push([key, value]) };
	const result = await component.run.call({ ...component.methods, birchseek: app, ...props }, { $ });
	assert.equal(summaries.length, 1);
	assert.equal(summaries[0][0], '$summary');
	console.log(`ok: ${name}: ${summaries[0][1]}`);
	left.delete(name);
	return result;
}

function source(component, props) {
	const db = new Map();
	const emitted = [];
	const self = {
		...component.methods,
		...props,
		birchseek: app,
		db: { get: (key) => db.get(key), set: (key, value) => db.set(key, value) },
		$emit: (event, meta) => emitted.push({ event, meta }),
	};
	return async () => {
		emitted.length = 0;
		await component.run.call(self);
		return [...emitted];
	};
}

const project = { projectId: seed.project };
const options = (name, args = {}) => propDefinitions[name].options.call(app, { ...project, ...args });
assert.ok((await options('projectId')).some(({ value }) => value === seed.project));
assert.deepEqual((await options('connectorId')).map(({ value }) => value), [seed.connector]);
const keywords = await options('keywordId');
assert.ok(keywords.options.length >= 25);
assert.deepEqual(await options('keywordId', { prevContext: keywords.context }), []);
assert.ok((await options('articleId')).options.length >= 3);

assert.ok((await action('list-projects')).length > 0);
assert.equal((await action('list-connectors', project))[0].id, seed.connector);
assert.equal((await action('list-keywords', { ...project, maxResults: 3 })).length, 3);
assert.equal((await action('add-keywords', { ...project, phrases: [`pd ${randomUUID()}`] })).added, 1);
assert.equal((await action('list-articles', { ...project, state: 'published', maxResults: 2 })).length, 2);
assert.match((await action('get-article', { articleId: seed.article, includeBody: true })).body.html, /<h2>/);
assert.equal((await action('list-article-claims', { articleId: seed.article })).length, 1);

const published = source(await load('sources/new-article-published/new-article-published.mjs'), project);
const first = await published();
assert.equal(first.length, 3);
assert.ok(first[0].meta.ts < first[2].meta.ts);
// Only the newest one comes again, and `dedupe: "unique"` drops it.
assert.deepEqual((await published()).map(({ meta }) => meta.id), [first[2].meta.id]);
console.log('ok: new-article-published');

const requests = source(await load('sources/new-approval-request/new-approval-request.mjs'), project);
assert.deepEqual(await requests(), []);
const start = { ...project, topic: `pd ${randomUUID()}`, idempotencyKey: randomUUID(), aiImages: false };
await assert.rejects(action('start-article', project), /either a topic or a keyword/);
const { run } = await action('start-article', start);
assert.equal((await action('start-article', start)).created, false);
state('park', run.id, 'draft_review');
const [request] = await requests();
assert.equal(request.event.run.id, run.id);
assert.ok(request.meta.id && request.meta.id.length <= 64);
assert.equal((await requests())[0].meta.id, request.meta.id);
console.log('ok: new-approval-request');

assert.equal((await action('list-runs', { ...project, status: 'awaiting_approval' }))[0].id, run.id);
assert.equal((await action('get-run', { runId: run.id })).next_action.gate, 'draft_review');
const gate = (name, more) => ({ runId: run.id, gate: name, ...more });
await assert.rejects(action('approve-gate', gate('draft_review')), /not green/);
await assert.rejects(action('approve-gate', gate('publish_approval')), /needs a connector ID/);
state('park', run.id, 'topic_approval');
await action('approve-gate', gate('topic_approval', { keywordId: keywords.options[0].value }));
state('fail', run.id);
assert.equal((await action('retry-run', { runId: run.id })).run.status, 'running');
state('park', run.id, 'publish_approval');
assert.equal((await action('reject-gate', gate('publish_approval', { note: 'no' }))).run.status, 'cancelled');
const second = await action('start-article', { ...project, keywordId: keywords.options[1].value });
assert.equal((await action('cancel-run', { runId: second.run.id })).run.status, 'cancelled');
assert.deepEqual([...left], []);
console.log('ok: each action and source');
