import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { Skeleton } from "../components/Skeleton";
import { TrendChart } from "../components/TrendChart";

function ActorTag({ name }: { name: string }) {
  const kind = name === "web-user" ? "human" : "agent";
  return <span className="actor-tag" data-kind={kind}>{name}</span>;
}

export function DashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string>("");

  useEffect(() => {
    api.stats()
      .then(setData)
      .catch(e => setErr(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="p-6">
        <Skeleton lines={1} className="w-32 mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="panel p-4"><Skeleton lines={4} /></div>
          <div className="panel p-4"><Skeleton lines={4} /></div>
          <div className="panel p-4 md:col-span-2"><Skeleton lines={5} /></div>
        </div>
      </div>
    );
  }

  if (err) return <div className="p-6 text-sm text-red-800">Failed: {err}</div>;

  const byStatusMap: Record<string, number> = {};
  for (const r of data.by_status || []) byStatusMap[r.status] = r.n;
  const statusOrder = ["open", "in_progress", "done", "closed"];

  const trend = data.trend_14d || [];
  const trendSumCreated = trend.reduce((s: number, d: any) => s + d.created, 0);
  const trendSumClosed = trend.reduce((s: number, d: any) => s + d.closed, 0);

  return (
    <div className="p-6">
      <h1 className="text-lg font-semibold mb-4">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

        {/* 1. 总数 & 各状态分布 */}
        <section className="stat-card">
          <h3>Total & Status Distribution</h3>
          <div className="flex items-end justify-between gap-4">
            <div>
              <div className="stat-num">{data.total}</div>
              <div className="text-[11px] text-ink-faint mt-1">issues in total</div>
            </div>
            <div className="flex-1 flex flex-col gap-1 min-w-0">
              {statusOrder.map(s => {
                const n = byStatusMap[s] || 0;
                const pct = data.total ? (n / data.total) * 100 : 0;
                return (
                  <div key={s} className="flex items-center gap-2 text-xs">
                    <span className="status-badge shrink-0" data-status={s}>
                      {s.replace("_", " ")}
                    </span>
                    <div className="flex-1 h-1.5 bg-bg-soft rounded-sm overflow-hidden">
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            s === "open" ? "#b8860b" :
                            s === "in_progress" ? "#2563eb" :
                            s === "done" ? "#16a34a" : "#6b7280"
                        }}
                      />
                    </div>
                    <span className="text-ink tabular-nums w-6 text-right">{n}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 2. 创建者 top */}
        <section className="stat-card">
          <h3>Top Creators (human vs agent)</h3>
          {(data.top_creators || []).length === 0 ? (
            <div className="text-ink-faint text-sm">No data.</div>
          ) : (
            <ul className="space-y-1.5">
              {(data.top_creators || []).map((c: any) => {
                const max = data.top_creators[0].count || 1;
                const pct = (c.count / max) * 100;
                return (
                  <li key={c.name} className="flex items-center gap-2 text-xs">
                    <ActorTag name={c.name} />
                    <div className="flex-1 h-1.5 bg-bg-soft rounded-sm overflow-hidden">
                      <div
                        className="h-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: c.kind === "agent" ? "#2563eb" : "#6b7280"
                        }}
                      />
                    </div>
                    <span className="tabular-nums text-ink w-8 text-right">{c.count}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* 3. 近 14 天新增/关闭趋势 —— SVG 图表 */}
        <section className="stat-card md:col-span-2">
          <div className="flex items-baseline justify-between mb-2">
            <h3 className="mb-0">Last 14 Days · Created / Closed</h3>
            <div className="text-[11px] text-ink-faint">
              total: <span className="text-ink tabular-nums">{trendSumCreated}</span> created ·
              <span className="text-ink tabular-nums ml-1">{trendSumClosed}</span> closed
            </div>
          </div>
          {trend.length === 0 ? (
            <div className="text-ink-faint text-sm py-6 text-center">No data.</div>
          ) : (
            <TrendChart data={trend} height={200} />
          )}
        </section>

        {/* 4. 待处理 top 5 */}
        <section className="stat-card md:col-span-2">
          <h3>Oldest Pending (top 5)</h3>
          {(data.pending_top || []).length === 0 ? (
            <div className="text-ink-faint text-sm">Nothing pending. Nice.</div>
          ) : (
            <ul className="divide-y divide-line">
              {(data.pending_top || []).map((it: any) => (
                <li key={it.id}>
                  <Link
                    to={`/issues/${it.id}`}
                    className="flex items-center gap-2 px-1 py-2 hover:bg-bg-soft -mx-1 rounded"
                  >
                    <span className="status-dot shrink-0" data-status={it.status} />
                    <span className="text-ink-faint text-xs tabular-nums w-6">#{it.id}</span>
                    <span className="text-sm text-ink truncate flex-1">{it.title}</span>
                    <ActorTag name={it.created_by} />
                    <span className="status-badge shrink-0" data-status={it.status}>
                      {it.status.replace("_", " ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
