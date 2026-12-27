import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import express from "express";
import Fastify from "fastify";
import { Hono } from "hono";

import { birchseek } from "../src/fastify.ts";
import { createReceiver, memoryStore } from "../src/index.ts";
import { toNodeHandler } from "../src/node.ts";

const SECRET = "whsec_test";
const tool = fileURLToPath(new URL("../../tools/deliver.mjs", import.meta.url));

function receiver() {
  const entries = new Map<string, number>();
  return createReceiver({
    secret: SECRET,
    store: memoryStore(),
    onArticle: (article) => {
      if (!entries.has(article.id)) entries.set(article.id, entries.size + 1);
      const id = entries.get(article.id)!;
      return { id, status: "draft", url: `https://example.com/blog/${id}` };
    },
  });
}

async function suite(port: number) {
  const args = [tool, "--url", `http://127.0.0.1:${port}/hook`, "--secret", SECRET, "--suite"];
  const { stdout } = await promisify(execFile)(process.execPath, args);
  assert.doesNotMatch(stdout, /FAIL/);
  assert.match(stdout, /ok/);
}

async function listen(t: TestContext, handler: RequestListener): Promise<number> {
  const server = createServer(handler).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await new Promise((resolve) => server.once("listening", resolve));
  return (server.address() as AddressInfo).port;
}

test("node:http", async (t) => suite(await listen(t, toNodeHandler(receiver()))));

test("Express", async (t) => {
  const app = express();
  app.all("/hook", toNodeHandler(receiver()));
  app.use(express.json());
  await suite(await listen(t, app));
});

test("Express with express.raw", async (t) => {
  const app = express();
  app.use(express.raw({ type: "application/json" }));
  app.all("/hook", toNodeHandler(receiver()));
  await suite(await listen(t, app));
});

test("Fastify", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  app.register(birchseek, { url: "/hook", receive: receiver() });
  app.post("/json", async (request) => request.body);
  await app.listen({ port: 0, host: "127.0.0.1" });
  await suite((app.server.address() as AddressInfo).port);
  const other = await app.inject({ method: "POST", url: "/json", payload: { a: 1 } });
  assert.deepEqual(other.json(), { a: 1 });
});

test("Hono", async (t) => {
  const app = new Hono();
  const receive = receiver();
  app.all("/hook", (c) => receive(c.req.raw));
  const port = await listen(t, toNodeHandler(async (request) => app.fetch(new Request("http://x/hook", request))));
  await suite(port);
});
