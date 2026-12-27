import worker from "./worker.js";

Deno.serve({ port: Number(Deno.env.get("PORT")) }, worker.fetch);
