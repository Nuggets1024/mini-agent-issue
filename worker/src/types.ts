export interface Env {
  DB: D1Database;
  R2: R2Bucket;
  AUTH_TOKEN: string;
  CORS_ORIGIN?: string;
  MCP_SESSION: DurableObjectNamespace;
}

export interface Issue {
  id: number;
  title: string;
  body: string;
  resolution: string;
  changelog: string;
  status: "open" | "in_progress" | "done" | "closed";
  priority: "low" | "normal" | "high" | "urgent";
  assignee: string | null;
  author: string;
  created_by: string;
  updated_by: string;
  created_at: number;
  updated_at: number;
  labels?: Label[];
}

export interface Label {
  id: number;
  name: string;
  color: string;
}

export interface Comment {
  id: number;
  issue_id: number;
  body: string;
  author: string;
  created_at: number;
}

export const now = () => Math.floor(Date.now() / 1000);
