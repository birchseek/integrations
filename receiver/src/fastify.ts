import type { IncomingMessage } from "node:http";

import { toRequest } from "./node.ts";

interface Reply {
  code(status: number): Reply;
  headers(values: Record<string, string>): Reply;
  send(body: string): unknown;
}

/** The part of a Fastify instance that the plugin uses. */
interface Instance {
  removeAllContentTypeParsers(): void;
  addContentTypeParser(
    type: string,
    options: { parseAs: "buffer" },
    parser: (request: unknown, body: Buffer, done: (error: null, body: Buffer) => void) => void,
  ): unknown;
  route(options: {
    method: ["GET", "POST"];
    url: string;
    handler: (request: { raw: IncomingMessage; body: unknown }, reply: Reply) => Promise<unknown>;
  }): unknown;
}

/**
 * A Fastify plugin with one route. Fastify parses JSON before a handler runs, so the plugin takes the
 * raw body inside its own scope and leaves the other routes as they are.
 */
export async function birchseek(
  fastify: Instance,
  options: { url: string; receive: (request: Request) => Promise<Response> },
): Promise<void> {
  fastify.removeAllContentTypeParsers();
  fastify.addContentTypeParser("*", { parseAs: "buffer" }, (_request, body, done) => done(null, body));
  fastify.route({
    method: ["GET", "POST"],
    url: options.url,
    handler: async (request, reply) => {
      const answer = await options.receive(await toRequest(request.raw, request.body));
      return reply
        .code(answer.status)
        .headers(Object.fromEntries(answer.headers))
        .send(await answer.text());
    },
  });
}
