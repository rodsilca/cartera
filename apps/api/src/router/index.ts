import { routes } from "./v1.router.js";

export async function routeRequest(request: Request) {
  const pathname = new URL(request.url).pathname;
  if (pathname === "/health" && request.method === "GET") return Response.json({ status: "ok" });
  if (!pathname.startsWith("/api/"))
    return Response.json({ error: "Rota não encontrada." }, { status: 404 });
  const resourcePath = pathname.slice(4);
  for (const route of routes) {
    const match = route.pattern.exec(resourcePath);
    if (!match) continue;
    const handler = route.handlers[request.method];
    if (!handler)
      return Response.json(
        { error: "Método não permitido." },
        { status: 405, headers: { Allow: Object.keys(route.handlers).join(", ") } },
      );
    const params = Object.fromEntries(
      route.parameters.map((name, index) => [name, decodeURIComponent(match[index + 1])]),
    );
    return handler(request, { params: Promise.resolve(params) });
  }
  return Response.json({ error: "Rota não encontrada." }, { status: 404 });
}
