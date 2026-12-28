// Tests the package that npm gets: dist/index.js, with the API replaced by nock.

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { afterEach, test } from 'node:test';

import nock from 'nock';

const { birchseek } = createRequire(import.meta.url)('../dist/index.js');
const actions = birchseek.actions();
const triggers = birchseek.triggers();

const auth = { type: 'SECRET_TEXT', secret_text: ' bsk_mcp_test ' };
const api = () =>
  nock('https://api.birchseek.com/v1/api', { reqheaders: { authorization: 'Bearer bsk_mcp_test' } });
// Activepieces puts the connection in the values of the fields too.
const run = (name, propsValue = {}) => actions[name].run({ auth, propsValue: { auth, project_id: 'p', ...propsValue } });

function memory() {
  const data = new Map();
  return {
    get: async (key) => data.get(key) ?? null,
    put: async (key, value) => (data.set(key, value), value),
    delete: async (key) => void data.delete(key),
  };
}

const RUN = { id: 'r', project_id: 'p', article_id: 'a', status: 'running', created_at: '2026-12-01T09:00:00Z' };
const answer = { run: RUN, next_action: { kind: 'wait', reason: 'Wait.' } };
const waiting = (id, step) => ({ ...RUN, id, status: 'awaiting_approval', current_step: step });

nock.disableNetConnect();
afterEach(() => {
  assert.deepEqual(nock.pendingMocks(), []);
  nock.cleanAll();
});

test('the token is checked against /me', async () => {
  const { validate } = birchseek.auth;
  api().get('/me').reply(200, { user: { id: 'u' } });
  assert.deepEqual(await validate({ auth: ' bsk_mcp_test ' }), { valid: true });
  api().get('/me').reply(401, { error: 'unauthorized', message: 'x' });
  const refused = await validate({ auth: ' bsk_mcp_test ' });
  assert.equal(refused.valid, false);
  assert.match(refused.error, /token is not valid/);
});

test('a refusal has the words of the API', async () => {
  const approve = () => run('approve_gate', { run_id: 'r', gate: 'draft_review' });
  api()
    .post('/runs/r/gates/draft_review/approve')
    .reply(409, { error: 'gates_not_green', message: 'content score 64 is below 70' });
  await assert.rejects(approve(), /^Error: content score 64 is below 70$/);
  api().post('/runs/r/gates/draft_review/approve').reply(502, '<html>');
  await assert.rejects(approve(), /status 502/);
});

test('a start sends the filled fields and the key', async () => {
  api()
    .post('/projects/p/runs', { topic: 'crm', ai_images: false })
    .matchHeader('idempotency-key', 'row-1')
    .reply(201, answer);
  const input = { topic: 'crm', ai_images: false, instructions: '', reference_url: undefined, unique_key: 'row-1' };
  const started = await run('start_article', input);
  assert.equal(started.url, 'https://birchseek.com/app/pipeline?project=p&run=r');
  await assert.rejects(run('start_article'), /topic or select a keyword/);
  await assert.rejects(run('start_article', { topic: 'a', opportunity_id: 'k' }), /not both/);
});

test('an approval sends only the fields of its gate', async () => {
  const details = { opportunity_id: 'k', connector_id: 'c', publish_date: '' };
  const expected = {
    topic_approval: { opportunity_id: 'k' },
    brief_approval: {},
    draft_review: {},
    publish_approval: { connector_id: 'c' },
  };
  for (const [gate, payload] of Object.entries(expected)) {
    api().post(`/runs/r/gates/${gate}/approve`, { payload }).reply(200, answer);
    assert.equal((await run('approve_gate', { run_id: 'r', gate, details })).id, 'r');
  }
});

test('the approval fields fit the gate', async () => {
  const { details } = actions.approve_gate.props;
  const fields = (gate) => details.props({ auth, project_id: 'p', gate }, {});
  const connector = (id, status) => ({ id, name: id, status });
  api().get('/projects/p/connectors').reply(200, { connectors: [connector('a', 'ok'), connector('b', 'error')] });
  const publish = await fields('publish_approval');
  assert.deepEqual(Object.keys(publish), ['connector_id', 'publish_date']);
  assert.deepEqual(publish.connector_id.options.options, [{ value: 'a', label: 'a' }]);
  assert.deepEqual(await fields('draft_review'), {});
});

test('the keyword list has all pages and only usable keywords', async () => {
  const keyword = (id, more) => ({ id, phrase: id, agent_selectable: true, article_id: null, ...more });
  const page = (cursor) => api().get('/projects/p/keywords').query({ limit: 100, ...(cursor && { cursor }) });
  page().reply(200, { opportunities: [keyword('a'), keyword('b', { article_id: 'x' })], next_cursor: 'MjU' });
  page('MjU').reply(200, { opportunities: [keyword('c', { agent_selectable: false }), keyword('d')], next_cursor: null });
  const { options } = await actions.start_article.props.opportunity_id.options({ auth, project_id: 'p' }, {});
  assert.deepEqual(options.map(({ value }) => value), ['a', 'd']);
});

test('a dropdown says why it is empty', async () => {
  const { options } = actions.start_article.props.project_id;
  assert.equal((await options({}, {})).disabled, true);
  api().get('/projects').reply(403, { error: 'forbidden', message: 'the token needs projects:read' });
  assert.equal((await options({ auth }, {})).placeholder, 'the token needs projects:read');
});

test('keywords are trimmed', async () => {
  api()
    .post('/projects/p/keywords', { phrases: ['a', 'b'] })
    .reply(200, { added: 2, credits: 1, skipped: [], research_run: null });
  const added = await run('add_keywords', { phrases: [' a', '', 'b '] });
  assert.deepEqual(added, { project_id: 'p', added: 2, credits: 1, skipped: [] });
  await assert.rejects(run('add_keywords', { phrases: [' '] }), /one or more/);
});

test('an exact project name goes first', async () => {
  const project = (id, name) => ({ id, name, domain: `${id}.com`, owner_email: 'x@acme.com' });
  api().get('/projects').reply(200, { projects: [project('x', 'Acme blog'), project('y', 'Acme'), project('z', 'Other')] });
  const found = await run('find_project', { text: 'acme ' });
  assert.deepEqual(found.map(({ id }) => id), ['y', 'x']);
  assert.equal('owner_email' in found[0], false);
});

test('a found article has its text', async () => {
  api().get('/projects/p/articles').query({ search: 'crm', limit: 1 }).reply(200, { articles: [{ id: 'a' }] });
  api()
    .get('/articles/a')
    .query({ include_body: true })
    .reply(200, { article: { id: 'a', title: 'CRM', status: 'published' }, body: { html: '<p>x</p>', markdown: 'x' } });
  const { found, article } = await run('find_article', { text: 'crm' });
  assert.equal(found, true);
  assert.equal(article.html, '<p>x</p>');
  api().get('/projects/p/articles').query(true).reply(200, { articles: [] });
  assert.deepEqual(await run('find_article', { text: 'none' }), { found: false, article: null });
});

test('a published article triggers one time', async () => {
  const { onEnable, run: poll } = triggers.article_published;
  const context = { auth, store: memory(), propsValue: { project_id: 'p' } };
  await onEnable(context);
  const article = (id, ms) => ({ id, title: id, published_at: new Date(Date.now() + ms).toISOString(), status: 'x' });
  const list = (articles) =>
    api()
      .get('/projects/p/articles')
      .query((q) => q.status === 'published' && q.date_field === 'published' && /^\d{4}-\d\d-\d\d$/.test(q.from))
      .reply(200, { articles, next_cursor: null });
  const [old, one, two] = [article('old', -60_000), article('one', 1000), article('two', 2000)];
  list([one, old]);
  const [first] = await poll(context);
  assert.deepEqual(Object.keys(first), Object.keys(triggers.article_published.sampleData));
  assert.equal(first.id, 'one');
  list([one, old, two]);
  assert.deepEqual((await poll(context)).map(({ id }) => id), ['two']);
  list([one, old, two]);
  assert.deepEqual(await poll(context), []);
});

test('each wait triggers one time, also when a gate opens again', async () => {
  const { onEnable, run: poll, sampleData } = triggers.run_waiting;
  const context = { auth, store: memory(), propsValue: { project_id: 'p' } };
  const open = (...waits) => {
    const runs = waits.map(([id]) => waiting(id, 'draft_review'));
    api().get('/projects/p/runs').query({ status: 'awaiting_approval', limit: 100 }).reply(200, { runs, next_cursor: null });
    for (const [id, step] of waits) {
      const next_action = { kind: 'approve_gate', reason: 'Read it.', step_id: step };
      api().get(`/runs/${id}`).reply(200, { run: waiting(id, 'draft_review'), next_action });
    }
  };
  const article = () => api().get('/articles/a').reply(200, { article: { id: 'a', title: null, primary_keyword: 'crm' } });
  open(['r1', 's1']);
  await onEnable(context);
  open(['r1', 's1'], ['r2', 's2']);
  article();
  const [wait, ...others] = await poll(context);
  assert.deepEqual(others, []);
  assert.deepEqual(Object.keys(wait), Object.keys(sampleData));
  assert.deepEqual([wait.id, wait.gate_name, wait.title], ['s2', 'Draft', 'crm']);
  open(['r1', 's3'], ['r2', 's2']);
  article();
  assert.deepEqual((await poll(context)).map(({ id }) => id), ['s3']);
});

test('the gate filter reads no other runs', async () => {
  const runs = [waiting('r1', 'draft_review')];
  api().get('/projects/p/runs').query(true).reply(200, { runs, next_cursor: null });
  const context = { auth, store: memory(), propsValue: { project_id: 'p', gate: 'brief_approval' } };
  assert.deepEqual(await triggers.run_waiting.run(context), []);
});

test('the package has what Activepieces reads', () => {
  const { displayName, logoUrl, authors, description } = birchseek;
  assert.deepEqual([birchseek.constructor.name, displayName, authors], ['Piece', 'BirchSeek', ['zhom']]);
  assert.match(logoUrl, /^https:\/\/birchseek\.com\//);
  assert.ok(description.length < 120);
  for (const part of [...Object.values(actions), ...Object.values(triggers)]) assert.ok(part.description, part.name);
});
