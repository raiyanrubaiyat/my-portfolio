// Subscription plans. Price IDs are read from env so the same code works in test and live mode.
export const PLANS = [
  {
    id: "free",
    name: "Starter",
    price: 0,
    period: "forever",
    tagline: "Try one workflow on your own documents.",
    runsPerMonth: 25,
    seats: 1,
    stripePriceEnv: null,
    features: [
      "25 agent runs each month",
      "Document Intelligence and Bookkeeping",
      "Draft journals and rule checks",
      "One workspace",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    price: 49,
    period: "month",
    tagline: "For a small finance team that runs every day.",
    runsPerMonth: 500,
    seats: 5,
    stripePriceEnv: "STRIPE_PRICE_GROWTH",
    popular: true,
    features: [
      "500 agent runs each month",
      "All 12 specialist agents",
      "End-to-end invoice workflow with approvals",
      "Audit trail and export",
      "5 team seats",
    ],
  },
  {
    id: "firm",
    name: "Firm",
    price: 149,
    period: "month",
    tagline: "For accounting firms with many clients.",
    runsPerMonth: Infinity,
    seats: 25,
    stripePriceEnv: "STRIPE_PRICE_FIRM",
    features: [
      "Unlimited agent runs",
      "All 12 agents plus workflow approvals",
      "Multiple client workspaces",
      "Priority support",
      "25 team seats",
    ],
  },
];

export function getPlan(id) {
  return PLANS.find((p) => p.id === id) || PLANS[0];
}

export const serializePlan = (p) => ({
  ...p,
  runsPerMonth: Number.isFinite(p.runsPerMonth) ? p.runsPerMonth : null,
  unlimited: !Number.isFinite(p.runsPerMonth),
});
