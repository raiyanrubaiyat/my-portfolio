import { useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FileText, Loader2, Play, ShieldCheck } from "lucide-react";
import { api, money } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import ResultPanel from "../../components/ResultPanel.jsx";
import { Alert } from "../../components/form.jsx";

const SAMPLE = `Invoice from Northwind Ltd
Invoice no: INV-2841
Date: 2026-11-04
Consulting services 8,400.00
Software license 2,150.00
Travel reimbursements 460.00
VAT 1,392.00
Total 12,402.00`;

export default function WorkflowRun() {
  const { refresh } = useAuth();
  const [input, setInput] = useState(SAMPLE);
  const [run, setRun] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [posted, setPosted] = useState(false);
  const [approving, setApproving] = useState(false);
  const [step, setStep] = useState(-1);

  const start = async () => {
    setBusy(true);
    setError("");
    setRun(null);
    setPosted(false);
    setStep(0);
    try {
      const data = await api("/workflow/runs", { method: "POST", body: { input } });
      // Reveal the seven steps in order, like the live trace.
      data.steps.forEach((_, i) => setTimeout(() => setStep(i), i * 260));
      setTimeout(() => setRun(data), data.steps.length * 260 + 80);
      refresh();
    } catch (e) {
      setError(e.message);
      setStep(-1);
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    setApproving(true);
    try {
      await api(`/runs/${run.id}/approve`, { method: "POST" });
      setPosted(true);
      setRun((r) => ({
        ...r,
        status: "posted",
        steps: r.steps.map((s) => ({ ...s, status: "done" })),
      }));
    } catch (e) {
      setError(e.message);
    } finally {
      setApproving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow">Invoice workflow</span>
        <h1 className="mt-2 text-[clamp(24px,3vw,32px)] font-semibold tracking-[-0.03em]">
          From invoice to posted entry
        </h1>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-white/45">
          Seven steps, one audit event at each step. The machine drafts and checks. You approve.
        </p>
      </div>

      <div className="card p-6">
        <label className="block">
          <span className="eyebrow">Paste invoice text</span>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            rows={8}
            spellCheck={false}
            className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-[12.5px] leading-relaxed text-white/85 outline-none transition-colors focus:border-mint/50"
          />
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" onClick={start} disabled={busy}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
            {busy ? "Running…" : "Run workflow"}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: "9px 16px", fontSize: 12.5 }}
            onClick={() => {
              setInput(SAMPLE);
              setRun(null);
              setPosted(false);
              setStep(-1);
            }}
          >
            Load sample invoice
          </button>
          <span className="text-[11.5px] text-white/25">Plain text only. No file leaves this machine.</span>
        </div>
      </div>

      {error && (
        <Alert>
          {error} {error.includes("runs") && <Link to="/app/billing" className="underline">See plans</Link>}
        </Alert>
      )}

      {step >= 0 && (
        <div className="card p-6">
          <div className="eyebrow">Live trace</div>
          <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {["Document in", "Fields out", "Checks run", "Accounts picked", "Journal drafted", "Review", "Posted once"].map(
              (label, i) => {
                const done = step > i;
                const current = step === i;
                return (
                  <li
                    key={label}
                    className="flex items-center gap-2 rounded-xl border px-3 py-2.5 transition-colors"
                    style={{
                      borderColor: done || current ? "rgba(124,243,208,.22)" : "rgba(255,255,255,.07)",
                      background: done || current ? "rgba(124,243,208,.05)" : "transparent",
                    }}
                  >
                    <span
                      className="grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[9px]"
                      style={{
                        background: done ? "rgba(124,243,208,.18)" : "rgba(255,255,255,.05)",
                        color: done || current ? "#7cf3d0" : "rgba(233,240,244,.35)",
                      }}
                    >
                      {done ? <Check size={10} strokeWidth={3} /> : i + 1}
                    </span>
                    <span className="text-[12px]" style={{ color: done || current ? "rgba(233,240,244,.8)" : "rgba(233,240,244,.35)" }}>
                      {label}
                    </span>
                  </li>
                );
              }
            )}
          </ol>
        </div>
      )}

      <AnimatePresence>
        {run && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {posted && (
              <div className="card flex flex-wrap items-center gap-3 border-mint/25 p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-mint/15 text-mint">
                  <ShieldCheck size={17} />
                </span>
                <div className="flex-1">
                  <div className="text-[13.5px] font-medium text-mint">Posted once. Audit trail written.</div>
                  <div className="text-[11.5px] text-white/35">
                    Reversal only. The entry cannot be silently edited.
                  </div>
                </div>
                <Link to="/app" className="btn btn-ghost" style={{ padding: "8px 14px", fontSize: 12 }}>
                  <FileText size={13} /> Overview
                </Link>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-white/30">
              <span className="chip" style={{ fontSize: 10.5 }}>{run.title}</span>
              <span className="chip" style={{ fontSize: 10.5 }}>
                Dr {money(run.journal?.debit)} / Cr {money(run.journal?.credit)}
              </span>
            </div>
            <ResultPanel result={run} onApprove={approve} approving={approving} posted={posted} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
