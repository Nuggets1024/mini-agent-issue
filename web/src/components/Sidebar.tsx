import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../lib/api";
import { Circle, CircleDot, CheckCircle2, Archive, Inbox, Tag, RefreshCw } from "lucide-react";

const STATUS_ITEMS = [
  { key: "",             label: "All",         icon: Inbox },
  { key: "open",         label: "Open",        icon: Circle },
  { key: "in_progress",  label: "In Progress", icon: CircleDot },
  { key: "done",         label: "Done",        icon: CheckCircle2 },
  { key: "closed",       label: "Closed",      icon: Archive }
];

export function Sidebar() {
  const loc = useLocation();
  const params = new URLSearchParams(loc.search);
  const status = params.get("status") || "";
  const activeLabel = params.get("label") || "";
  const [labels, setLabels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadLabels() {
    setLoading(true);
    try {
      const rs = await api.listLabels();
      setLabels(rs.items || []);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { loadLabels(); }, []);

  function buildQuery(next: Record<string, string | null>) {
    const p = new URLSearchParams(loc.search);
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "") p.delete(k);
      else p.set(k, v);
    }
    const s = p.toString();
    return s ? `/?${s}` : "/";
  }

  return (
    <aside className="workspace-sidebar">
      <div className="side-block">
        <div className="side-heading">Status</div>
        <nav className="space-y-0.5">
          {STATUS_ITEMS.map(({ key, label, icon: Icon }) => (
            <Link
              key={key || "all"}
              to={buildQuery({ status: key || null })}
              data-active={status === key}
              className="side-item"
            >
              <Icon size={14} strokeWidth={1.8} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="side-block">
        <div className="side-heading flex items-center justify-between">
          <span>Labels</span>
          <button
            type="button"
            className="text-ink-faint hover:text-ink"
            onClick={loadLabels}
            title="Refresh"
          >
            <RefreshCw size={11} strokeWidth={1.6} className={loading ? "spin" : ""} />
          </button>
        </div>

        <nav className="space-y-0.5">
          {activeLabel && (
            <Link to={buildQuery({ label: null })} className="side-item text-ink-faint">
              <Tag size={14} strokeWidth={1.6} />
              <span>Clear filter</span>
            </Link>
          )}
          {loading && labels.length === 0 && (
            <div className="px-2 py-1 space-y-1">
              <div className="skel-line" style={{ height: 10, width: "70%" }} />
              <div className="skel-line" style={{ height: 10, width: "55%" }} />
              <div className="skel-line" style={{ height: 10, width: "65%" }} />
            </div>
          )}
          {!loading && labels.length === 0 && (
            <div className="px-2 py-1 text-xs text-ink-faint">No labels yet.</div>
          )}
          {labels.map(l => (
            <Link
              key={l.id}
              to={buildQuery({ label: activeLabel === l.name ? null : l.name })}
              data-active={activeLabel === l.name}
              className="side-item label-side-item"
              title={l.name}
            >
              <Tag size={14} strokeWidth={1.6} />
              <span className="truncate">{l.name}</span>
            </Link>
          ))}
        </nav>
      </div>
    </aside>
  );
}
