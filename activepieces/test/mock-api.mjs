// A stand-in for the BirchSeek API with one project. It keeps each request, and the test opens waits and publishes.

import assert from 'node:assert/strict';
import { createServer } from 'node:http';

const TOKEN = 'bsk_mcp_test';
const PROJECT = '0199f0c8-1111-7000-8000-000000000001';
const now = () => new Date().toISOString();

export function mockApi(port) {
  const requests = [];
  const waits = [];
  const articles = [];
  const run = (id, step) => ({
    id,
    project_id: PROJECT,
    article_id: 'a-draft',
    status: step ? 'awaiting_approval' : 'running',
    current_step: step ?? 'research',
    created_at: now(),
  });
  const started = (id) => ({ run: run(id), next_action: { kind: 'wait', reason: "Step 'research' is running." } });
  const project = { id: PROJECT, name: 'Acme blog', domain: 'acme.com', site_base_url: 'https://acme.com', language: 'en', role: 'owner' };

  const routes = [
    ['GET', '/me', () => ({ user: { id: 'u', email: 'sam@acme.com' }, token: {} })],
    ['GET', '/projects', () => ({ projects: [project] })],
    ['GET', `/projects/${PROJECT}/articles`, () => ({ articles, next_cursor: null })],
    ['GET', `/projects/${PROJECT}/runs`, () => ({ runs: waits.map(({ id, gate }) => run(id, gate)), next_cursor: null })],
    ['POST', `/projects/${PROJECT}/runs`, () => started('r-new')],
    ['POST', `/projects/${PROJECT}/keywords`, ({ phrases }) => ({ added: phrases.length, credits: 1, skipped: [] })],
    [
      'GET',
      /^\/runs\/([\w-]+)$/,
      (_, id) => {
        const { gate, step } = waits.find((wait) => wait.id === id);
        return { run: run(id, gate), next_action: { kind: 'approve_gate', reason: 'The brief is ready.', step_id: step } };
      },
    ],
    [
      'POST',
      /^\/runs\/([\w-]+)\/gates\/\w+\/approve$/,
      (_, id) => {
        waits.splice(waits.findIndex((wait) => wait.id === id), 1);
        return { approved: true, ...started(id) };
      },
    ],
    [
      'GET',
      /^\/articles\/([\w-]+)$/,
      (_, id) => ({
        article: { id, title: 'CRM', primary_keyword: 'crm', status: 'published', meta_title: 'CRM', meta_description: 'x' },
        body: { html: '<h2>CRM</h2>', markdown: '## CRM' },
      }),
    ],
  ];

  const server = createServer(async (request, response) => {
    let text = '';
    for await (const chunk of request) text += chunk;
    const reply = (status, answer) => {
      response.writeHead(status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(answer));
    };
    const path = new URL(request.url, 'http://x').pathname.replace('/v1/api', '');
    const body = text ? JSON.parse(text) : undefined;
    requests.push({ method: request.method, path, body, headers: request.headers });
    if (request.headers.authorization !== `Bearer ${TOKEN}`) {
      return reply(401, { error: 'unauthorized', message: 'the token is not valid' });
    }
    for (const [method, pattern, answer] of routes) {
      const match = typeof pattern === 'string' ? pattern === path && [] : pattern.exec(path);
      if (method === request.method && match) return reply(200, answer(body, match[1]));
    }
    return reply(404, { error: 'not_found', message: `no route ${request.method} ${path}` });
  });

  return new Promise((done) => {
    server.listen(port, '0.0.0.0', () =>
      done({
        token: TOKEN,
        project: PROJECT,
        open: (id, gate, step) => waits.push({ id, gate, step }),
        publish: (id) =>
          articles.unshift({ id, title: 'CRM', primary_keyword: 'crm', slug: 'crm', published_at: now(), published_url: `https://acme.com/${id}` }),
        sent: (method, path) => {
          const found = requests.filter((request) => request.method === method && request.path === path);
          assert.ok(found.length > 0, `${method} ${path} was not called`);
          return found;
        },
        close: () => server.close(),
      }),
    );
  });
}
