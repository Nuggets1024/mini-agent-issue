const BASE = (import.meta.env.VITE_API_BASE as string) || "";
const WEB_ACTOR = "web-user";

function token() {
  return localStorage.getItem("mai_token") || localStorage.getItem("cf_issues_token") || "";
}

async function req(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers || {});
  headers.set("authorization", `Bearer ${token()}`);
  if (!(init.body instanceof FormData) && init.body) {
    headers.set("content-type", "application/json");
  }
  const r = await fetch(`${BASE}${path}`, { ...init, headers });
  if (!r.ok) {
    const t = await r.text();
    throw new Error(`${r.status} ${t}`);
  }
  const ct = r.headers.get("content-type") || "";
  return ct.includes("json") ? r.json() : r.text();
}

// 网页端始终把 actor=web-user 塞进 body，让后端区分 human/agent
function withActor(data: any) {
  return { ...(data || {}), actor: WEB_ACTOR };
}

export const api = {
  verify: (t: string) =>
    fetch(`${BASE}/auth/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: t })
    }).then(r => r.ok),

  listIssues: (params: Record<string, string> = {}) => {
    const q = new URLSearchParams(params).toString();
    return req(`/issues${q ? "?" + q : ""}`) as Promise<{ items: any[] }>;
  },
  getIssue: (id: number) => req(`/issues/${id}`),
  createIssue: (data: any) =>
    req(`/issues`, { method: "POST", body: JSON.stringify(withActor(data)) }),
  updateIssue: (id: number, data: any) =>
    req(`/issues/${id}`, { method: "PATCH", body: JSON.stringify(withActor(data)) }),
  deleteIssue: (id: number) => req(`/issues/${id}`, { method: "DELETE" }),

  addComment: (id: number, body: string) =>
    req(`/issues/${id}/comments`, {
      method: "POST",
      body: JSON.stringify({ body, actor: WEB_ACTOR })
    }),

  stats: () => req(`/stats`) as Promise<any>,

  listLabels: () => req(`/labels`) as Promise<{ items: any[] }>,
  createLabel: (name: string, color = "#666") =>
    req(`/labels`, {
      method: "POST",
      body: JSON.stringify({ name, color })
    }),

  uploadAttachment: (file: File, issue_id?: number) => {
    const fd = new FormData();
    fd.append("file", file);
    if (issue_id) fd.append("issue_id", String(issue_id));
    return req(`/attachments`, { method: "POST", body: fd });
  },

  attachmentUrl: (key: string) => `${BASE}/attachments/${key}`
};

export function setToken(t: string) {
  localStorage.setItem("mai_token", t);
}
export function clearToken() {
  localStorage.removeItem("mai_token");
  localStorage.removeItem("cf_issues_token");
}
export function hasToken() {
  return !!token();
}
