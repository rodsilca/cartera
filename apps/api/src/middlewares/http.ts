import { ZodError } from "zod";

export function errorResponse(error: unknown) {
  if (error instanceof ZodError)
    return Response.json(
      { error: error.issues.map((item) => item.message).join(" ") },
      { status: 400 },
    );
  const code = (error as { code?: string })?.code;
  if (["ECONNREFUSED", "ENOTFOUND", "28P01", "42P01"].includes(code ?? ""))
    return Response.json(
      {
        error:
          "Banco indisponível ou não configurado. Inicie o PostgreSQL e execute npm run db:migrate.",
      },
      { status: 503 },
    );
  console.error(
    "Operação local falhou",
    error instanceof Error
      ? error.message.replace(/postgres(ql)?:\/\/[^\s]+/gi, "[conexão ocultada]")
      : "Erro desconhecido",
  );
  return Response.json(
    {
      error:
        "Não foi possível concluir a operação. Verifique o banco e os registros da aplicação; seus dados anteriores foram preservados.",
    },
    { status: 500 },
  );
}

export function requireLocalMutation(request: Request) {
  const origin = request.headers.get("origin");
  let allowed = false;
  if (origin) {
    try {
      const source = new URL(origin);
      const host =
        request.headers.get("x-forwarded-host") ??
        request.headers.get("host") ??
        new URL(request.url).host;
      allowed =
        ["localhost", "127.0.0.1", "[::1]"].includes(source.hostname) &&
        source.host === host &&
        ["http:", "https:"].includes(source.protocol);
    } catch {}
  }
  if (!allowed)
    throw new ZodError([
      { code: "custom", path: [], message: "A alteração deve partir da aplicação local." },
    ]);
}

export async function readJson(request: Request) {
  const body = await request.text();
  if (body.length > 2_000_000)
    throw new ZodError([
      { code: "custom", path: [], message: "Solicitação excede o limite de 2 MB." },
    ]);
  try {
    return JSON.parse(body);
  } catch {
    throw new ZodError([{ code: "custom", path: [], message: "Conteúdo JSON inválido." }]);
  }
}
