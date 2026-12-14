import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight, CreditCard, ScanLine, Workflow } from "lucide-react";
import { api, shortDate } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";

function Stat({ label, value, sub, accent }) {
  return (
    <div className="card p-5">
      <div className="eyebrow">{label}</div>
      <div className="mt-2 text-[26px] font-semibold tracking-[-0.03em]" style={accent ? { color: accent } : undefined}>
        {value}
      </div>
      <div className="mt-1 text-[11.5px] text-white/35">{sub}</div>
    </div>
  );
}

export default function Dashboard() {
  const { user, plan, subscription, usage } = useAuth();
  const [runs, setRuns] = useState([]);

  useEffect(() => {
    api("/runs")
      .then((d) => setRuns(d.runs || []))
      .catch(() => setRuns([]));
  }, []);

  const limit = usage?.limit;
  const used = usage?.runs ?? 0;
  const ratio = limit ? Math.min(1, used / limit) : 0;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-3">
          <span className="pulse-dot" />
          <span className="eyebrow">Workspace</span>
        </div>
        <h1 className="mt-3 text-[clamp(26px,3.4vw,36px)] font-semibold leading-tight tracking-[-0.035em]">
          Welcome back, <span className="serif-accent">{user?.name?.split(" ")[0]}</span>
        </h1>
        <p className="mt-2 text-[14px] text-white/45">
          Run a specialist agent or take one invoice from upload to a posted entry.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Runs this month" value={used} sub={limit ? `of ${limit} on ${plan?.name}` : "unlimited on your plan"} />
        <Stat label="Current plan" value={plan?.name || "Starter"} sub={subscription?.status || "active"} accent="#7cf3d0" />
        <Stat
          label="Last run"
          value={runs[0] ? runs[0].status.replace(/_/g, " ") : "No runs yet"}
          sub={runs[0] ? shortDate(runs[0].createdAt) : "Start with an agent"}
        />
      </div>

      {limit && (
        <div className="card p-5">
          <div className="flex items-center justify-between text-[12.5px]">
            <span className="text-white/55">Monthly run allowance</span>
            <span className="font-mono text-white/40">
              {used} / {limit}
            </span>
          </div>
          <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-white/8">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-mint-dim to-mint"
              initial={{ width: 0 }}
              animate={{ width: `${ratio * 100}%` }}
              transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
          {ratio >= 0.8 && (
            <Link to="/app/billing" className="mt-3 inline-flex items-center gap-1 text-[12px] text-mint hover:underline">
              Upgrade your plan <ArrowUpRight size={12} />
            </Link>
          )}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Link to="/app/agents" className="card group p-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-mint/20 bg-mint/10 text-mint">
            <ScanLine size={18} strokeWidth={1.8} />
          </span>
          <h2 className="mt-4 text-[17px] font-semibold">Agent lab</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-white/45">
            Pick one of 12 specialists. Paste a document or some figures. Get a draft with checks and confidence.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] text-mint">
            Open agent lab <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <Link to="/app/workflow" className="card group p-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-azure/20 bg-azure/10 text-azure">
            <Workflow size={18} strokeWidth={1.8} />
          </span>
          <h2 className="mt-4 text-[17px] font-semibold">Invoice workflow</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-white/45">
            Invoice in, posted entry out. Seven steps with an audit event at every stage and a human approval.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] text-azure">
            Run the workflow <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <span className="eyebrow">Recent runs</span>
          <Link to="/app/billing" className="flex items-center gap-1 text-[11.5px] text-white/35 hover:text-white/70">
            <CreditCard size={12} /> Plan
          </Link>
        </div>
        {runs.length === 0 ? (
          <p className="px-6 py-8 text-center text-[13px] text-white/30">
            No runs yet. Start in the agent lab.
          </p>
        ) : (
          <ul className="divide-y divide-white/6">
            {runs.slice(0, 6).map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-6 py-3.5">
                <span className="flex-1 truncate text-[13px] text-white/75">{r.title}</span>
                <span className="font-mono text-[10.5px] uppercase tracking-wider text-white/25">
                  {r.kind === "workflow" ? "workflow" : "agent"}
                </span>
                <span
                  className="chip"
                  style={{
                    fontSize: 10,
                    padding: "3px 8px",
                    color: r.status === "posted" ? "#7cf3d0" : r.status === "awaiting_approval" ? "#f2c98a" : "rgba(233,240,244,.55)",
                  }}
                >
                  {r.status.replace(/_/g, " ")}
                </span>
                <span className="w-[86px] text-right text-[11px] text-white/30">{shortDate(r.createdAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
