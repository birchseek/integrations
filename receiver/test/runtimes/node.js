import { createServer } from "node:http";

import { toNodeHandler } from "../../dist/node.js";
import worker from "./worker.js";

const handle = toNodeHandler(worker.fetch);
createServer((request, response) => {
  if (request.url === "/images") worker.fetch(new Request("http://x/images")).text().then((text) => response.end(text));
  else handle(request, response);
}).listen(process.env.PORT);
