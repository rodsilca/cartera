export type RouteContext = { params: Promise<Record<string, string>> };
export type RouteHandler = (request: Request, context: RouteContext) => Promise<Response>;
export type Route = {
  pattern: RegExp;
  parameters: string[];
  handlers: Record<string, RouteHandler>;
};
