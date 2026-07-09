import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setToken } from "../lib/api";
import { Spinner } from "../components/Skeleton";

export function LoginPage() {
  const nav = useNavigate();
  const [tok, setTok] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const ok = await api.verify(tok);
      if (!ok) { setErr("Invalid token"); return; }
      setToken(tok);
      nav("/");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="h-full flex items-center justify-center">
      <form
        onSubmit={submit}
        className="panel p-6 w-[380px] space-y-3"
      >
        <div>
          <div className="text-base font-semibold mb-1">Sign in</div>
          <div className="text-xs text-ink-faint">
            Enter the AUTH_TOKEN you set via wrangler secret.
          </div>
        </div>
        <input
          type="password"
          className="input"
          value={tok}
          onChange={e => setTok(e.target.value)}
          placeholder="AUTH_TOKEN"
          autoFocus
        />
        {err && <div className="text-xs text-red-600">{err}</div>}
        <button
          className="btn btn-primary w-full justify-center"
          type="submit"
          disabled={loading || !tok}
        >
          {loading && <Spinner size={14} />}
          {loading ? "Verifying..." : "Continue"}
        </button>
      </form>
    </div>
  );
}
