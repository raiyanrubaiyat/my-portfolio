import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { api } from "../lib/api.js";
import PlanCard from "../components/PlanCard.jsx";
import { useAuth } from "../lib/auth.jsx";

export default function Pricing() {
  const { user } = useAuth();
  const [plans, setPlans] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/plans")
      .then((d) => setPlans(d.plans || []))
      .catch((e) => setError(e.message));
  }, []);

  return (
    <div className="relative min-h-screen overflow-hidden px-5 py-12 sm:px-8">
      <div className="grid-bg" />
      <div
        className="aurora"
        style={{ width: 560, height: 560, top: -280, left: "50%", marginLeft: -280, background: "#1d6b58" }}
      />

      <div className="relative mx-auto max-w-[1000px]">
        <Link to="/" className="inline-flex items-center gap-1.5 text-[12.5px] text-white/40 hover:text-white/80">
          <ArrowLeft size={13} /> Back to the site
        </Link>

        <div className="mt-8 max-w-xl">
          <div className="flex items-center gap-3">
            <span className="pulse-dot" />
            <span className="eyebrow">Pricing</span>
          </div>
          <h1 className="mt-4 text-[clamp(30px,5vw,46px)] font-semibold leading-[1.05] tracking-[-0.04em]">
            Pay for the runs you use
            <span className="serif-accent"> — keep every approval.</span>
          </h1>
          <p className="mt-4 text-[14.5px] leading-relaxed text-white/50">
            Every plan includes deterministic checks, typed agent outputs and a human approval step. No plan
            lets an agent post on its own.
          </p>
        </div>

        {error && (
          <div className="mt-6 rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-[13px] text-red-200/90">
            {error}
          </div>
        )}

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <PlanCard
              key={p.id}
              plan={p}
              current={null}
              onSelect={null}
              cta="Choose plan"
            />
          ))}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <Link
              key={p.id}
              to={user ? "/app/billing" : `/signup?plan=${p.id}`}
              className={`btn w-full ${p.popular ? "btn-primary" : "btn-ghost"}`}
            >
              {p.id === "free" ? "Start free" : `Choose ${p.name}`}
            </Link>
          ))}
        </div>

        <div className="card-soft mt-10 flex items-start gap-3 p-5">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-mint" />
          <p className="text-[11.5px] leading-relaxed text-white/35">
            Prices in US dollars, billed monthly. Cancel any time. Figures on this site are illustrative.
          </p>
        </div>
      </div>
    </div>
  );
}
