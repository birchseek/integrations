import type { IncomingMessage, ServerResponse } from "node:http";

type Receive = (request: Request) => Promise<Response>;

/**
 * Turns a receiver into a handler for `node:http` and Express. It needs the raw body, so mount it
 * before `express.json()`, or behind `express.raw({ type: "application/json" })`.
 */
export function toNodeHandler(receive: Receive) {
  return async (
    request: IncomingMessage & { body?: unknown },
    response: ServerResponse,
  ): Promise<void> => {
    const answer = await receive(await toRequest(request, request.body));
    response.writeHead(answer.status, Object.fromEntries(answer.headers));
    response.end(await answer.text());
  };
}

export async function toRequest(request: IncomingMessage, parsed: unknown): Promise<Request> {
  const headers = new Headers();
  for (const name of ["x-birchseek-signature", "x-birchseek-delivery-id"]) {
    const value = request.headers[name];
    if (typeof value === "string") headers.set(name, value);
  }
  const method = request.method ?? "GET";
  // The receiver does not read the address.
  const url = "http://localhost/";
  if (method !== "POST") return new Request(url, { method: method === "HEAD" ? "HEAD" : "GET" });
  return new Request(url, { method, headers, body: await rawBody(request, parsed) });
}

async function rawBody(request: IncomingMessage, parsed: unknown): Promise<Uint8Array<ArrayBuffer>> {
  if (parsed instanceof Uint8Array) return new Uint8Array(parsed);
  if (request.readableEnded) {
    throw new Error(
      "BirchSeek receiver: another middleware read the body. Mount the receiver before it.",
    );
  }
  const chunks: Uint8Array[] = [];
  for await (const chunk of request) chunks.push(chunk as Uint8Array);
  return new Uint8Array(Buffer.concat(chunks));
}
