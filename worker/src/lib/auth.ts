import type { Context, Next } from "hono";
import type { Env } from "../types";

export async function requireAuth(c: Context<{ Bindings: Env }>, next: Next) {
  const h = c.req.header("authorization") || "";
  const token = h.replace(/^Bearer\s+/i, "").trim();
  if (!token || token !== c.env.AUTH_TOKEN) {
    return c.json({ error: "unauthorized" }, 401);
  }
  await next();
}
