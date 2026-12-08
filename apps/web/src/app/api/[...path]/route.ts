export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function forwardRequest(request: Request) {
  const source = new URL(request.url);
  const target = new URL(process.env.API_URL ?? "http://127.0.0.1:3001");
  target.pathname = source.pathname;
  target.search = source.search;
  const headers = new Headers();
  headers.set("x-forwarded-host", request.headers.get("host") ?? source.host);
  for (const name of ["content-type", "origin", "host"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      ...(request.method !== "GET" && request.method !== "HEAD"
        ? { body: await request.text() }
        : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(180000),
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...(response.headers.has("allow") ? { Allow: response.headers.get("allow")! } : {}),
      },
    });
  } catch {
    return Response.json(
      { error: "API local indisponível. Inicie web e api com npm run dev ou npm run start." },
      { status: 503 },
    );
  }
}

export {
  forwardRequest as GET,
  forwardRequest as POST,
  forwardRequest as PUT,
  forwardRequest as DELETE,
};
