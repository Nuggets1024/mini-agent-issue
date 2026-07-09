import { Hono } from "hono";
import type { Env } from "../types";
import { now } from "../types";
import { requireAuth } from "../lib/auth";

const app = new Hono<{ Bindings: Env }>();
app.use("*", requireAuth);

// GET /stats — 看板聚合数据
// 返回：
//   total, by_status[]
//   top_creators[]（区分 human/agent 分组）
//   trend_14d[]（近 14 天每天 created / closed）
//   pending_top[]（最久未 done 的 open issue 前 5）
app.get("/", async c => {
  const db = c.env.DB;
  const t = now();
  const day = 86400;

  // 1. 总数 + 各状态分布
  const totalRow = await db.prepare("SELECT COUNT(*) AS n FROM issues").first<{ n: number }>();
  const byStatusRs = await db
    .prepare("SELECT status, COUNT(*) AS n FROM issues GROUP BY status")
    .all<{ status: string; n: number }>();

  // 2. 创建者 top（区分 human vs agent）
  //    规则：created_by = 'web-user' 视为 human，其它视为 agent
  const creatorsRs = await db
    .prepare(
      "SELECT created_by, COUNT(*) AS n FROM issues GROUP BY created_by ORDER BY n DESC LIMIT 20"
    )
    .all<{ created_by: string; n: number }>();
  const top_creators = (creatorsRs.results || []).map(r => ({
    name: r.created_by,
    count: r.n,
    kind: r.created_by === "web-user" ? "human" : "agent"
  }));

  // 3. 近 14 天趋势（按天分桶）
  const since = t - 14 * day;
  const createdRs = await db
    .prepare(
      "SELECT CAST((created_at / 86400) AS INTEGER) AS d, COUNT(*) AS n FROM issues WHERE created_at >= ? GROUP BY d"
    )
    .bind(since)
    .all<{ d: number; n: number }>();
  const closedRs = await db
    .prepare(
      "SELECT CAST((updated_at / 86400) AS INTEGER) AS d, COUNT(*) AS n FROM issues WHERE updated_at >= ? AND status IN ('done','closed') GROUP BY d"
    )
    .bind(since)
    .all<{ d: number; n: number }>();
  const createdMap = new Map((createdRs.results || []).map(r => [r.d, r.n]));
  const closedMap = new Map((closedRs.results || []).map(r => [r.d, r.n]));
  const today = Math.floor(t / day);
  const trend_14d = [];
  for (let i = 13; i >= 0; i--) {
    const d = today - i;
    trend_14d.push({
      date: new Date(d * day * 1000).toISOString().slice(0, 10),
      created: createdMap.get(d) || 0,
      closed: closedMap.get(d) || 0
    });
  }

  // 4. 待处理 top 5（最久未 done 的 open issue）
  const pendingRs = await db
    .prepare(
      "SELECT id, title, status, created_by, updated_by, created_at, updated_at FROM issues WHERE status IN ('open','in_progress') ORDER BY created_at ASC LIMIT 5"
    )
    .all();

  return c.json({
    total: totalRow?.n || 0,
    by_status: byStatusRs.results || [],
    top_creators,
    trend_14d,
    pending_top: pendingRs.results || [],
    generated_at: t
  });
});

export default app;
