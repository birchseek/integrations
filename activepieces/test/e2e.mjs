// Installs a package in a running Activepieces and lets two flows use each trigger and action.
// Usage: e2e.mjs URL ARCHIVE PORT, where the package calls the mock API at PORT (see run.sh).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { mockApi } from './mock-api.mjs';

const [url, archive, port] = process.argv.slice(2);
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const { name: pieceName, version: pieceVersion } = manifest;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

let token;
async function call(method, path, body, { status } = {}) {
  const isForm = body instanceof FormData;
  const response = await fetch(`${url}/api/v1${path}`, {
    method,
    headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body && !isForm && { 'content-type': 'application/json' }) },
    body: isForm ? body : body && JSON.stringify(body),
  });
  const text = await response.text();
  assert.ok(status ? response.status === status : response.ok, `${method} ${path}: ${response.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : undefined;
}

const api = await mockApi(Number(port));

const person = { email: 'sam@acme.com', password: 'Password1234!', firstName: 'Sam', lastName: 'Acme', trackEvents: false, newsLetter: false };
const signedUp = await call('POST', '/authentication/sign-up', person);
token = signedUp.token;
const projectId = signedUp.projectId ?? (await call('GET', '/projects')).data[0].id;

const form = new FormData();
const fields = { packageType: 'ARCHIVE', scope: 'PLATFORM', pieceName, pieceVersion };
for (const [key, value] of Object.entries(fields)) form.set(key, value);
form.set('pieceArchive', new Blob([readFileSync(archive)]), 'piece.tgz');
await call('POST', '/pieces', form);
const piece = await call('GET', `/pieces/${pieceName}?version=${pieceVersion}&projectId=${projectId}`);
assert.equal(piece.displayName, 'BirchSeek');
assert.equal(Object.keys(piece.actions).length, 6);
console.log('ok: install');

const connection = (secret) => ({
  externalId: 'birchseek',
  displayName: 'BirchSeek',
  pieceName,
  pieceVersion,
  projectId,
  type: 'SECRET_TEXT',
  value: { type: 'SECRET_TEXT', secret_text: secret },
});
const refused = await call('POST', '/app-connections', connection('bsk_mcp_no'), { status: 400 });
assert.match(JSON.stringify(refused), /token is not valid/);
await call('POST', '/app-connections', connection(api.token));
console.log('ok: connection');

const auth = "{{connections['birchseek']}}";
const { options } = await call('POST', '/pieces/options', {
  projectId,
  pieceName,
  pieceVersion,
  actionOrTriggerName: 'start_article',
  propertyName: 'project_id',
  input: { auth },
});
assert.deepEqual(options.options, [{ value: api.project, label: 'Acme blog (acme.com)' }]);
console.log('ok: dropdown');

const lastUpdatedDate = new Date().toISOString();
const part = (type, key, name, input, propertySettings) => ({
  name,
  valid: true,
  displayName: name,
  lastUpdatedDate,
  type,
  ...(type === 'PIECE' && { skip: false }),
  settings: {
    pieceName,
    pieceVersion,
    [type === 'PIECE' ? 'actionName' : 'triggerName']: key,
    input: { auth, project_id: api.project, ...input },
    propertySettings: Object.fromEntries(['auth', 'project_id', ...Object.keys(input)].map((k) => [k, { type: 'MANUAL' }])),
    ...propertySettings,
  },
});

async function publishFlow(displayName, trigger, steps) {
  const flow = await call('POST', '/flows', { displayName, projectId });
  const chain = steps.reduceRight((nextAction, step) => ({ ...step, ...(nextAction && { nextAction }) }), undefined);
  const change = (type, request) => call('POST', `/flows/${flow.id}`, { type, request });
  await change('IMPORT_FLOW', { displayName, trigger: { ...trigger, nextAction: chain }, schemaVersion: null, notes: null });
  await change('LOCK_AND_PUBLISH', { status: 'ENABLED' });
  return flow.id;
}

api.open('r-old', 'draft_review', 's-old');
api.publish('a-old');
const approval = await publishFlow('Approve', part('PIECE_TRIGGER', 'run_waiting', 'trigger', {}), [
  part('PIECE', 'approve_gate', 'step_1', { run_id: "{{trigger['run_id']}}", gate: "{{trigger['gate']}}", details: {} }),
]);
const article = await publishFlow('Next article', part('PIECE_TRIGGER', 'article_published', 'trigger', {}), [
  part('PIECE', 'find_project', 'step_1', { text: 'acme.com' }),
  part('PIECE', 'find_article', 'step_2', { text: "{{trigger['slug']}}" }),
  part('PIECE', 'add_keywords', 'step_3', { phrases: ['crm for plumbers', ' crm for roofers '] }),
  part('PIECE', 'start_article', 'step_4', { topic: "{{step_2['article']['title']}} costs", unique_key: "{{trigger['id']}}", ai_images: false }),
]);

const flowState = async (id) => (await call('GET', `/flows/${id}?projectId=${projectId}`)).status;
for (let i = 0; i < 40 && (await Promise.all([approval, article].map(flowState))).some((s) => s !== 'ENABLED'); i++) await pause(500);
// The trigger's first read (on enable) must come before the new events.
await pause(3000);
api.open('r-1', 'brief_approval', 's-1');
api.publish('a-new');
console.log('ok: flows are on');

async function finishedRun(flowId) {
  for (let i = 0; i < 90; i++) {
    const { data } = await call('GET', `/flow-runs?projectId=${projectId}&flowId=${flowId}&limit=10`);
    const done = data.filter(({ status }) => !['RUNNING', 'QUEUED', 'PAUSED'].includes(status));
    if (done.length > 0) {
      const { status } = done[0];
      const details = status === 'SUCCEEDED' ? '' : JSON.stringify(await call('GET', `/flow-runs/${done[0].id}`)).slice(0, 3000);
      assert.equal(status, 'SUCCEEDED', details);
      return data.length;
    }
    await pause(1000);
  }
  assert.fail(`no run of flow ${flowId}`);
}

const counts = await Promise.all([approval, article].map(finishedRun));
assert.deepEqual(counts, [1, 1]);
assert.deepEqual(api.sent('POST', '/runs/r-1/gates/brief_approval/approve')[0].body, { payload: {} });
assert.throws(() => api.sent('POST', '/runs/r-old/gates/draft_review/approve'));
assert.deepEqual(api.sent('POST', `/projects/${api.project}/keywords`)[0].body, { phrases: ['crm for plumbers', 'crm for roofers'] });
const [start] = api.sent('POST', `/projects/${api.project}/runs`);
assert.deepEqual(start.body, { topic: 'CRM costs', ai_images: false });
assert.equal(start.headers['idempotency-key'], 'a-new');
console.log('ok: each trigger and action ran in a flow');
api.close();
