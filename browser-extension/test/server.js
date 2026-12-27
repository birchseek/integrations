/** Serves `routes`: a path to HTML, or to an answer. Other paths give 404. */
import { createServer } from "node:http";

/** @param {Record<string, string | { status?: number, headers?: Record<string, string>, body?: string }>} routes */
export async function serve(routes) {
  /** @type {Array<{ method?: string, url?: string, cookie?: string }>} */
  const requests = [];
  const server = createServer((request, response) => {
    requests.push({ method: request.method, url: request.url, cookie: request.headers.cookie });
    const route = routes[request.url ?? ""] ?? { status: 404, body: "Not found" };
    const { status = 200, headers = {}, body = "" } = typeof route === "string" ? { body: route } : route;
    response.writeHead(status, { "content-type": "text/html; charset=utf-8", ...headers });
    response.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  const address = server.address();
  if (address === null || typeof address === "string") throw new Error("No port");
  return {
    origin: `http://localhost:${address.port}`,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
