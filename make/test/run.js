// Runs the communication of a module or an RPC as Make's documentation describes it.

import { base } from './app.js';
import { resolve } from './iml.js';

export async function run(communication, scope, api = base.baseUrl) {
  const bundles = [];
  const limit = resolve(communication.response.limit ?? Infinity, scope);
  let qs = resolve(communication.qs ?? {}, scope);
  for (;;) {
    const { status, headers, body } = await send(communication, qs, scope, api);
    const answer = { ...scope, body, headers, statusCode: status };
    if (status >= 400) throw new Error(resolve(base.response.error.message, answer));

    const { iterate, output } = communication.response;
    if (!iterate) return resolve(output, answer);
    const container = resolve(iterate.container ?? iterate, answer);
    const kept = container.filter((item) => !iterate.condition || resolve(iterate.condition, { ...answer, item }));
    bundles.push(...kept.map((item) => resolve(output, { ...answer, item })));

    const { pagination } = communication;
    if (bundles.length >= limit || container.length === 0) break;
    if (!pagination || !resolve(pagination.condition, answer)) break;
    qs = { ...qs, ...resolve(pagination.qs, answer) };
  }
  return bundles.slice(0, limit);
}

async function send(communication, qs, scope, api) {
  const path = resolve(communication.url, scope);
  // Make removes the second slash of an address and a path that both have one.
  const url = new URL(path.startsWith('/') ? api + path : path.replace(/(?<!:)\/\//, '/'));
  for (const [key, value] of Object.entries(qs)) if (value !== undefined) url.searchParams.set(key, value);
  const headers = { ...resolve(base.headers, scope), ...resolve(communication.headers ?? {}, scope) };
  const body = resolve(communication.body, scope);
  if (communication.type === 'json') headers['content-type'] = 'application/json';
  const response = await fetch(url, {
    method: resolve(communication.method, scope),
    headers,
    body: communication.type === 'json' ? JSON.stringify(body) : body,
  });
  return { status: response.status, headers: Object.fromEntries(response.headers), body: await response.json() };
}
