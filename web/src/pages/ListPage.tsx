import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../lib/api";
import { relTime } from "../lib/time";
import { SkeletonCard } from "../components/Skeleton";
import { Plus, Search, ChevronDown, SlidersHorizontal } from "lucide-react";

const STATUSES = ["", "open", "in_progress", "done", "closed"];

function ActorTag({ name }: { name: string }) {
  const kind = name === "web-user" ? "human" : "agent";
  return (
    <span className="actor-tag" data-kind={kind} title={kind}>
      {name}
    </span>
  );
}

function statusLabel(s: string) {
  return s.replace("_", " ");
}

export function ListPage() {
  const [sp, setSp] = useSearchParams();
  const status = sp.get("status") || "";
  const label = sp.get("label") || "";
  const q = sp.get("q") || "";
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [kw, setKw] = useState(q);

  async function load() {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (status) params.status = status;
      if (q) params.q = q;
      if (label) params.label = label;
      const rs = await api.listIssues(params);
      setItems(rs.items);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, [status, q, label]);

  const subtitle = useMemo(() => {
    const bits = [];
    if (status) bits.push(statusLabel(status));
    if (label) bits.push(`#${label}`);
    if (q) bits.push(`“${q}”`);
    return bits.length ? bits.join(" · ") : "All open work, sorted by last activity";
  }, [status, label, q]);

  return (
    <div className="workspace-page">
      <div className="workspace-heading">
        <div>
          <div className="page-kicker">Issue ledger</div>
          <h1 className="page-title">Issues</h1>
          <p className="page-subtitle">{subtitle}</p>
        </div>
        <div className="heading-actions">
          <div className="count-chip">{loading ? "—" : items.length} shown</div>
          <Link to="/new" className="btn btn-primary">
            <Plus size={14} strokeWidth={2} />
            New Issue
          </Link>
        </div>
      </div>

      <form
        className="filter-panel"
        onSubmit={e => {
          e.preventDefault();
          const next = new URLSearchParams(sp);
          if (kw) next.set("q", kw); else next.delete("q");
          setSp(next);
        }}
      >
        <div className="filter-title">
          <SlidersHorizontal size={14} />
          Filters
        </div>
        <div className="filter-bar flex-1">
          <div className="filter-search">
            <Search size={14} className="search-icon" />
            <input
              className="input"
              value={kw}
              onChange={e => setKw(e.target.value)}
              placeholder="Search title / body..."
            />
          </div>
          <div className="filter-select">
            <select
              value={status}
              onChange={e => {
                const next = new URLSearchParams(sp);
                if (e.target.value) next.set("status", e.target.value);
                else next.delete("status");
                setSp(next);
              }}
            >
              {STATUSES.map(s => (
                <option key={s} value={s}>{s || "All status"}</option>
              ))}
            </select>
            <ChevronDown size={13} className="select-chevron" />
          </div>
          <button className="btn filter-submit" type="submit">Search</button>
        </div>
      </form>

      <div className="ledger-panel">
        <div className="ledger-head">
          <span className="col-id">ID</span>
          <span>Issue</span>
          <span className="hidden md:block">Owner</span>
          <span className="hidden lg:block">Updated</span>
          <span>Status</span>
        </div>

        {loading && (
          <div className="divide-y divide-line">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}

        {!loading && items.length === 0 && (
          <div className="empty-state">
            <div className="empty-title">No matching issues</div>
            <div className="empty-copy">Clear a filter or create a new issue to start the ledger.</div>
          </div>
        )}

        {!loading && items.map(it => (
          <Link key={it.id} to={`/issues/${it.id}`} className="ledger-row" data-status={it.status}>
            <span className="ledger-stripe" data-status={it.status} />
            <span className="ledger-id">#{it.id}</span>
            <div className="ledger-main min-w-0">
              <div className="ledger-title">{it.title}</div>
              <div className="ledger-meta md:hidden">
                <ActorTag name={it.created_by || it.author || "web-user"} />
                <span>{relTime(it.updated_at)}</span>
              </div>
              <div className="ledger-labels">
                {(it.labels || []).slice(0, 5).map((l: any) => (
                  <span key={l.id} className="label-pill">{l.name}</span>
                ))}
                {(it.labels || []).length > 5 && (
                  <span className="label-pill muted">+{(it.labels || []).length - 5}</span>
                )}
              </div>
            </div>
            <div className="hidden md:flex ledger-owner">
              <ActorTag name={it.created_by || it.author || "web-user"} />
              {it.updated_by && it.updated_by !== (it.created_by || it.author) && (
                <span className="text-ink-faint">→ {it.updated_by}</span>
              )}
            </div>
            <div className="hidden lg:block text-xs text-ink-faint tabular-nums">
              {relTime(it.updated_at)}
            </div>
            <span className="status-badge justify-self-end" data-status={it.status}>
              {statusLabel(it.status)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
