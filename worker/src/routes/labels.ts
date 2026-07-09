import { Hono } from "hono";
import type { Env } from "../types";
import { requireAuth } from "../lib/auth";

const app = new Hono<{ Bindings: Env }>();
app.use("*", requireAuth);

app.get("/", async c => {
  const rs = await c.env.DB.prepare("SELECT * FROM labels ORDER BY name").all();
  return c.json({ items: rs.results || [] });
});

app.post("/", async c => {
  const b = await c.req.json<{ name: string; color?: string }>();
  if (!b.name?.trim()) return c.json({ error: "name required" }, 400);
  const ins = await c.env.DB
    .prepare("INSERT INTO labels(name,color) VALUES(?,?) RETURNING *")
    .bind(b.name.trim(), b.color ?? "#666")
    .first();
  return c.json(ins, 201);
});

app.delete("/:id", async c => {
  const id = Number(c.req.param("id"));
  await c.env.DB.prepare("DELETE FROM labels WHERE id=?").bind(id).run();
  return c.json({ ok: true });
});

export default app;
