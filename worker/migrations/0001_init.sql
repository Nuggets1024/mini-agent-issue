-- mini-agent-issue schema v2
-- D1 (SQLite) 兼容语法
-- v2 新增字段：created_by / updated_by / resolution / changelog

CREATE TABLE IF NOT EXISTS issues (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT    NOT NULL,
  body         TEXT    NOT NULL DEFAULT '',      -- 需求正文 Markdown
  resolution   TEXT    NOT NULL DEFAULT '',      -- 修复方案 Markdown
  changelog    TEXT    NOT NULL DEFAULT '',      -- 本次改动 Markdown
  status       TEXT    NOT NULL DEFAULT 'open',  -- open | in_progress | done | closed
  priority     TEXT    NOT NULL DEFAULT 'normal',-- low | normal | high | urgent
  assignee     TEXT,
  author       TEXT    NOT NULL DEFAULT 'web-user',  -- 兼容旧字段
  created_by   TEXT    NOT NULL DEFAULT 'web-user',  -- 创建者 actor
  updated_by   TEXT    NOT NULL DEFAULT 'web-user',  -- 最近更新者 actor
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_issues_status     ON issues(status);
CREATE INDEX IF NOT EXISTS idx_issues_updated_at ON issues(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_issues_created_by ON issues(created_by);

CREATE TABLE IF NOT EXISTS labels (
  id      INTEGER PRIMARY KEY AUTOINCREMENT,
  name    TEXT NOT NULL UNIQUE,
  color   TEXT NOT NULL DEFAULT '#666'
);

CREATE TABLE IF NOT EXISTS issue_labels (
  issue_id INTEGER NOT NULL,
  label_id INTEGER NOT NULL,
  PRIMARY KEY (issue_id, label_id),
  FOREIGN KEY (issue_id) REFERENCES issues(id)  ON DELETE CASCADE,
  FOREIGN KEY (label_id) REFERENCES labels(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_id   INTEGER NOT NULL,
  body       TEXT    NOT NULL,
  author     TEXT    NOT NULL DEFAULT 'web-user',
  created_at INTEGER NOT NULL,
  FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_comments_issue_id ON comments(issue_id);

CREATE TABLE IF NOT EXISTS attachments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_id   INTEGER,
  r2_key     TEXT    NOT NULL UNIQUE,
  filename   TEXT    NOT NULL,
  mime       TEXT,
  size       INTEGER,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (issue_id) REFERENCES issues(id) ON DELETE SET NULL
);
