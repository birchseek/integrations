// Runs each part of the app against a BirchSeek test server.
// Usage: live.js APP_FOLDER, where the folder is a copy of the app that calls the test server, with
//   BIRCHSEEK_SEED   JSON: a token with all scopes, and the IDs of a project and its connector
//   BIRCHSEEK_STATE  a command that puts a run at a gate: `park RUN GATE`

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';

import zapier from 'zapier-platform-core';

const { default: App } = await import(resolve(process.argv[2], 'index.js'));
const seed = JSON.parse(process.env.BIRCHSEEK_SEED);
const park = (...args) => execFileSync(process.env.BIRCHSEEK_STATE, ['park', ...args], { stdio: 'ignore' });
const tester = zapier.createAppTester(App);
const run = async (part, inputData = {}, meta = {}) => {
  const bundle = { authData: { api_token: seed.token }, inputData: { project_id: seed.project, ...inputData }, meta };
  const result = await tester(part.operation?.perform ?? part, bundle);
  console.log(`ok: ${part.key ?? 'test'}`);
  return result;
};
const { triggers, creates, searches } = App;

assert.match((await run(App.authentication.test)).email, /@/);
assert.ok((await run(triggers.project_list)).some(({ id }) => id === seed.project));
assert.deepEqual((await run(triggers.connector_list)).map(({ id }) => id), [seed.connector]);
assert.ok((await run(triggers.article_published)).length >= 3);
assert.equal((await run(triggers.article_published, {}, { isLoadingSample: true })).length, 3);

const [article] = await run(searches.find_article, { text: 'live-article-1', status: 'published' });
assert.match(article.html, /<h2>/);
assert.equal((await run(searches.find_project, { text: 'acme' }))[0].id, seed.project);
assert.equal((await run(creates.add_keywords, { phrases: [`zap ${randomUUID()}`] })).added, 1);

const start = { topic: `zap ${randomUUID()}`, unique_key: randomUUID(), ai_images: false };
const started = await run(creates.start_article, start);
assert.equal((await run(creates.start_article, start)).id, started.id);
await assert.rejects(run(creates.start_article, { ...start, topic: 'other' }), /key/i);

park(started.id, 'draft_review');
const [wait] = await run(triggers.run_waiting);
assert.equal(wait.run_id, started.id);
assert.equal(wait.gate_name, 'Draft');
await assert.rejects(run(creates.approve_gate, { run_id: started.id, gate: 'draft_review' }), /not green/);
await assert.rejects(
  run(creates.approve_gate, { run_id: started.id, gate: 'publish_approval', connector_id: seed.connector }),
  (error) => (console.log(`refusal: ${JSON.parse(error.message).message}`), true),
);
console.log('ok: live');
