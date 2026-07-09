// MCP SSE transport — 与 mcp.ts 保持完全同步
// GET /sse  → 建立 SSE，首帧 event:endpoint data:/mcp/message?sid=xxx
// POST /mcp/message?sid=xxx → 通过 SSE 推回 event:message

import type { Env } from "./types";
import { now } from "./types";

const ACTOR_DESC =
  "Optional. Identifier of the caller (agent name, e.g. 'claude-code', 'cursor'). Defaults to 'agent' if omitted.";

export const TOOLS = [
  {
    name: "list_issues",
    description: "List issues. Optional filters: status, label, q(keyword), created_by.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: ["open", "in_progress", "done", "closed"] },
        label: { type: "string" },
        q: { type: "string" },
        created_by: { type: "string" },
        limit: { type: "number", default: 50 },
        actor: { type: "string", description: ACTOR_DESC }
      }
    }
  },
  {
    name: "get_issue",
    description: "Get one issue with comments.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "number" },
        actor: { type: "string", description: ACTOR_DESC }
      }
    }
  },
  {
    name: "create_issue",
    description: "Create an issue. Supports markdown body/resolution/changelog. Pass actor to record who created it.",
    inputSchema: {
      type: "object",
      required: ["title"],
      properties: {
        title: { type: "string" },
        body: { type: "string", description: "Markdown requirement / description." },
        resolution: { type: "string", description: "Markdown fix plan (optional)." },
        changelog: { type: "string", description: "Markdown of changes made (optional)." },
        status: { type: "string" },
        priority: { type: "string" },
        labels: { type: "array", items: { type: "string" } },
        actor: { type: "string", description: ACTOR_DESC }
      }
    }
  },
  {
    name: "update_issue",
    description: "Update an issue (any of title/body/resolution/changelog/status/priority/labels/author). Pass actor to record who updated it. Pass author to override the displayed creator name.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "number" },
        title: { type: "string" },
        body: { type: "string" },
        resolution: { type: "string" },
        changelog: { type: "string" },
        status: { type: "string" },
        priority: { type: "string" },
        labels: { type: "array", items: { type: "string" } },
        author: { type: "string", description: "Override the issue creator display name (sets created_by and author)." },
        actor: { type: "string", description: ACTOR_DESC }
      }
    }
  },
  {
    name: "add_comment",
    description: "Add a comment to an issue.",
    inputSchema: {
      type: "object",
      required: ["issue_id", "body"],
      properties: {
        issue_id: { type: "number" },
        body: { type: "string" },
        actor: { type: "string", description: ACTOR_DESC }
      }
    }
  }
];

function pickActor(args: any): string {
  return String(args?.actor || "agent").slice(0, 64);
}

// 与 mcp.ts callTool 完全一致
export async function callTool(env: Env, name: string, args: any) {
  const db = env.DB;
  const actor = pickActor(args);
  switch (name) {
    case "list_issues": {
      const where: string[] = [];
      const binds: any[] = [];
      if (args.status) { where.push("i.status=?"); binds.push(args.status); }
      if (args.created_by) { where.push("i.created_by=?"); binds.push(args.created_by); }
      if (args.q) { where.push("(i.title LIKE ? OR i.body LIKE ?)"); binds.push("%" + args.q + "%", "%" + args.q + "%"); }
      let sql = "SELECT i.* FROM issues i";
      if (args.label) {
        sql += " JOIN issue_labels il ON il.issue_id=i.id JOIN labels l ON l.id=il.label_id";
        where.push("l.name=?"); binds.push(args.label);
      }
      if (where.length) sql += " WHERE " + where.join(" AND ");
      sql += " ORDER BY i.updated_at DESC LIMIT ?";
      binds.push(Math.min(Number(args.limit) || 50, 200));
      const rs = await db.prepare(sql).bind(...binds).all();
      return { items: rs.results || [] };
    }
    case "get_issue": {
      const id = Number(args.id);
      const issue = await db.prepare("SELECT * FROM issues WHERE id=?").bind(id).first();
      if (!issue) throw new Error("not found");
      const comments = await db
        .prepare("SELECT * FROM comments WHERE issue_id=? ORDER BY created_at ASC")
        .bind(id).all();
      return { ...issue, comments: comments.results || [] };
    }
    case "create_issue": {
      const t = now();
      const ins = await db
        .prepare(
          "INSERT INTO issues(title,body,resolution,changelog,status,priority,assignee,author,created_by,updated_by,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) RETURNING *"
        )
        .bind(
          String(args.title || "").slice(0, 500),
          args.body ?? "",
          args.resolution ?? "",
          args.changelog ?? "",
          args.status ?? "open",
          args.priority ?? "normal",
          args.assignee ?? null,
          actor,
          actor,
          actor,
          t,
          t
        )
        .first<{ id: number }>();
      if (Array.isArray(args.labels)) {
        for (const nm of args.labels) {
          let row = await db.prepare("SELECT id FROM labels WHERE name=?").bind(nm).first<{ id: number }>();
          if (!row) row = await db.prepare("INSERT INTO labels(name) VALUES(?) RETURNING id").bind(nm).first<{ id: number }>();
          await db.prepare("INSERT OR IGNORE INTO issue_labels(issue_id,label_id) VALUES(?,?)").bind(ins!.id, row!.id).run();
        }
      }
      return ins;
    }
    case "update_issue": {
      const id = Number(args.id);
      const fields: string[] = [];
      const binds: any[] = [];
      // author 字段覆盖 created_by + author
      if (args.author !== undefined) {
        const authorName = String(args.author).slice(0, 64);
        fields.push("author=?"); binds.push(authorName);
        fields.push("created_by=?"); binds.push(authorName);
      }
      for (const k of ["title", "body", "resolution", "changelog", "status", "priority", "assignee"] as const) {
        if (args[k] !== undefined) { fields.push(k + "=?"); binds.push(args[k]); }
      }
      if (fields.length || Array.isArray(args.labels)) {
        fields.push("updated_at=?"); binds.push(now());
        fields.push("updated_by=?"); binds.push(actor);
        binds.push(id);
        await db.prepare("UPDATE issues SET " + fields.join(",") + " WHERE id=?").bind(...binds).run();
      }
      if (Array.isArray(args.labels)) {
        await db.prepare("DELETE FROM issue_labels WHERE issue_id=?").bind(id).run();
        for (const nm of args.labels) {
          let row = await db.prepare("SELECT id FROM labels WHERE name=?").bind(nm).first<{ id: number }>();
          if (!row) row = await db.prepare("INSERT INTO labels(name) VALUES(?) RETURNING id").bind(nm).first<{ id: number }>();
          await db.prepare("INSERT OR IGNORE INTO issue_labels(issue_id,label_id) VALUES(?,?)").bind(id, row!.id).run();
        }
      }
      return await db.prepare("SELECT * FROM issues WHERE id=?").bind(id).first();
    }
    case "add_comment": {
      const t = now();
      const ins = await db
        .prepare("INSERT INTO comments(issue_id,body,author,created_at) VALUES(?,?,?,?) RETURNING *")
        .bind(Number(args.issue_id), String(args.body), actor, t)
        .first();
      await db.prepare("UPDATE issues SET updated_at=?, updated_by=? WHERE id=?")
        .bind(t, actor, Number(args.issue_id)).run();
      return ins;
    }
    default:
      throw new Error("unknown tool: " + name);
  }
}

// ---- SSE transport（供旧 MCP client 使用）----

// Durable Object 承载 session
export class McpSession {
  private writer: WritableStreamDefaultWriter | null = null;
  private encoder = new TextEncoder();

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/sse") {
      const { readable, writable } = new TransformStream();
      this.writer = writable.getWriter();
      // 首帧：endpoint 事件
      const sid = url.searchParams.get("sid") || crypto.randomUUID();
      await this.writer.write(
        this.encoder.encode(`event: endpoint\ndata: /mcp/message?sid=${sid}\n\n`)
      );
      // 保持连接，直到 writer 被 close
      request.signal.addEventListener("abort", () => {
        this.writer?.close().catch(() => {});
      });
      return new Response(readable, {
        headers: {
          "content-type": "text/event-stream",
          "cache-control": "no-cache",
          "connection": "keep-alive"
        }
      });
    }
    return new Response("Not Found", { status: 404 });
  }

  async sendMessage(payload: any) {
    if (!this.writer) return;
    const data = typeof payload === "string" ? payload : JSON.stringify(payload);
    await this.writer.write(
      this.encoder.encode(`event: message\ndata: ${data}\n\n`)
    );
  }

  async close() {
    await this.writer?.close().catch(() => {});
  }
}

// 处理 GET /sse → 路由到 Durable Object
export function handleSse(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const sid = url.searchParams.get("sid") || crypto.randomUUID();
  const id = env.MCP_SESSION.idFromName(sid);
  const stub = env.MCP_SESSION.get(id);
  // 转发到 DO
  const doUrl = new URL(request.url);
  doUrl.pathname = "/sse";
  doUrl.searchParams.set("sid", sid);
  return stub.fetch(doUrl.toString(), request);
}

// 处理 POST /mcp/message?sid=xxx
export async function handleMessage(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const sid = url.searchParams.get("sid");
  if (!sid) return new Response("missing sid", { status: 400 });

  const body = await request.json<any>().catch(() => null);
  if (!body || body.jsonrpc !== "2.0") {
    return new Response(JSON.stringify({ jsonrpc: "2.0", error: { code: -32600, message: "invalid request" }, id: null }), { status: 400 });
  }

  const { method, params, id } = body;

  // notification 不回复
  if (typeof method === "string" && method.startsWith("notifications/")) {
    return new Response(null, { status: 202 });
  }

  const id2 = env.MCP_SESSION.idFromName(sid);
  const stub = env.MCP_SESSION.get(id2);

  try {
    if (method === "initialize") {
      const result = {
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "mini-agent-issue", version: "0.3.0" }
        }
      };
      // 通过 SSE 推送响应
      await stub.fetch(`https://do/sse?sid=${sid}`, new Request("https://do")).catch(() => {});
      const sessionStub = env.MCP_SESSION.get(id2) as any;
      // 直接通过 DO 发消息
      await (sessionStub as any).sendMessage?.(result).catch(() => {});
      return new Response(null, { status: 202 });
    }
    if (method === "tools/list") {
      const result = { jsonrpc: "2.0", id, result: { tools: TOOLS } };
      const sessionStub = env.MCP_SESSION.get(id2) as any;
      await sessionStub.sendMessage?.(result).catch(() => {});
      return new Response(null, { status: 202 });
    }
    if (method === "tools/call") {
      const { name, arguments: args } = params || {};
      const result = await callTool(env, name, args || {});
      const payload = {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(result, null, 2) }]
        }
      };
      const sessionStub = env.MCP_SESSION.get(id2) as any;
      await sessionStub.sendMessage?.(payload).catch(() => {});
      return new Response(null, { status: 202 });
    }
    if (method === "ping") {
      const result = { jsonrpc: "2.0", id, result: {} };
      const sessionStub = env.MCP_SESSION.get(id2) as any;
      await sessionStub.sendMessage?.(result).catch(() => {});
      return new Response(null, { status: 202 });
    }
    const errResult = { jsonrpc: "2.0", id, error: { code: -32601, message: "method not found: " + method } };
    const sessionStub = env.MCP_SESSION.get(id2) as any;
    await sessionStub.sendMessage?.(errResult).catch(() => {});
    return new Response(null, { status: 202 });
  } catch (e: any) {
    const errResult = { jsonrpc: "2.0", id, error: { code: -32000, message: e?.message || "error" } };
    const sessionStub = env.MCP_SESSION.get(id2) as any;
    await sessionStub.sendMessage?.(errResult).catch(() => {});
    return new Response(null, { status: 202 });
  }
}
