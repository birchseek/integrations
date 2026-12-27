// Runs each module and RPC against a BirchSeek test server, through the small copy of Make's
// expression language in iml.js. It shows that the requests are correct, and not that Make runs them.
//   BIRCHSEEK_API    base URL of the test server's API
//   BIRCHSEEK_SEED   JSON: a token with all scopes, and the IDs of a project, its connector and an article
//   BIRCHSEEK_STATE  a command that puts a run in a state: `park RUN GATE` or `fail RUN`

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { app, component } from './app.js';
import { run } from './run.js';

const { BIRCHSEEK_API: api, BIRCHSEEK_STATE: command } = process.env;
const seed = JSON.parse(process.env.BIRCHSEEK_SEED);
const state = (...args) => execFileSync(command, args, { stdio: 'ignore' });
const left = new Set([...Object.keys(app.components.module), ...Object.keys(app.components.rpc)]);
const call = async (type, name, scope) => {
  const { communication } = component(type, name);
  const local = { ...communication, url: communication.url.replace('https://api.birchseek.com', new URL(api).origin) };
  const result = await run(local, { connection: { apiToken: seed.token }, ...scope }, api);
  left.delete(name);
  return result;
};
const module = (name, parameters = {}) => call('module', name, { parameters });
const rpc = (name) => call('rpc', name, { parameters: project });
const project = { project_id: seed.project };
const list = { ...project, limit: 10 };

const triggered = await call('module', 'watchPublishedArticles', { payload: { id: seed.article } });
assert.match(triggered.body.html, /<h2>/);
assert.ok(triggered.article.published_at instanceof Date);
assert.equal((await module('getArticle', { article_id: seed.article })).article.id, seed.article);
const dates = { date_field: 'published', from: new Date(Date.now() - 86_400_000 * 2) };
assert.equal((await module('searchArticles', { ...list, status: 'published', ...dates })).length, 3);
assert.equal((await module('listArticleClaims', { article_id: seed.article, limit: 5 })).length, 1);
assert.deepEqual(await module('listArticleResults', { article_id: seed.article, limit: 5 }), []);
assert.equal((await module('addKeywords', { ...project, phrases: [`make ${randomUUID()}`] })).added, 1);
assert.equal((await module('searchKeywords', { ...list, limit: 3 })).length, 3);
assert.ok((await module('listProjects', { limit: 5 })).some(({ id }) => id === seed.project));
assert.equal((await module('getProject', project)).project.id, seed.project);
const raw = await module('makeApiCall', { url: '/v1/api/me', method: 'GET', headers: [{ key: 'x-a', value: 'b' }], qs: [] });
assert.equal(raw.statusCode, 200);

const keywords = await rpc('listKeywordOptions');
assert.ok(keywords[0].label && keywords[0].value);
assert.deepEqual((await rpc('listConnectorOptions')).map(({ value }) => value), [seed.connector]);
assert.ok((await rpc('listProjectOptions')).length > 0);

const start = { ...project, subject: 'topic', topic: `make ${randomUUID()}`, idempotency_key: randomUUID(), ai_images: false };
const { run: first } = await module('startArticle', start);
assert.equal((await module('startArticle', start)).created, false);
state('park', first.id, 'draft_review');
assert.equal((await module('getRun', { run_id: first.id })).next_action.gate, 'draft_review');
assert.deepEqual((await module('searchRuns', { ...list, status: 'awaiting_approval' })).map(({ id }) => id), [first.id]);
assert.equal((await rpc('listWaitingRunOptions'))[0].value, first.id);
await assert.rejects(module('approveGate', { run_id: first.id, gate: 'draft_review' }), /\[409\] .*not green/s);
state('park', first.id, 'topic_approval');
const approved = await module('approveGate', { ...project, run_id: first.id, gate: 'topic_approval', opportunity_id: keywords[0].value });
assert.equal(approved.approved, true);
state('fail', first.id);
assert.equal((await module('retryRun', { run_id: first.id })).run.status, 'running');
state('park', first.id, 'publish_approval');
assert.equal((await module('rejectGate', { run_id: first.id, gate: 'publish_approval', note: 'no' })).run.status, 'cancelled');
const { run: second } = await module('startArticle', { ...start, topic: undefined, opportunity_id: keywords[1].value, idempotency_key: randomUUID() });
assert.equal((await module('cancelRun', { run_id: second.id })).run.status, 'cancelled');
assert.deepEqual([...left], []);
console.log('ok: each module and RPC');
