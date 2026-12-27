import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import nock from 'nock';
import zapier from 'zapier-platform-core';

import App from '../index.js';

const run = zapier.createAppTester(App);
const api = () =>
  nock('https://api.birchseek.com/v1/api', { reqheaders: { authorization: 'Bearer bsk_mcp_test' } });
const authData = { api_token: ' bsk_mcp_test ' };
const bundle = (inputData = {}, meta = {}) => ({ authData, inputData: { project_id: 'p', ...inputData }, meta });
const RUN = { id: 'r', project_id: 'p', article_id: 'a', status: 'running', created_at: '2026-12-01T09:00:00Z' };
const answer = { run: RUN, next_action: { kind: 'wait', reason: 'Wait.' } };

nock.disableNetConnect();
afterEach(() => {
  assert.deepEqual(nock.pendingMocks(), []);
  nock.cleanAll();
});

test('the token is tested against /me', async () => {
  api().get('/me').reply(200, { user: { id: 'u', email: 'sam@acme.com' }, token: {} });
  assert.equal((await run(App.authentication.test, bundle())).email, 'sam@acme.com');

  api().get('/me').reply(401, { error: 'unauthorized', message: 'x' });
  await assert.rejects(run(App.authentication.test, bundle()), /token is not valid/);
});

test('a refusal has the words of the API', async () => {
  const { perform } = App.creates.approve_gate.operation;
  api()
    .post('/runs/r/gates/draft_review/approve')
    .reply(409, { error: 'gates_not_green', message: 'content score 64 is below 70' });
  await assert.rejects(run(perform, bundle({ run_id: 'r', gate: 'draft_review' })), /content score 64/);

  api()
    .post('/runs/r/gates/draft_review/approve')
    .reply(429, { error: 'rate_limited', message: 'slow down' }, { 'retry-after': '42' });
  await assert.rejects(run(perform, bundle({ run_id: 'r', gate: 'draft_review' })), (error) => {
    assert.equal(error.name, 'ThrottledError');
    assert.equal(JSON.parse(error.message).delay, 42);
    return true;
  });
});

test('published articles come from all pages, newest first', async () => {
  const article = (id, day) => ({ id, title: id, published_at: `2026-12-0${day}T09:00:00Z`, placement: 'own_site' });
  const recent = (query) => query.date_field === 'published' && /^\d{4}-\d\d-\d\d$/.test(query.from);
  api()
    .get('/projects/p/articles')
    .query((query) => recent(query) && !query.cursor)
    .reply(200, { articles: [article('one', 1)], next_cursor: 'MjU' });
  api()
    .get('/projects/p/articles')
    .query((query) => recent(query) && query.cursor === 'MjU')
    .reply(200, { articles: [article('two', 2)], next_cursor: null });
  const items = await run(App.triggers.article_published.operation.perform, bundle());
  assert.deepEqual(items.map(({ id }) => id), ['two', 'one']);
  assert.deepEqual(Object.keys(items[0]), Object.keys(App.triggers.article_published.operation.sample));
});

test('a run that waits is read once, and names its step', async () => {
  const waiting = { ...RUN, status: 'awaiting_approval', current_step: 'draft_review' };
  const list = () =>
    api().get('/projects/p/runs').query({ status: 'awaiting_approval', limit: 100 }).reply(200, { runs: [waiting] });
  list();
  api().get('/runs/r').reply(200, { run: waiting, next_action: { kind: 'approve_gate', reason: 'Read it.', step_id: 's1' } });
  api().get('/articles/a').reply(200, { article: { id: 'a', title: null, primary_keyword: 'crm' } });
  const { perform, sample } = App.triggers.run_waiting.operation;
  const [wait] = await run(perform, bundle());
  assert.equal(wait.id, 's1');
  assert.equal(wait.gate_name, 'Draft');
  assert.equal(wait.title, 'crm');
  assert.deepEqual(Object.keys(wait), Object.keys(sample));

  list();
  assert.deepEqual(await run(perform, bundle({ gate: 'brief_approval' })), []);
  list();
  assert.deepEqual(await run(App.triggers.waiting_run_list.operation.perform, bundle()), [{ id: 'r', name: 'Draft: crm' }]);
});

test('the keyword dropdown has only keywords that can start an article', async () => {
  const keyword = (id, more) => ({ id, phrase: id, agent_selectable: true, article_id: null, ...more });
  const opportunities = [keyword('a'), keyword('b', { article_id: 'x' }), keyword('c', { agent_selectable: false })];
  // Zapier keeps the cursor on its servers, so this test has its own.
  let cursor = null;
  const asked = [];
  const z = {
    cursor: { get: async () => cursor, set: async (value) => void (cursor = value) },
    request: async ({ params }) => {
      asked.push(params.cursor);
      return { data: { opportunities, next_cursor: params.cursor ? null : 'MjU' } };
    },
  };
  const { perform } = App.triggers.keyword_list.operation;
  assert.deepEqual(await perform(z, bundle({}, { page: 0 })), [{ id: 'a', name: 'a' }]);
  assert.equal((await perform(z, bundle({}, { page: 1 }))).length, 1);
  assert.deepEqual(await perform(z, bundle({}, { page: 2 })), []);
  assert.deepEqual(asked, [undefined, 'MjU']);
});

test('a start sends the filled fields and the key', async () => {
  const { perform } = App.creates.start_article.operation;
  api()
    .post('/projects/p/runs', { topic: 'crm', ai_images: false })
    .matchHeader('idempotency-key', 'row-1')
    .reply(201, { ...answer, created: true });
  const input = { topic: 'crm', ai_images: false, instructions: '', unique_key: 'row-1' };
  const started = await run(perform, bundle(input));
  assert.equal(started.url, 'https://birchseek.com/app/pipeline?project=p&run=r');

  await assert.rejects(run(perform, bundle()), /topic or select a keyword/);
  await assert.rejects(run(perform, bundle({ topic: 'a', opportunity_id: 'k' })), /not both/);
});

test('an approval sends only the fields of its gate', async () => {
  const { inputFields, perform } = App.creates.approve_gate.operation;
  const filled = { run_id: 'r', opportunity_id: 'k', connector_id: 'c', publish_date: '' };
  const expected = {
    topic_approval: { opportunity_id: 'k' },
    brief_approval: {},
    draft_review: {},
    publish_approval: { connector_id: 'c' },
  };
  for (const [gate, payload] of Object.entries(expected)) {
    api().post(`/runs/r/gates/${gate}/approve`, { payload }).reply(200, { approved: true, ...answer });
    assert.equal((await run(perform, bundle({ ...filled, gate }))).id, 'r');
  }
  const dynamic = inputFields.at(-1);
  assert.deepEqual(dynamic(null, bundle({ gate: 'publish_approval' })).map(({ key }) => key), ['connector_id', 'publish_date']);
});

test('keywords are trimmed', async () => {
  api()
    .post('/projects/p/keywords', { phrases: ['a', 'b'] })
    .reply(200, { added: 2, credits: 1, skipped: [], research_run: null });
  const added = await run(App.creates.add_keywords.operation.perform, bundle({ phrases: [' a', '', 'b '] }));
  assert.deepEqual(added, { id: 'p', added: 2, credits: 1, skipped: [] });
});

test('an exact project name goes first', async () => {
  const project = (id, name) => ({ id, name, domain: `${id}.com`, owner_email: null });
  api().get('/projects').reply(200, { projects: [project('x', 'Acme blog'), project('y', 'Acme'), project('z', 'Other')] });
  const found = await run(App.searches.find_project.operation.perform, bundle({ text: 'acme ' }));
  assert.deepEqual(found.map(({ id }) => id), ['y', 'x']);
});

test('a found article has its text', async () => {
  const { perform, sample } = App.searches.find_article.operation;
  api().get('/projects/p/articles').query({ search: 'crm', limit: 1 }).reply(200, { articles: [{ id: 'a' }], next_cursor: null });
  api()
    .get('/articles/a')
    .query({ include_body: true })
    .reply(200, { article: { id: 'a', title: 'CRM', status: 'published' }, body: { html: '<p>x</p>', markdown: 'x' } });
  const [article] = await run(perform, bundle({ text: 'crm' }));
  assert.equal(article.html, '<p>x</p>');
  assert.deepEqual(Object.keys(article), Object.keys(sample));

  api().get('/projects/p/articles').query(true).reply(200, { articles: [], next_cursor: null });
  assert.deepEqual(await run(perform, bundle({ text: 'none' })), []);
});
