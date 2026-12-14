import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import express from "express";
import { fileURLToPath } from "node:url";
import { db, monthStartIso, nowIso } from "./db.js";
import { hashPassword, requireAuth, signToken, verifyPassword } from "./auth.js";
import { AGENTS, getAgent, runAgent, runWorkflow } from "./engine.js";
import { PLANS, getPlan, serializePlan } from "./plans.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(here, "..", "dist");
const app = express();
const PORT = Number(process.env.PORT || 4000);

const id = () => crypto.randomUUID();

/* ----------------------------- billing helpers ----------------------------- */

const stripeKey = process.env.STRIPE_SECRET_KEY;
let stripeClient = null;
async function getStripe() {
  if (!stripeKey) return null;
  if (!stripeClient) {
    const mod = await import("stripe");
    stripeClient = new mod.default(stripeKey);
  }
  return stripeClient;
}

function getSubscription(userId) {
  let sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ?").get(userId);
  if (!sub) {
    db.prepare(
      "INSERT INTO subscriptions (user_id, plan, status, updated_at) VALUES (?, 'free', 'active', ?)"
    ).run(userId, nowIso());
    sub = db.prepare("SELECT * FROM subscriptions WHERE user_id = ?").get(userId);
  }
  return sub;
}

function usedThisMonth(userId) {
  const row = db
    .prepare("SELECT COUNT(*) AS n FROM runs WHERE user_id = ? AND created_at >= ?")
    .get(userId, monthStartIso());
  return Number(row?.n || 0);
}

function accountPayload(userId) {
  const user = db.prepare("SELECT id, name, email, created_at FROM users WHERE id = ?").get(userId);
  if (!user) return null;
  const sub = getSubscription(userId);
  const plan = getPlan(sub.plan);
  return {
    user: { id: user.id, name: user.name, email: user.email, createdAt: user.created_at },
    subscription: {
      plan: sub.plan,
      status: sub.status,
      currentPeriodEnd: sub.current_period_end,
      cancelAtPeriodEnd: sub.status === "cancelling",
    },
    plan: serializePlan(plan),
    usage: {
      runs: usedThisMonth(userId),
      limit: Number.isFinite(plan.runsPerMonth) ? plan.runsPerMonth : null,
    },
  };
}

function quotaBlocked(userId) {
  const sub = getSubscription(userId);
  const plan = getPlan(sub.plan);
  if (!Number.isFinite(plan.runsPerMonth)) return null;
  const used = usedThisMonth(userId);
  if (used < plan.runsPerMonth) return null;
  return {
    error: `You used all ${plan.runsPerMonth} runs on the ${plan.name} plan this month. Upgrade to keep working.`,
    code: "quota_exceeded",
  };
}

/* -------------------------------- auth routes ------------------------------- */

app.post("/api/auth/signup", express.json(), (req, res) => {
  const name = String(req.body?.name || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");

  if (name.length < 2) return res.status(400).json({ error: "Please enter your name." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ error: "Please enter a valid email address." });
  if (password.length < 8)
    return res.status(400).json({ error: "Use at least 8 characters for the password." });

  const exists = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
  if (exists) return res.status(409).json({ error: "This email is already registered. Sign in instead." });

  const userId = id();
  db.prepare("INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)").run(
    userId,
    name,
    email,
    hashPassword(password),
    nowIso()
  );
  getSubscription(userId);

  res.status(201).json({ token: signToken({ sub: userId }), ...accountPayload(userId) });
});

app.post("/api/auth/login", express.json(), (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email);
  if (!user || !verifyPassword(password, user.password_hash))
    return res.status(401).json({ error: "Email or password is not correct." });

  res.json({ token: signToken({ sub: user.id }), ...accountPayload(user.id) });
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  const payload = accountPayload(req.userId);
  if (!payload) return res.status(404).json({ error: "Account not found." });
  res.json(payload);
});

/* -------------------------------- plan routes ------------------------------- */

app.get("/api/plans", (_req, res) => {
  res.json({
    plans: PLANS.map(serializePlan),
    billingReady: Boolean(stripeKey),
  });
});

/* -------------------------------- agent routes ------------------------------ */

app.get("/api/agents", (_req, res) => {
  res.json({ agents: AGENTS });
});

app.post("/api/agents/:slug/run", requireAuth, express.json(), (req, res) => {
  const agent = getAgent(req.params.slug);
  if (!agent) return res.status(404).json({ error: "Agent not found." });

  const input = String(req.body?.input || "").trim();
  if (input.length < 8)
    return res.status(400).json({ error: "Add some document text or figures to run this agent." });

  const blocked = quotaBlocked(req.userId);
  if (blocked) return res.status(402).json(blocked);

  const output = runAgent(agent.slug, input);
  const runId = id();
  db.prepare(
    `INSERT INTO runs (id, user_id, kind, agent_slug, agent_name, title, status, input, result, created_at)
     VALUES (?, ?, 'agent', ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    runId,
    req.userId,
    agent.slug,
    agent.name,
    `${agent.name} · ${new Date().toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`,
    output.status,
    input,
    JSON.stringify(output),
    nowIso()
  );

  res.status(201).json({ id: runId, createdAt: nowIso(), ...output });
});

/* ------------------------------- workflow routes ---------------------------- */

app.post("/api/workflow/runs", requireAuth, express.json(), (req, res) => {
  const input = String(req.body?.input || "").trim();
  if (input.length < 8)
    return res.status(400).json({ error: "Add invoice text to start the workflow." });

  const blocked = quotaBlocked(req.userId);
  if (blocked) return res.status(402).json(blocked);

  const output = runWorkflow(input);
  const runId = id();
  db.prepare(
    `INSERT INTO runs (id, user_id, kind, agent_slug, agent_name, title, status, input, result, created_at)
     VALUES (?, ?, 'workflow', 'workflow', 'Invoice workflow', ?, ?, ?, ?, ?)`
  ).run(runId, req.userId, output.title, output.status, input, JSON.stringify(output), nowIso());

  res.status(201).json({ id: runId, createdAt: nowIso(), ...output });
});

app.get("/api/runs", requireAuth, (req, res) => {
  const rows = db
    .prepare(
      "SELECT id, kind, agent_slug, agent_name, title, status, created_at, approved_at FROM runs WHERE user_id = ? ORDER BY created_at DESC LIMIT 25"
    )
    .all(req.userId);
  res.json({
    runs: rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      agentSlug: r.agent_slug,
      agentName: r.agent_name,
      title: r.title,
      status: r.status,
      createdAt: r.created_at,
      approvedAt: r.approved_at,
    })),
  });
});

app.get("/api/runs/:id", requireAuth, (req, res) => {
  const row = db.prepare("SELECT * FROM runs WHERE id = ? AND user_id = ?").get(req.params.id, req.userId);
  if (!row) return res.status(404).json({ error: "Run not found." });
  res.json({
    id: row.id,
    kind: row.kind,
    agentSlug: row.agent_slug,
    agentName: row.agent_name,
    title: row.title,
    status: row.status,
    createdAt: row.created_at,
    approvedAt: row.approved_at,
    ...JSON.parse(row.result),
  });
});

app.post("/api/runs/:id/approve", requireAuth, (req, res) => {
  const row = db.prepare("SELECT * FROM runs WHERE id = ? AND user_id = ?").get(req.params.id, req.userId);
  if (!row) return res.status(404).json({ error: "Run not found." });
  if (row.status === "posted") return res.json({ alreadyPosted: true, id: row.id });

  const result = JSON.parse(row.result);
  if (!result.journal?.balanced)
    return res.status(409).json({ error: "This journal is not balanced. It cannot be posted.", code: "unbalanced" });

  const entryId = id();
  const stamped = nowIso();
  db.prepare(
    `INSERT INTO posted_entries (id, run_id, user_id, reference, amount, lines, posted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entryId,
    row.id,
    req.userId,
    result.fields?.find((f) => /document|invoice/i.test(f.label))?.value || row.title,
    result.journal.credit,
    JSON.stringify(result.journal.lines),
    stamped
  );

  const steps = (result.steps || []).map((s) =>
    s.key === "review" || s.key === "post" || s.status === "awaiting"
      ? { ...s, status: "done", detail: s.key === "post" ? `Posted as ${entryId.slice(0, 8).toUpperCase()} at ${stamped}` : s.detail }
      : s
  );

  db.prepare("UPDATE runs SET status = 'posted', approved_at = ?, result = ? WHERE id = ?").run(
    stamped,
    JSON.stringify({ ...result, steps, status: "posted" }),
    row.id
  );

  res.json({ id: row.id, status: "posted", postedAt: stamped, entryId, steps });
});

/* -------------------------------- billing routes ---------------------------- */

app.post("/api/billing/checkout", requireAuth, express.json(), async (req, res) => {
  const planId = String(req.body?.plan || "");
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan || plan.id === "free") return res.status(400).json({ error: "Choose a paid plan to upgrade." });

  const stripe = await getStripe();
  if (!stripe) {
    // No Stripe key: activate the plan directly so the flow works in a demo.
    db.prepare("UPDATE subscriptions SET plan = ?, status = 'active', updated_at = ?, current_period_end = ? WHERE user_id = ?").run(
      plan.id,
      nowIso(),
      new Date(Date.now() + 30 * 86400000).toISOString(),
      req.userId
    );
    return res.json({ mode: "demo", plan: plan.id, message: `Demo mode: ${plan.name} is now active. Add Stripe keys for real payments.` });
  }

  const priceId = process.env[plan.stripePriceEnv];
  if (!priceId)
    return res.status(500).json({ error: `Set ${plan.stripePriceEnv} in your environment first.`, code: "missing_price" });

  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.userId);
  const sub = getSubscription(req.userId);
  const origin = req.body?.origin || `${req.protocol}://${req.get("host")}`;

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: priceId, quantity: 1 }],
    customer: sub.stripe_customer_id || undefined,
    customer_email: sub.stripe_customer_id ? undefined : user.email,
    client_reference_id: req.userId,
    success_url: `${origin}/app/billing?checkout=success`,
    cancel_url: `${origin}/app/billing?checkout=cancelled`,
    metadata: { userId: req.userId, plan: plan.id },
  });

  res.json({ mode: "stripe", url: session.url });
});

app.post("/api/billing/cancel", requireAuth, express.json(), async (req, res) => {
  const sub = getSubscription(req.userId);
  if (sub.plan === "free") return res.status(400).json({ error: "You are on the free plan." });

  const stripe = await getStripe();
  if (stripe && sub.stripe_subscription_id) {
    await stripe.subscriptions.update(sub.stripe_subscription_id, { cancel_at_period_end: true });
  }

  db.prepare("UPDATE subscriptions SET status = 'cancelling', updated_at = ? WHERE user_id = ?").run(nowIso(), req.userId);
  res.json({ ok: true, message: "Your plan will stop at the end of the current billing period." });
});

app.post("/api/billing/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  const stripe = await getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return res.json({ received: true, skipped: "stripe not configured" });

  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], secret);
  } catch (err) {
    return res.status(400).send(`Webhook error: ${err.message}`);
  }

  const applyPlan = (userId, planId, stripeSubId, stripeCustomerId) => {
    db.prepare(
      "UPDATE subscriptions SET plan = ?, status = 'active', current_period_end = ?, stripe_subscription_id = ?, stripe_customer_id = ?, updated_at = ? WHERE user_id = ?"
    ).run(
      planId,
      new Date(Date.now() + 30 * 86400000).toISOString(),
      stripeSubId || null,
      stripeCustomerId || null,
      nowIso(),
      userId
    );
  };

  if (event.type === "checkout.session.completed") {
    const s = event.data.object;
    applyPlan(s.client_reference_id, s.metadata?.plan || "growth", s.subscription, s.customer);
  }
  if (event.type === "customer.subscription.deleted") {
    const s = event.data.object;
    const row = db.prepare("SELECT user_id FROM subscriptions WHERE stripe_subscription_id = ?").get(s.id);
    if (row) db.prepare("UPDATE subscriptions SET plan = 'free', status = 'canceled', updated_at = ? WHERE user_id = ?").run(nowIso(), row.user_id);
  }

  res.json({ received: true });
});

/* ---------------------------------- static ---------------------------------- */

app.get("/api/health", (_req, res) => res.json({ ok: true, service: "accfin-ai", billing: Boolean(stripeKey) }));

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
    res.sendFile(path.join(distDir, "index.html"));
  });
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong on the server." });
});

app.listen(PORT, () => {
  console.log(`ACCFIN AI API on http://localhost:${PORT}`);
  console.log(stripeKey ? "Stripe: live keys found" : "Stripe: not configured (demo billing mode)");
});
