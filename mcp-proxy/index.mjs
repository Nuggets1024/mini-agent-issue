#!/usr/bin/env node
/**
 * stdio -> HTTP MCP proxy
 * 读 stdin 每行一个 JSON-RPC，POST 到远端 /mcp，把响应写回 stdout。
 * MCP 客户端 (mini-agent / Claude Desktop) 走 stdio 协议。
 *
 * 环境变量：
 *   MCP_URL           远端 endpoint，例如 https://xxx/mcp
 *   MCP_AUTH_TOKEN    Bearer token
 */

const URL_ENDPOINT = process.env.MCP_URL || "";
const TOKEN = process.env.MCP_AUTH_TOKEN || "";

if (!URL_ENDPOINT) {
  console.error("[cf-issues-proxy] MCP_URL not set");
  process.exit(1);
}

function log(...a) {
  // MCP stdio 协议 stdout 只能是 JSON-RPC，其它都写 stderr
  console.error("[cf-issues-proxy]", ...a);
}

async function forward(msg) {
  try {
    const res = await fetch(URL_ENDPOINT, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(TOKEN ? { authorization: `Bearer ${TOKEN}` } : {})
      },
      body: JSON.stringify(msg)
    });
    const text = await res.text();
    if (!res.ok) {
      log("HTTP", res.status, text.slice(0, 200));
    }
    // 只有带 id 的请求需要写回响应（通知不需要响应）
    if (msg.id !== undefined) {
      process.stdout.write(text.trim() + "\n");
    }
  } catch (e) {
    log("forward error:", e?.message || e);
    if (msg.id !== undefined) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: msg.id,
          error: { code: -32000, message: String(e?.message || e) }
        }) + "\n"
      );
    }
  }
}

let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", chunk => {
  buffer += chunk;
  let idx;
  while ((idx = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch (e) {
      log("bad json:", line.slice(0, 100));
      continue;
    }
    forward(msg);
  }
});

process.stdin.on("end", () => { ended = true; maybeExit(); });
log("started, forwarding to", URL_ENDPOINT);

  }
});

process.stdin.on("end", () => process.exit(0));
log("started, forwarding to", URL_ENDPOINT);
