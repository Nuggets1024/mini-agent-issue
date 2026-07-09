import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { api } from "../lib/api";
import { relTime } from "../lib/time";
import { IssueEditor } from "../components/IssueEditor";
import { MarkdownView } from "../components/MarkdownView";
import { Skeleton, Spinner } from "../components/Skeleton";
import { Pencil, Save, X, Trash2, ChevronLeft, ChevronUp, ChevronDown } from "lucide-react";

const STATUSES = ["open", "in_progress", "done", "closed"] as const;

function ActorTag({ name }: { name?: string }) {
  if (!name) return null;
  const kind = name === "web-user" ? "human" : "agent";
  return <span className="actor-tag" data-kind={kind}>{name}</span>;
}

export function DetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [neighbors, setNeighbors] = useState<{ prev: number | null; next: number | null; idx: number; total: number }>(
    { prev: null, next: null, idx: 0, total: 0 }
  );
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [resolution, setResolution] = useState("");
  const [changelog, setChangelog] = useState("");
  const [status, setStatus] = useState<string>("open");
  const [labelsText, setLabelsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [comment, setComment] = useState("");

  async function load() {
    const curId = Number(id);
    const [d, listRs] = await Promise.all([
      api.getIssue(curId),
      api.listIssues({ limit: "200" }) as Promise<{ items: any[] }>
    ]);
    setData(d);
    setTitle(d.title);
    setBody(d.body || "");
    setResolution(d.resolution || "");
    setChangelog(d.changelog || "");
    setStatus(d.status);
    setLabelsText((d.labels || []).map((l: any) => l.name).join(", "));

    // 计算前后邻居
    const items = listRs.items || [];
    const idx = items.findIndex(it => it.id === curId);
    setNeighbors({
      prev: idx > 0 ? items[idx - 1].id : null,
      next: idx >= 0 && idx < items.length - 1 ? items[idx + 1].id : null,
      idx: idx + 1,
      total: items.length
    });
  }
  useEffect(() => { load(); }, [id]);

  async function save() {
    setSaving(true);
    try {
      await api.updateIssue(Number(id), {
        title,
        body,
        resolution,
        changelog,
        status,
        labels: labelsText.split(",").map(s => s.trim()).filter(Boolean)
      });
      setEditing(false);
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function del() {
    if (!confirm("Delete this issue?")) return;
    await api.deleteIssue(Number(id));
    nav("/");
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    await api.addComment(Number(id), comment);
    setComment("");
    await load();
  }

  if (!data) {
    return (
      <div className="p-6">
        <div className="mb-3"><Skeleton lines={1} className="w-24" /></div>
        <Skeleton lines={2} className="mb-4" />
        <Skeleton lines={1} className="w-48 mb-4" />
        <Skeleton lines={6} />
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* 顶部工具条：Back + 位置指示 + 上/下 */}
      <div className="flex items-center justify-between mb-3">
        <Link to="/" className="btn btn-ghost -ml-2">
          <ChevronLeft size={14} /> Back
        </Link>
        <div className="flex items-center gap-2">
          <span className="text-xs text-ink-faint tabular-nums">
            {neighbors.idx} / {neighbors.total}
          </span>
          <button
            className="btn"
            disabled={!neighbors.prev}
            onClick={() => neighbors.prev && nav(`/issues/${neighbors.prev}`)}
            title="Previous issue"
          >
            <ChevronUp size={14} /> Prev
          </button>
          <button
            className="btn"
            disabled={!neighbors.next}
            onClick={() => neighbors.next && nav(`/issues/${neighbors.next}`)}
            title="Next issue"
          >
            Next <ChevronDown size={14} />
          </button>
        </div>
      </div>

      {/* header */}
      <div className="flex items-start gap-3 mb-4">
        <span className="text-ink-faint tabular-nums mt-1">#{data.id}</span>
        <div className="flex-1">
          {editing ? (
            <input
              className="input text-base font-semibold"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          ) : (
            <h1 className="text-xl font-semibold leading-snug">{data.title}</h1>
          )}
          <div className="text-xs text-ink-faint mt-1 flex items-center gap-2 flex-wrap">
            <span>opened by</span>
            <ActorTag name={data.created_by || data.author} />
            <span className="text-line-strong">·</span>
            <span>last update by</span>
            <ActorTag name={data.updated_by || data.created_by || data.author} />
            <span className="text-line-strong">·</span>
            <span>{relTime(data.updated_at)}</span>
          </div>
        </div>
        {!editing ? (
          <>
            <button className="btn" onClick={() => setEditing(true)}>
              <Pencil size={14} /> Edit
            </button>
            <button className="btn" onClick={del}>
              <Trash2 size={14} /> Delete
            </button>
          </>
        ) : (
          <>
            <button className="btn" onClick={() => { setEditing(false); load(); }}>
              <X size={14} /> Cancel
            </button>
            <button className="btn btn-primary" onClick={save} disabled={saving}>
              {saving ? <Spinner size={14} /> : <Save size={14} />}
              {saving ? "Saving..." : "Save"}
            </button>
          </>
        )}
      </div>

      {/* meta */}
      <div className="flex items-center gap-3 mb-4 text-sm">
        <div className="flex items-center gap-1.5">
          <span className="text-ink-faint text-xs">Status</span>
          {editing ? (
            <select
              className="input py-1 w-auto"
              value={status}
              onChange={e => setStatus(e.target.value)}
            >
              {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          ) : (
            <span className="status-badge" data-status={data.status}>
              {data.status.replace("_", " ")}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-1">
          <span className="text-ink-faint text-xs">Labels</span>
          {editing ? (
            <input
              className="input py-1"
              value={labelsText}
              onChange={e => setLabelsText(e.target.value)}
              placeholder="comma,separated"
            />
          ) : (
            <div className="flex gap-1 flex-wrap">
              {(data.labels || []).map((l: any) => (
                <span key={l.id} className="text-[10.5px] px-1.5 py-[1px] rounded-sm border border-line text-ink-muted">
                  {l.name}
                </span>
              ))}
              {!(data.labels || []).length && (
                <span className="text-ink-faint text-xs">none</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* body */}
      <section className="mb-6">
        <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-2">Description</h2>
        <div className="panel p-4">
          {editing ? (
            <IssueEditor value={body} onChange={setBody} placeholder="Markdown description..." />
          ) : (
            <MarkdownView>{data.body}</MarkdownView>
          )}
        </div>
      </section>

      {/* resolution */}
      <section className="mb-6">
        <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-2">Resolution</h2>
        <div className="panel p-4">
          {editing ? (
            <IssueEditor value={resolution} onChange={setResolution} placeholder="Fix plan..." />
          ) : (
            <MarkdownView>{data.resolution}</MarkdownView>
          )}
        </div>
      </section>

      {/* changelog */}
      <section className="mb-6">
        <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-2">Changelog</h2>
        <div className="panel p-4">
          {editing ? (
            <IssueEditor value={changelog} onChange={setChangelog} placeholder="Actual code / config changes..." />
          ) : (
            <MarkdownView>{data.changelog}</MarkdownView>
          )}
        </div>
      </section>

      {/* comments */}
      <section>
        <h2 className="text-xs uppercase tracking-wider text-ink-faint mb-2">
          Comments ({(data.comments || []).length})
        </h2>
        <div className="panel divide-y divide-line mb-3">
          {(data.comments || []).length === 0 && (
            <div className="p-4 text-sm text-ink-faint">No comments yet.</div>
          )}
          {(data.comments || []).map((c: any) => (
            <div key={c.id} className="px-4 py-3">
              <div className="flex items-center gap-2 mb-1 text-xs text-ink-faint">
                <ActorTag name={c.author} />
                <span>{relTime(c.created_at)}</span>
              </div>
              <div className="prose-md text-sm">
                <MarkdownView>{c.body}</MarkdownView>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={submitComment} className="flex gap-2">
          <input
            className="input flex-1"
            value={comment}
            onChange={e => setComment(e.target.value)}
            placeholder="Add a comment..."
          />
          <button className="btn btn-primary" type="submit" disabled={!comment.trim()}>
            Comment
          </button>
        </form>
      </section>
    </div>
  );
}
