import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';

import { app, component, read } from './app.js';
import { resolve } from './iml.js';

const { connection, module: modules, rpc: rpcs, webhook: webhooks } = app.components;
const names = Object.keys(modules);

test('each reference has its target', () => {
  for (const type of Object.values(app.components)) {
    for (const [name, part] of Object.entries(type)) {
      if (part.connection) assert.ok(connection[part.connection], name);
      if (part.moduleType === 'instant_trigger') assert.ok(webhooks[part.webhook], name);
      for (const path of Object.values(part.codeFiles)) {
        assert.ok(path === null || existsSync(new URL(`../app/${path}`, import.meta.url)), path);
      }
    }
  }
  const used = names.flatMap((name) => JSON.stringify(component('module', name)).match(/(?<=rpc:\/\/)\w+/g) ?? []);
  assert.deepEqual([...new Set(used)].sort(), Object.keys(rpcs).sort());
  const grouped = read(app.generalCodeFiles.groups).flatMap((group) => group.modules);
  assert.deepEqual(grouped.toSorted(), names.toSorted());
});

test('each expression uses a declared field', () => {
  const fieldNames = (fields) =>
    fields.flatMap((f) => [f.name, ...(Array.isArray(f.options) ? f.options.flatMap((o) => fieldNames(o.nested ?? [])) : [])]);
  for (const name of names) {
    const { communication, mappableParams } = component('module', name);
    const declared = fieldNames(mappableParams);
    for (const [, used] of JSON.stringify(communication).matchAll(/parameters\.(\w+)/g)) {
      assert.ok(declared.includes(used), `${name}: ${used}`);
    }
  }
});

test('each request is in the API document', async () => {
  const response = await fetch('https://api.birchseek.com/v1/api/openapi.json');
  const { paths } = await response.json();
  const parts = [
    ...names.filter((name) => name !== 'makeApiCall').map((name) => component('module', name)),
    ...Object.keys(rpcs).map((name) => component('rpc', name)),
  ];
  for (const { label, communication: { url, method, qs = {}, headers = {} } } of parts) {
    const path = Object.keys(paths).find((known) => known.replace(/{\w+}/g, '{}') === url.replace(/{{.*?}}/g, '{}'));
    const operation = paths[path]?.[method.toLowerCase()];
    assert.ok(operation, `${label}: ${method} ${url}`);
    const known = operation.parameters?.map((parameter) => parameter.name) ?? [];
    for (const field of [...Object.keys(qs), ...Object.keys(headers)]) assert.ok(known.includes(field), `${label}: ${field}`);
  }
});

test('the interface has the fields of the sample', () => {
  for (const name of names) {
    const part = component('module', name);
    assert.deepEqual(part.interface.map((field) => field.name), Object.keys(part.samples), name);
  }
});

test('only the delivery of an article starts a scenario', () => {
  const { condition, output } = component('webhook', 'publishedArticle').communication;
  const event = { event: 'article.published', article: { id: 'a' } };
  assert.equal(resolve(condition, { body: event }), true);
  assert.equal(resolve(condition, { body: { ...event, test: true } }), false);
  assert.equal(resolve(condition, { body: { event: 'ping' } }), false);
  assert.deepEqual(resolve(output, { body: event }), { id: 'a' });
  // The ID comes from outside, so it cannot leave its place in the path.
  const { url } = component('module', 'watchPublishedArticles').communication;
  assert.equal(resolve(url, { payload: { id: '../projects?x' } }), '/articles/..%2Fprojects%3Fx');
});

test('an approval sends only the fields of its gate', () => {
  const { body } = component('module', 'approveGate').communication;
  const parameters = { project_id: 'p', run_id: 'r', gate: 'publish_approval', connector_id: 'c' };
  assert.deepEqual(resolve(body, { parameters }), { payload: { connector_id: 'c' } });
});
