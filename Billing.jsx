import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CreditCard, ShieldCheck } from "lucide-react";
import { api, shortDate } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import PlanCard from "../../components/PlanCard.jsx";
import { Alert } from "../../components/form.jsx";

export default function Billing() {
  const { plan: currentPlan, subscription, usage, refresh } = useAuth();
  const [plans, setPlans] = useState([]);
  const [billingReady, setBillingReady] = useState(false);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    api("/plans")
      .then((d) => {
        setPlans(d.plans || []);
        setBillingReady(Boolean(d.billingReady));
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    const state = params.get("checkout");
    if (!state) return;
    if (state === "success") {
      setNotice("Payment received. Your plan is active.");
      refresh();
    }
    if (state === "cancelled") setNotice("Checkout was cancelled. Nothing was charged.");
    params.delete("checkout");
    setParams(params, { replace: true });
  }, [params, setParams, refresh]);

  const upgrade = async (plan) => {
    setBusy(plan.id);
    setError("");
    setNotice("");
    try {
      const data = await api("/billing/checkout", {
        method: "POST",
        body: { plan: plan.id, origin: window.location.origin },
      });
      if (data.mode === "stripe" && data.url) {
        window.location.href = data.url;
        return;
      }
      setNotice(data.message || "Plan updated.");
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const cancel = async () => {
    setBusy("cancel");
    setError("");
    try {
      const data = await api("/billing/cancel", { method: "POST" });
      setNotice(data.message);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow">Plan & billing</span>
        <h1 className="mt-2 text-[clamp(24px,3vw,32px)] font-semibold tracking-[-0.03em]">Subscription</h1>
        <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-white/45">
          Your plan sets how many agent runs you get each month. Change it at any time.
        </p>
      </div>

      <div className="card flex flex-wrap items-center gap-5 p-6">
        <span className="grid h-11 w-11 place-items-center rounded-xl border border-mint/20 bg-mint/10 text-mint">
          <CreditCard size={19} strokeWidth={1.8} />
        </span>
        <div className="min-w-[160px] flex-1">
          <div className="text-[11.5px] uppercase tracking-wider text-white/30">Current plan</div>
          <div className="mt-1 text-[17px] font-semibold">{currentPlan?.name}</div>
          <div className="mt-0.5 text-[11.5px] text-white/35">
            {subscription?.cancelAtPeriodEnd
              ? `Stops on ${shortDate(subscription.currentPeriodEnd)}`
              : `Renews ${subscription?.currentPeriodEnd ? shortDate(subscription.currentPeriodEnd) : "—"}`}
          </div>
        </div>
        <div className="text-right">
          <div className="text-[11.5px] uppercase tracking-wider text-white/30">This month</div>
          <div className="mt-1 font-mono text-[15px]">
            {usage?.runs ?? 0} / {usage?.limit ?? "∞"} runs
          </div>
        </div>
        {currentPlan?.id !== "free" && (
          <button
            type="button"
            className="btn btn-ghost"
            style={{ padding: "9px 16px", fontSize: 12.5 }}
            onClick={cancel}
            disabled={busy === "cancel" || subscription?.cancelAtPeriodEnd}
          >
            {subscription?.cancelAtPeriodEnd ? "Cancels at period end" : "Cancel plan"}
          </button>
        )}
      </div>

      {!billingReady && (
        <Alert tone="info">
          Stripe is not connected yet, so upgrades activate in demo mode. Add your Stripe keys to take real
          payments.
        </Alert>
      )}
      {notice && <Alert tone="success">{notice}</Alert>}
      {error && <Alert>{error}</Alert>}

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <PlanCard
            key={p.id}
            plan={p}
            current={currentPlan?.id}
            busy={busy === p.id}
            onSelect={p.id === "free" ? null : upgrade}
            cta={p.price > (currentPlan?.price || 0) ? "Upgrade" : "Switch plan"}
          />
        ))}
      </div>

      <div className="card-soft flex items-start gap-3 p-5">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-mint" />
        <p className="text-[11.5px] leading-relaxed text-white/35">
          Payments run through Stripe. Card details never touch this app. Cancel any time; the plan stays
          active until the end of the paid period.
        </p>
      </div>
    </div>
  );
}
