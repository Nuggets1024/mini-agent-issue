import { Hono } from "hono";
import type { Env, Issue, Label } from "../types";
import { now } from "../types";
import { requireAuth } from "../lib/auth";

const app = new Hono<{ Bindings: Env }>();

app.use("*", requireAuth);

// -------- helpers --------
async function attachLabels(db: D1Database, issues: Issue[]): Promise<Issue[]> {
  if (issues.length === 0) return issues;
  const ids = issues.map(i => i.id);
  const placeholders = ids.map(() => "?").join(",");
  const rs = await db
    .prepare(
      `SELECT il.issue_id AS issue_id, l.id, l.name, l.color
         FROM issue_labels il JOIN labels l ON l.id = il.label_id
        WHERE il.issue_id IN (${placeholders})`
    )
    .bind(...ids)
    .all<{ issue_id: number; id: number; name: string; color: string }>();
  const map = new Map<number, Label[]>();
  for (const r of rs.results || []) {
    if (!map.has(r.issue_id)) map.set(r.issue_id, []);
    map.get(r.issue_id)!.push({ id: r.id, name: r.name, color: r.color });
  }
  return issues.map(i => ({ ...i, labels: map.get(i.id) || [] }));
}

async function setIssueLabels(db: D1Database, issueId: number, labelNames: string[]) {
  await db.prepare("DELETE FROM issue_labels WHERE issue_id = ?").bind(issueId).run();
  for (const name of labelNames) {
    let row = await db
      .prepare("SELECT id FROM labels WHERE name = ?")
      .bind(name)
      .first<{ id: number }>();
    if (!row) {
      const ins = await db
        .prepare("INSERT INTO labels(name) VALUES(?) RETURNING id")
        .bind(name)
        .first<{ id: number }>();
      row = ins!;
    }
    await db
      .prepare("INSERT OR IGNORE INTO issue_labels(issue_id,label_id) VALUES(?,?)")
      .bind(issueId, row.id)
      .run();
  }
}

// -------- LIST --------
app.get("/", async c => {
  const { status, label, q, created_by, limit = "50", offset = "0" } = c.req.query();
  const where: string[] = [];
  const binds: any[] = [];
  if (status) { where.push("i.status = ?"); binds.push(status); }
  if (created_by) { where.push("i.created_by = ?"); binds.push(created_by); }
  if (q) { where.push("(i.title LIKE ? OR i.body LIKE ?)"); binds.push(`%${q}%`, `%${q}%`); }
  let sql = `SELECT i.* FROM issues i`;
  if (label) {
    sql += ` JOIN issue_labels il ON il.issue_id = i.id JOIN labels l ON l.id = il.label_id`;
    where.push("l.name = ?"); binds.push(label);
  }
  if (where.length) sql += " WHERE " + where.join(" AND ");
  sql += " ORDER BY i.updated_at DESC LIMIT ? OFFSET ?";
  binds.push(Math.min(Number(limit) || 50, 200), Number(offset) || 0);
  const rs = await c.env.DB.prepare(sql).bind(...binds).all<Issue>();
  const withLabels = await attachLabels(c.env.DB, rs.results || []);
  return c.json({ items: withLabels });
});

// -------- CREATE --------
app.post("/", async c => {
  const b = await c.req.json<Partial<Issue> & { labels?: string[]; actor?: string }>();
  if (!b.title || !b.title.trim()) return c.json({ error: "title required" }, 400);
  const t = now();
  const actor = (b.actor || b.created_by || "web-user").toString().slice(0, 64);
  const ins = await c.env.DB
    .prepare(
      `INSERT INTO issues(title,body,resolution,changelog,status,priority,assignee,author,created_by,updated_by,created_at,updated_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *`
    )
    .bind(
      b.title.trim(),
      b.body ?? "",
      b.resolution ?? "",
      b.changelog ?? "",
      b.status ?? "open",
      b.priority ?? "normal",
      b.assignee ?? null,
      actor,
      actor,
      actor,
      t,
      t
    )
    .first<Issue>();
  if (b.labels?.length) await setIssueLabels(c.env.DB, ins!.id, b.labels);
  const [withLabels] = await attachLabels(c.env.DB, [ins!]);
  return c.json(withLabels, 201);
});

// -------- GET one --------
app.get("/:id", async c => {
  const id = Number(c.req.param("id"));
  const issue = await c.env.DB.prepare("SELECT * FROM issues WHERE id=?").bind(id).first<Issue>();
  if (!issue) return c.json({ error: "not found" }, 404);
  const [withLabels] = await attachLabels(c.env.DB, [issue]);
  const comments = await c.env.DB
    .prepare("SELECT * FROM comments WHERE issue_id=? ORDER BY created_at ASC")
    .bind(id)
    .all();
  return c.json({ ...withLabels, comments: comments.results || [] });
});

// -------- UPDATE --------
app.patch("/:id", async c => {
  const id = Number(c.req.param("id"));
  const b = await c.req.json<Partial<Issue> & { labels?: string[]; actor?: string; author?: string }>();
  const actor = (b.actor || b.updated_by || "web-user").toString().slice(0, 64);
  const fields: string[] = [];
  const binds: any[] = [];

  // author 字段：覆盖 created_by + author（用于修正创建者显示名）
  if (b.author !== undefined) {
    const authorName = String(b.author).slice(0, 64);
    fields.push("author=?"); binds.push(authorName);
    fields.push("created_by=?"); binds.push(authorName);
  }

  for (const k of ["title", "body", "resolution", "changelog", "status", "priority", "assignee"] as const) {
    if (b[k] !== undefined) { fields.push(`${k}=?`); binds.push(b[k]); }
  }
  if (fields.length || b.labels) {
    fields.push("updated_at=?"); binds.push(now());
    fields.push("updated_by=?"); binds.push(actor);
    binds.push(id);
    await c.env.DB.prepare(`UPDATE issues SET ${fields.join(",")} WHERE id=?`).bind(...binds).run();
  }
  if (b.labels) await setIssueLabels(c.env.DB, id, b.labels);
  const issue = await c.env.DB.prepare("SELECT * FROM issues WHERE id=?").bind(id).first<Issue>();
  if (!issue) return c.json({ error: "not found" }, 404);
  const [withLabels] = await attachLabels(c.env.DB, [issue]);
  return c.json(withLabels);
});

// -------- DELETE --------
app.delete("/:id", async c => {
  const id = Number(c.req.param("id"));
  await c.env.DB.prepare("DELETE FROM issues WHERE id=?").bind(id).run();
  return c.json({ ok: true });
});

// -------- COMMENTS --------
app.get("/:id/comments", async c => {
  const id = Number(c.req.param("id"));
  const rs = await c.env.DB
    .prepare("SELECT * FROM comments WHERE issue_id=? ORDER BY created_at ASC")
    .bind(id)
    .all();
  return c.json({ items: rs.results || [] });
});

app.post("/:id/comments", async c => {
  const id = Number(c.req.param("id"));
  const b = await c.req.json<{ body: string; actor?: string }>();
  if (!b.body?.trim()) return c.json({ error: "body required" }, 400);
  const t = now();
  const actor = (b.actor || "web-user").toString().slice(0, 64);
  const ins = await c.env.DB
    .prepare("INSERT INTO comments(issue_id,body,author,created_at) VALUES(?,?,?,?) RETURNING *")
    .bind(id, b.body, actor, t)
    .first();
  await c.env.DB.prepare("UPDATE issues SET updated_at=?, updated_by=? WHERE id=?")
    .bind(t, actor, id).run();
  return c.json(ins, 201);
});

export default app;
