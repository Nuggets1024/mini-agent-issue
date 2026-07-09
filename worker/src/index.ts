import { Hono } from "hono";
import type { Env } from "./types";
import issues from "./routes/issues";
import labels from "./routes/labels";
import attachments from "./routes/attachments";
import stats from "./routes/stats";
import mcp from "./mcp";
import { handleSse, handleMessage, McpSession } from "./sse";

export { McpSession };

const app = new Hono<{ Bindings: Env }>();

// ---- CORS ----
app.use("*", async (c, next) => {
  const origin = c.env.CORS_ORIGIN || "*";
  if (c.req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS",
        "access-control-allow-headers": "authorization,content-type,mcp-session-id,accept",
        "access-control-expose-headers": "mcp-session-id",
        "access-control-max-age": "86400"
      }
    });
  }
  await next();
  try {
    c.res.headers.set("access-control-allow-origin", origin);
    c.res.headers.set("access-control-expose-headers", "mcp-session-id");
  } catch {
    // SSE 等 stream 响应的 headers 不可变，忽略即可
  }
});

app.get("/", c => c.json({ name: "mini-agent-issue", ok: true, version: "0.3.0" }));

// 简易验 token（前端登录用）
app.post("/auth/verify", async c => {
  const b = await c.req.json<{ token: string }>().catch(() => ({ token: "" }));
  if (b.token && b.token === c.env.AUTH_TOKEN) return c.json({ ok: true });
  return c.json({ ok: false }, 401);
});

app.route("/issues", issues);
app.route("/labels", labels);
app.route("/attachments", attachments);
app.route("/stats", stats);

// ---- MCP SSE transport ----
app.get("/sse", c => handleSse(c.req.raw, c.env));
app.post("/mcp/message", c => handleMessage(c.req.raw, c.env));

app.route("/mcp", mcp);

app.onError((err, c) => {
  console.error("onError:", err?.stack || err);
  return c.text("ERR: " + (err?.message || String(err)), 500);
});

export default app;
