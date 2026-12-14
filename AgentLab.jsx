import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, Play, Sparkles } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import ResultPanel from "../../components/ResultPanel.jsx";
import { Alert } from "../../components/form.jsx";

export default function AgentLab() {
  const { refresh } = useAuth();
  const [agents, setAgents] = useState([]);
  const [active, setActive] = useState(null);
  const [input, setInput] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [quota, setQuota] = useState(false);
  const [busy, setBusy] = useState(false);
  const [approving, setApproving] = useState(false);
  const [posted, setPosted] = useState(false);

  useEffect(() => {
    api("/agents")
      .then((d) => {
        setAgents(d.agents || []);
        setActive(d.agents?.[0] || null);
        setInput(d.agents?.[0]?.sample || "");
      })
      .catch((e) => setError(e.message));
  }, []);

  const choose = (agent) => {
    setActive(agent);
    setInput(agent.sample || "");
    setResult(null);
    setError("");
    setQuota(false);
    setPosted(false);
  };

  const run = async () => {
    if (!active) return;
    setBusy(true);
    setError("");
    setQuota(false);
    setResult(null);
    setPosted(false);
    try {
      const data = await api(`/agents/${active.slug}/run`, { method: "POST", body: { input } });
      setResult(data);
      refresh();
    } catch (e) {
      setError(e.message);
      if (e.code === "quota_exceeded") setQuota(true);
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (!result?.id) return;
    setApproving(true);
    try {
      await api(`/runs/${result.id}/approve`, { method: "POST" });
      setPosted(true);
      setResult((r) => ({
        ...r,
        status: "posted",
        steps: (r.steps || []).map((s) => ({ ...s, status: "done" })),
      }));
    } catch (e) {
      setError(e.message);
    } finally {
      setApproving(false);
    }
  };

  const grouped = useMemo(() => agents, [agents]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="eyebrow">Agent lab</span>
          <h1 className="mt-2 text-[clamp(24px,3vw,32px)] font-semibold tracking-[-0.03em]">Run a specialist agent</h1>
          <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-white/45">
            Each agent has typed input, a bounded job and a required approval. Nothing posts on its own.
          </p>
        </div>
        <span className="chip" style={{ fontSize: 11 }}>
          <Sparkles size={11} className="text-mint" /> {agents.length} agents
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <div className="card-soft max-h-[420px] overflow-y-auto p-2 lg:max-h-[600px]">
          {grouped.map((a) => {
            const selected = active?.slug === a.slug;
            return (
              <button
                key={a.slug}
                type="button"
                onClick={() => choose(a)}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors"
                style={{
                  background: selected ? "rgba(124,243,208,0.08)" : "transparent",
                  color: selected ? "#eafff8" : "rgba(233,240,244,0.55)",
                }}
              >
                <span className="flex-1 truncate">{a.name}</span>
                {a.mvp && (
                  <span className="rounded-full bg-mint/10 px-1.5 py-0.5 font-mono text-[9px] uppercase text-mint">mvp</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="min-w-0 space-y-4">
          {active && (
            <div className="card p-6">
              <h2 className="text-[18px] font-semibold">{active.name}</h2>
              <p className="mt-1.5 text-[13px] leading-relaxed text-white/45">{active.summary}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className="chip" style={{ fontSize: 10.5 }}>in: {active.input}</span>
                <span className="chip" style={{ fontSize: 10.5 }}>out: {active.output}</span>
              </div>

              <label className="mt-5 block">
                <span className="eyebrow">Input</span>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  rows={7}
                  spellCheck={false}
                  className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-[12.5px] leading-relaxed text-white/85 outline-none transition-colors placeholder:text-white/25 focus:border-mint/50"
                  placeholder="Paste invoice text, bank lines or figures…"
                />
              </label>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button type="button" className="btn btn-primary" onClick={run} disabled={busy}>
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                  {busy ? "Running…" : "Run agent"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: "9px 16px", fontSize: 12.5 }}
                  onClick={() => {
                    setInput(active.sample || "");
                    setResult(null);
                  }}
                >
                  Load sample
                </button>
              </div>
            </div>
          )}

          {error && (
            <Alert>
              {error}
              {quota && (
                <>
                  {" "}
                  <Link to="/app/billing" className="underline">
                    See plans
                  </Link>
                </>
              )}
            </Alert>
          )}

          {result && <ResultPanel result={result} onApprove={approve} approving={approving} posted={posted} />}

          {!result && !error && (
            <div className="card-soft grid place-items-center px-6 py-16 text-center">
              <p className="max-w-sm text-[13px] leading-relaxed text-white/30">
                Choose an agent, adjust the sample text, then run it. The draft, the checks and the confidence
                score appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
