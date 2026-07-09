import { Hono } from "hono";
import type { Env } from "../types";
import { now } from "../types";
import { requireAuth } from "../lib/auth";

const app = new Hono<{ Bindings: Env }>();
app.use("*", requireAuth);

// POST /attachments  (multipart/form-data: file, issue_id?)
app.post("/", async c => {
  const form = await c.req.formData();
  const file = form.get("file") as File | string | null;
  const issueIdRaw = form.get("issue_id");
  if (!file || typeof file === "string") return c.json({ error: "file required" }, 400);
  const key = `${Date.now()}-${crypto.randomUUID()}-${file.name}`;
  await c.env.R2.put(key, file.stream(), {
    httpMetadata: { contentType: file.type }
  });
  const ins = await c.env.DB
    .prepare(
      `INSERT INTO attachments(issue_id,r2_key,filename,mime,size,created_at)
       VALUES(?,?,?,?,?,?) RETURNING *`
    )
    .bind(
      issueIdRaw ? Number(issueIdRaw) : null,
      key,
      file.name,
      file.type || null,
      file.size,
      now()
    )
    .first();
  return c.json(ins, 201);
});

// GET /attachments/:key  (下载/预览)
app.get("/:key{.+}", async c => {
  const key = c.req.param("key");
  const obj = await c.env.R2.get(key);
  if (!obj) return c.json({ error: "not found" }, 404);
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("etag", obj.httpEtag);
  headers.set("cache-control", "public, max-age=31536000");
  return new Response(obj.body, { headers });
});

export default app;
