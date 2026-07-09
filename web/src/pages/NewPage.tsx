import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../lib/api";
import { IssueEditor } from "../components/IssueEditor";
import { ChevronLeft } from "lucide-react";

export function NewPage() {
  const nav = useNavigate();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [resolution, setResolution] = useState("");
  const [changelog, setChangelog] = useState("");
  const [labels, setLabels] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const rs: any = await api.createIssue({
        title: title.trim(),
        body,
        resolution,
        changelog,
        labels: labels.split(",").map(s => s.trim()).filter(Boolean)
      });
      nav(`/issues/${rs.id}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-6">
      <Link to="/" className="btn btn-ghost mb-3 -ml-2">
        <ChevronLeft size={14} /> Back
      </Link>
      <h1 className="text-lg font-semibold mb-4">New Issue</h1>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="block text-xs text-ink-muted mb-1">Title</label>
          <input
            className="input"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="A short summary"
            required
          />
        </div>
        <div>
          <label className="block text-xs text-ink-muted mb-1">Labels (comma-separated)</label>
          <input
            className="input"
            value={labels}
            onChange={e => setLabels(e.target.value)}
            placeholder="e.g. bug, backend"
          />
        </div>
        <div>
          <label className="block text-xs text-ink-muted mb-1">Description</label>
          <IssueEditor value={body} onChange={setBody} placeholder="Markdown requirement / description..." />
        </div>
        <div>
          <label className="block text-xs text-ink-muted mb-1">Resolution (optional)</label>
          <IssueEditor value={resolution} onChange={setResolution} placeholder="Fix plan, if any..." />
        </div>
        <div>
          <label className="block text-xs text-ink-muted mb-1">Changelog (optional)</label>
          <IssueEditor value={changelog} onChange={setChangelog} placeholder="Actual code / config changes..." />
        </div>
        <div className="flex justify-end gap-2">
          <Link to="/" className="btn">Cancel</Link>
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? "Creating..." : "Create issue"}
          </button>
        </div>
      </form>
    </div>
  );
}
