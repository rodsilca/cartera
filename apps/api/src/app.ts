import { createServer } from "node:http";
import { routeRequest } from "./router/index.js";
import { errorResponse } from "./middlewares/http.js";

export function createApp() {
  return createServer(async (incoming, outgoing) => {
    try {
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of incoming) {
        size += chunk.length;
        if (size > 2_000_000) {
          outgoing.writeHead(413, { "Content-Type": "application/json" });
          outgoing.end(JSON.stringify({ error: "Solicitação excede o limite de 2 MB." }));
          return;
        }
        chunks.push(chunk);
      }
      const headers = new Headers();
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (value != null) headers.set(name, Array.isArray(value) ? value.join(", ") : value);
      }
      const method = incoming.method ?? "GET";
      const request = new Request(
        new URL(incoming.url ?? "/", `http://${incoming.headers.host ?? "127.0.0.1"}`),
        {
          method,
          headers,
          ...(method !== "GET" && method !== "HEAD" ? { body: Buffer.concat(chunks) } : {}),
        },
      );
      const response = await routeRequest(request);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      const response = errorResponse(error);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(await response.text());
    }
  });
}
