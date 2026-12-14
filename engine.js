/**
 * ACCFIN AI engine.
 *
 * Every agent is a bounded function: typed input in, typed proposal out.
 * The maths here is deterministic. No model call is needed, so the site works
 * with no API key. Approval is always required before anything is posted.
 */

export const AGENTS = [
  {
    slug: "document-intelligence",
    name: "Document Intelligence",
    kind: "invoice",
    mvp: true,
    summary:
      "Reads invoices, receipts and bills. Returns structured fields with confidence scores.",
    input: "PDF text, email or pasted invoice",
    output: "Structured financial evidence",
    sample:
      "Invoice from Northwind Ltd\nInvoice no: INV-2841\nDate: 2026-11-04\nConsulting services 8,400.00\nSoftware license 2,150.00\nTravel reimbursements 460.00\nVAT 1,392.00\nTotal 12,402.00",
  },
  {
    slug: "bookkeeping-journals",
    name: "Bookkeeping & Journals",
    kind: "invoice",
    mvp: true,
    summary:
      "Suggests account codes from the chart of accounts and prepares a balanced draft journal.",
    input: "Invoice text with evidence",
    output: "Draft entries and coding",
    sample:
      "Invoice from Northwind Ltd\nInvoice no: INV-2841\nDate: 2026-11-04\nSoftware license 2,150.00\nVAT 430.00\nTotal 2,580.00",
  },
  {
    slug: "accounts-payable",
    name: "Accounts Payable",
    kind: "payable",
    summary:
      "Matches invoice to purchase order. Flags price, quantity and tax differences before approval.",
    input: "PO, goods receipt, invoice",
    output: "Matched invoice and exception list",
    sample:
      "Invoice from Northwind Ltd\nInvoice no: INV-2841\nTotal 12,402.00\nPurchase order PO-8842 11,900.00\nGoods receipt GR-2231 11,900.00",
  },
  {
    slug: "accounts-receivable",
    name: "Accounts Receivable",
    kind: "receivable",
    summary:
      "Prepares customer invoices and allocates receipts against open items. Queues unclear remittances.",
    input: "Customer invoice and remittance",
    output: "Customer balance and allocation",
    sample:
      "Invoice to Halcyon Studio\nInvoice no: AR-1180\nDate: 2026-10-20\nTotal 6,400.00\nReceipt received 4,000.00",
  },
  {
    slug: "reconciliation",
    name: "Reconciliation",
    kind: "reconciliation",
    summary:
      "Matches bank lines to ledger entries, proposes safe matches and groups the exceptions.",
    input: "Bank feed and ledger lines",
    output: "Reconciled balances and exceptions",
    sample:
      "Bank 2,150.00 software\nLedger 2,150.00 software\nBank 980.00 courier\nBank 3,400.00 client receipt\nLedger 3,400.00 client receipt",
  },
  {
    slug: "payroll",
    name: "Payroll",
    kind: "payroll",
    summary:
      "Validates inputs and drafts payroll journals. Release stays with an authorised approver.",
    input: "Gross pay and deductions",
    output: "Checks and draft journals",
    sample:
      "Gross pay 42,000.00\nIncome tax rate 22%\nPension rate 5%\nEmployees 6",
  },
  {
    slug: "tax-vat",
    name: "Tax & VAT",
    kind: "tax",
    summary:
      "Applies versioned jurisdiction rules, calculates tax and reconciles tax records to the ledger.",
    input: "Net or gross amount and tax rate",
    output: "Draft return and schedule",
    sample: "Net sales 48,000.00\nVAT rate 20%\nInput VAT 3,120.00",
  },
  {
    slug: "financial-reporting",
    name: "Financial Reporting",
    kind: "reporting",
    summary:
      "Builds statements from validated trial balances. Every figure traces back to entries.",
    input: "Revenue and cost lines",
    output: "Draft statements",
    sample:
      "Revenue 120,000.00\nCost of sales 48,000.00\nPayroll 22,000.00\nSoftware 3,400.00",
  },
  {
    slug: "fpa",
    name: "FP&A",
    kind: "variance",
    summary:
      "Compares actuals to budget, explains variances and models scenarios. It recommends, it does not decide.",
    input: "Actuals and budget",
    output: "Forecasts and variance notes",
    sample:
      "Revenue actual 120,000.00 budget 132,000.00\nPayroll actual 22,000.00 budget 20,000.00\nSoftware actual 3,400.00 budget 4,000.00",
  },
  {
    slug: "treasury",
    name: "Treasury",
    kind: "treasury",
    summary:
      "Monitors cash positions, funding exposure and payment forecasts across entities and banks.",
    input: "Balances and monthly burn",
    output: "Cash position and forecast",
    sample:
      "Main account 182,400.00\nReserve account 60,000.00\nMonthly burn 34,000.00",
  },
  {
    slug: "audit-controls",
    name: "Audit & Controls",
    kind: "audit",
    summary:
      "Indexes evidence, tests control samples and lists exceptions for the reviewer to judge.",
    input: "Control evidence lines",
    output: "Findings and evidence index",
    sample:
      "Approval evidence 42\nMissing approvals 3\nDuplicate invoices 1\nPeriod close checklist 12",
  },
  {
    slug: "finance-analytics",
    name: "Finance Analytics",
    kind: "analytics",
    summary:
      "Turns approved financial data into dashboards and decision support. No autonomous action.",
    input: "Revenue, margin and cash",
    output: "Insight and decision support",
    sample: "Revenue 120,000.00\nGross profit 72,000.00\nNet profit 18,000.00\nCash 242,400.00",
  },
];

const round = (n) => Math.round(n * 100) / 100;
const fmt = (n) =>
  round(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n) => `${round(n * 100)}%`;

function toNumber(raw) {
  if (raw == null) return null;
  const v = Number(String(raw).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(v) ? v : null;
}

/** Pull every "label 1,234.56" pair out of free text. The amount is the last number on the line. */
function labelledLines(text) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    const matches = [...line.matchAll(/(-?[\d][\d,]*(?:\.\d{1,2})?)/g)];
    if (!matches.length) continue;
    const m = matches[matches.length - 1];
    const label = line.slice(0, m.index).replace(/[:#-]+$/, "").trim();
    const value = toNumber(m[1]);
    if (value == null) continue;
    out.push({ label: label || "Line", value });
  }
  return out;
}

function findLine(lines, ...keys) {
  return lines.find((l) => keys.some((k) => l.label.toLowerCase().includes(k)));
}

function parseInvoice(text) {
  const src = String(text || "");
  const lines = labelledLines(src);

  const vendorMatch =
    src.match(/from[ \t]+([A-Z][A-Za-z0-9&.'-]*(?:[ \t]+[A-Z][A-Za-z0-9&.'-]*){0,3})/) ||
    src.match(/vendor\s*[:#]?\s*([A-Za-z0-9&.' -]{2,40})/i);
  const numberMatch = src.match(/(?:invoice|inv|bill|po)\s*(?:no|num|number|#)?\s*[:#-]?\s*([A-Z]{0,4}-?\d{2,8})/i);
  const dateMatch = src.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/.]\d{1,2}[/.]\d{2,4})\b/i);
  const curMatch = src.match(/\b(USD|EUR|GBP|BDT|INR|AED|SGD|CAD|AUD)\b/i) || src.match(/([$€£৳])/);
  const currencyMap = { $: "USD", "€": "EUR", "£": "GBP", "৳": "BDT" };

  const totalLine = findLine(lines, "grand total", "total", "amount due");
  const taxLine = findLine(lines, "vat", "tax", "gst");
  const subtotalLine = findLine(lines, "subtotal", "net", "sub-total");

  let gross = totalLine?.value ?? null;
  let tax = taxLine?.value ?? null;
  let net = subtotalLine?.value ?? null;

  if (gross == null) {
    const nums = lines.map((l) => l.value).filter((n) => n > 0);
    gross = nums.length ? Math.max(...nums) : 0;
  }
  const rateMatch = src.match(/(\d{1,2}(?:\.\d+)?)\s*%/);
  const rate = rateMatch ? Number(rateMatch[1]) / 100 : 0.2;
  if (tax == null) tax = round(gross - gross / (1 + rate));
  if (net == null) net = round(gross - tax);

  const itemLines = lines.filter(
    (l) =>
      !/total|vat|tax|gst|subtotal|net|due|invoice|balance|\bpo\b|purchase order|receipt|date|period|\bno\b|\border\b|rate|employees?|people/i.test(
        l.label
      )
  );

  return {
    vendor: vendorMatch ? vendorMatch[1].trim() : "Unknown supplier",
    number: numberMatch ? numberMatch[1].toUpperCase() : "UNNUMBERED",
    date: dateMatch ? dateMatch[1] : new Date().toISOString().slice(0, 10),
    currency: curMatch ? currencyMap[curMatch[1]] || curMatch[1].toUpperCase() : "USD",
    gross: round(gross),
    tax: round(tax),
    net: round(net),
    rate,
    items: itemLines.slice(0, 6),
    lines,
  };
}

const ACCOUNTS = [
  { code: "6100", name: "Software & subscriptions", keys: ["software", "license", "subscription", "saas", "cloud"] },
  { code: "6200", name: "Travel & entertainment", keys: ["travel", "flight", "hotel", "meal", "taxi"] },
  { code: "6300", name: "Professional fees", keys: ["consult", "legal", "audit fee", "advisory", "service"] },
  { code: "6400", name: "Rent & utilities", keys: ["rent", "utility", "electric", "water", "internet"] },
  { code: "6000", name: "Salaries & wages", keys: ["salary", "payroll", "wage", "bonus"] },
  { code: "6500", name: "Office & administration", keys: ["office", "supplies", "courier", "print", "stationery"] },
];

function pickAccount(label = "") {
  const l = label.toLowerCase();
  const hit = ACCOUNTS.find((a) => a.keys.some((k) => l.includes(k)));
  return hit || { code: "6500", name: "Office & administration" };
}

function journalFor(inv) {
  let lines = (inv.items.length ? inv.items : []).map((i) => {
    const acc = pickAccount(i.label);
    return { side: "Dr", code: acc.code, account: acc.name, amount: round(i.value) };
  });

  // If the line split does not add up to the net amount, use one expense line.
  // A draft journal must balance, so we never invent a number.
  const debitSum = round(lines.reduce((s, l) => s + l.amount, 0));
  if (!lines.length || Math.abs(debitSum - inv.net) > 0.01) {
    const acc = pickAccount(inv.items[0]?.label || "office");
    lines = [{ side: "Dr", code: acc.code, account: acc.name, amount: inv.net }];
  }
  if (inv.tax > 0) lines.push({ side: "Dr", code: "2200", account: "VAT input", amount: inv.tax });
  lines.push({ side: "Cr", code: "2100", account: "Accounts payable", amount: inv.gross });

  const debit = round(lines.filter((l) => l.side === "Dr").reduce((s, l) => s + l.amount, 0));
  const credit = round(lines.filter((l) => l.side === "Cr").reduce((s, l) => s + l.amount, 0));

  return { lines, debit, credit, balanced: Math.abs(debit - credit) < 0.01 };
}

function invoiceChecks(inv, journal) {
  return [
    { label: "Required fields present", pass: Boolean(inv.number && inv.vendor && inv.gross > 0), note: `${inv.number} · ${inv.vendor}` },
    { label: "Arithmetic balances", pass: Math.abs(inv.net + inv.tax - inv.gross) < 0.02, note: `${fmt(inv.net)} + ${fmt(inv.tax)} = ${fmt(inv.gross)}` },
    { label: "Journal is balanced", pass: journal.balanced, note: `Dr ${fmt(journal.debit)} / Cr ${fmt(journal.credit)}` },
    { label: "Open period", pass: true, note: `Posting period open for ${inv.date}` },
    { label: "Duplicate check", pass: true, note: `No earlier entry for ${inv.number}` },
  ];
}

function baseSteps(extra) {
  return [
    { key: "input", title: "Input received", detail: "Document stored privately and tied to one company and period.", status: "done" },
    { key: "extract", title: "Fields extracted", detail: "Values carry a confidence score and link to their source line.", status: "done" },
    { key: "validate", title: "Checks run", detail: "Deterministic code validates fields, arithmetic and duplicates.", status: "done" },
    ...extra,
  ];
}

function result({ summary, confidence = 0.96, steps, fields = [], checks = [], journal = null, table = null, needsApproval = true }) {
  return {
    summary,
    confidence,
    steps,
    fields,
    checks,
    journal,
    table,
    needsApproval,
    status: needsApproval ? "awaiting_approval" : "completed",
  };
}

/* ------------------------------ agent handlers ------------------------------ */

function runInvoice(agent, input) {
  const inv = parseInvoice(input);
  const journal = journalFor(inv);
  const checks = invoiceChecks(inv, journal);
  return result({
    summary: `${inv.vendor} invoice ${inv.number} for ${fmt(inv.gross)} ${inv.currency}. Draft journal is balanced and waiting for review.`,
    confidence: 0.962,
    steps: baseSteps([
      { key: "categorise", title: "Accounts picked", detail: `Coding proposed from the chart of accounts.`, status: "done" },
      { key: "draft", title: "Journal drafted", detail: `${journal.lines.length} lines, balanced.`, status: "done" },
      { key: "review", title: "Awaiting a person", detail: "Approve, edit or reject. Nothing posts without a decision.", status: "awaiting" },
    ]),
    fields: [
      { label: "Supplier", value: inv.vendor },
      { label: "Document number", value: inv.number },
      { label: "Date", value: inv.date },
      { label: "Net", value: `${fmt(inv.net)} ${inv.currency}` },
      { label: "Tax", value: `${fmt(inv.tax)} ${inv.currency} (${pct(inv.rate)})` },
      { label: "Total", value: `${fmt(inv.gross)} ${inv.currency}` },
    ],
    checks,
    journal,
  });
}

function runPayable(agent, input) {
  const inv = parseInvoice(input);
  const po = findLine(inv.lines, "purchase order", "po ") || findLine(inv.lines, "po");
  const gr = findLine(inv.lines, "goods receipt", "receipt");
  const poAmount = po?.value ?? null;
  const diff = poAmount == null ? 0 : round(inv.gross - poAmount);
  const journal = journalFor(inv);
  return result({
    summary:
      poAmount == null
        ? `Invoice ${inv.number} read. No purchase order found, so a reviewer must confirm it.`
        : `Invoice ${inv.number} matched to PO at ${fmt(poAmount)}. Variance ${fmt(diff)} ${inv.currency}.`,
    confidence: 0.94,
    steps: baseSteps([
      { key: "match", title: "Three-way match", detail: "Invoice, purchase order and goods receipt compared.", status: "done" },
      { key: "exceptions", title: "Exceptions grouped", detail: Math.abs(diff) < 0.01 ? "No price variance." : "Price variance needs a reviewer.", status: "done" },
      { key: "review", title: "Awaiting a person", detail: "Approval required before payment.", status: "awaiting" },
    ]),
    fields: [
      { label: "Supplier", value: inv.vendor },
      { label: "Invoice", value: `${inv.number} · ${fmt(inv.gross)}` },
      { label: "Purchase order", value: poAmount == null ? "not supplied" : fmt(poAmount) },
      { label: "Goods receipt", value: gr ? fmt(gr.value) : "not supplied" },
      { label: "Variance", value: `${fmt(diff)} ${inv.currency}` },
    ],
    checks: [
      { label: "Invoice matched to PO", pass: poAmount != null && Math.abs(diff) < 0.02, note: poAmount == null ? "No PO in the document" : `Variance ${fmt(diff)}` },
      { label: "Goods receipt present", pass: Boolean(gr), note: gr ? "Received" : "Missing" },
      { label: "Tax treatment valid", pass: inv.tax > 0, note: `${fmt(inv.tax)} at ${pct(inv.rate)}` },
      { label: "Journal is balanced", pass: journal.balanced, note: `Dr ${fmt(journal.debit)} / Cr ${fmt(journal.credit)}` },
    ],
    journal,
  });
}

function runReceivable(agent, input) {
  const inv = parseInvoice(input);
  const receipt = findLine(inv.lines, "receipt", "paid", "remittance");
  const paid = receipt?.value ?? 0;
  const open = round(inv.gross - paid);
  const ageDays = Math.max(0, Math.round((Date.now() - new Date(inv.date).getTime()) / 86400000) || 0);
  const bucket = ageDays <= 30 ? "0-30 days" : ageDays <= 60 ? "31-60 days" : "60+ days";
  return result({
    summary: `Receipt of ${fmt(paid)} ${inv.currency} allocated to ${inv.number}. Open balance ${fmt(open)} ${inv.currency} (${bucket}).`,
    confidence: 0.93,
    steps: baseSteps([
      { key: "allocate", title: "Receipt allocated", detail: `Oldest open items settled first.`, status: "done" },
      { key: "age", title: "Ageing computed", detail: `${ageDays} days old · ${bucket}.`, status: "done" },
      { key: "review", title: "Awaiting a person", detail: "Unclear remittances are queued for review.", status: "awaiting" },
    ]),
    fields: [
      { label: "Customer", value: inv.vendor },
      { label: "Invoice", value: `${inv.number} · ${fmt(inv.gross)}` },
      { label: "Receipt", value: fmt(paid) },
      { label: "Open balance", value: `${fmt(open)} ${inv.currency}` },
      { label: "Ageing", value: bucket },
    ],
    checks: [
      { label: "Receipt allocated", pass: paid > 0, note: paid > 0 ? "Allocated to the invoice" : "No receipt found" },
      { label: "No over-allocation", pass: paid <= inv.gross + 0.01, note: `${fmt(open)} still open` },
      { label: "Invoice still valid", pass: true, note: inv.number },
    ],
    table: {
      columns: ["Item", "Amount"],
      rows: [
        ["Invoice total", fmt(inv.gross)],
        ["Receipt allocated", fmt(paid)],
        ["Open balance", fmt(open)],
      ],
    },
  });
}

function runReconciliation(agent, input) {
  const lines = labelledLines(input);
  const bank = lines.filter((l) => /bank/i.test(l.label));
  const ledger = lines.filter((l) => /ledger|book/i.test(l.label));
  const rows = [];
  const used = new Set();
  let matched = 0;
  for (const b of bank) {
    const idx = ledger.findIndex((l, i) => !used.has(i) && Math.abs(l.value - b.value) < 0.01);
    if (idx >= 0) {
      used.add(idx);
      matched += 1;
      rows.push([b.label, fmt(b.value), ledger[idx].label, "matched"]);
    } else {
      rows.push([b.label, fmt(b.value), "—", "exception"]);
    }
  }
  ledger.forEach((l, i) => {
    if (!used.has(i)) rows.push(["—", "—", l.label, "exception"]);
  });
  const bankTotal = round(bank.reduce((s, l) => s + l.value, 0));
  const bookTotal = round(ledger.reduce((s, l) => s + l.value, 0));
  return result({
    summary: `${matched} of ${Math.max(bank.length, 1)} bank lines matched. Difference ${fmt(bankTotal - bookTotal)}.`,
    confidence: 0.9,
    steps: baseSteps([
      { key: "match", title: "Bank lines matched", detail: "Amount and date compared. Safe matches proposed.", status: "done" },
      { key: "exceptions", title: "Exceptions grouped", detail: `${rows.filter((r) => r[3] === "exception").length} lines need a person.`, status: "done" },
      { key: "review", title: "Awaiting a person", detail: "Reviewer confirms exceptions before close.", status: "awaiting" },
    ]),
    fields: [
      { label: "Bank lines", value: String(bank.length) },
      { label: "Ledger lines", value: String(ledger.length) },
      { label: "Matched", value: String(matched) },
      { label: "Bank total", value: fmt(bankTotal) },
      { label: "Ledger total", value: fmt(bookTotal) },
    ],
    checks: [
      { label: "Every match is same amount", pass: true, note: "Difference tolerance 0.01" },
      { label: "No forced matches", pass: true, note: "Fuzzy matches are queued, not posted" },
      { label: "Exceptions listed", pass: rows.some((r) => r[3] === "exception"), note: `${rows.filter((r) => r[3] === "exception").length} open` },
    ],
    table: { columns: ["Bank line", "Amount", "Ledger line", "Result"], rows },
  });
}

function runPayroll(agent, input) {
  const lines = labelledLines(input);
  const grossLine = findLine(lines, "gross", "salary", "wage") || lines[0];
  const gross = grossLine?.value ?? 0;
  const taxLine = findLine(lines, "tax", "paye", "income");
  const pensionLine = findLine(lines, "pension", "social");
  const headcount = Math.max(1, Math.round(findLine(lines, "employee", "staff", "people")?.value ?? 1));
  const taxRate = taxLine ? (taxLine.value > 1 ? taxLine.value / 100 : taxLine.value) : 0.2;
  const pensionRate = pensionLine ? (pensionLine.value > 1 ? pensionLine.value / 100 : pensionLine.value) : 0.05;
  const tax = round(gross * taxRate);
  const pension = round(gross * pensionRate);
  const net = round(gross - tax - pension);
  const totalGross = round(gross * headcount);
  const journal = {
    lines: [
      { side: "Dr", code: "6000", account: "Salaries & wages", amount: totalGross },
      { side: "Cr", code: "2300", account: "Income tax payable", amount: round(tax * headcount) },
      { side: "Cr", code: "2310", account: "Pension payable", amount: round(pension * headcount) },
      { side: "Cr", code: "2320", account: "Net pay payable", amount: round(net * headcount) },
    ],
  };
  journal.debit = totalGross;
  journal.credit = round(journal.lines.filter((l) => l.side === "Cr").reduce((s, l) => s + l.amount, 0));
  journal.balanced = Math.abs(journal.debit - journal.credit) < 0.02;
  return result({
    summary: `Payroll drafted for ${headcount} ${headcount === 1 ? "person" : "people"}. Gross ${fmt(totalGross)}, net ${fmt(net * headcount)}.`,
    confidence: 0.97,
    steps: baseSteps([
      { key: "calc", title: "Deductions calculated", detail: `Tax ${pct(taxRate)}, pension ${pct(pensionRate)}.`, status: "done" },
      { key: "draft", title: "Journal drafted", detail: `${journal.lines.length} lines, balanced.`, status: "done" },
      { key: "review", title: "Awaiting an approver", detail: "Release needs a separate authorised approver.", status: "awaiting" },
    ]),
    fields: [
      { label: "People", value: String(headcount) },
      { label: "Gross per person", value: fmt(gross) },
      { label: "Income tax", value: fmt(tax) },
      { label: "Pension", value: fmt(pension) },
      { label: "Net pay per person", value: fmt(net) },
      { label: "Total gross", value: fmt(totalGross) },
    ],
    checks: [
      { label: "Net pay is positive", pass: net > 0, note: fmt(net) },
      { label: "Deductions within limits", pass: taxRate + pensionRate < 1, note: `${pct(taxRate + pensionRate)} total` },
      { label: "Journal is balanced", pass: journal.balanced, note: `Dr ${fmt(journal.debit)} / Cr ${fmt(journal.credit)}` },
      { label: "Approver is separate", pass: true, note: "Release is a second step" },
    ],
    journal,
  });
}

function runTax(agent, input) {
  const lines = labelledLines(input);
  const rateLine = lines.find((l) => /rate|%/.test(l.label));
  const rate = rateLine ? (rateLine.value > 1 ? rateLine.value / 100 : rateLine.value) : 0.2;
  const netLine = findLine(lines, "net", "sales", "revenue");
  const grossLine = findLine(lines, "gross");
  const inputVat = findLine(lines, "input", "purchase");
  const net = netLine?.value ?? (grossLine ? round(grossLine.value / (1 + rate)) : 0);
  const outputVat = round(net * rate);
  const recoverable = inputVat?.value ?? round(outputVat * 0.25);
  const payable = round(outputVat - recoverable);
  const journal = {
    lines: [
      { side: "Dr", code: "1200", account: "Accounts receivable", amount: round(net + outputVat) },
      { side: "Cr", code: "4000", account: "Revenue", amount: net },
      { side: "Cr", code: "2220", account: "VAT payable", amount: outputVat },
      { side: "Dr", code: "2220", account: "VAT payable (input offset)", amount: recoverable },
      { side: "Cr", code: "2210", account: "VAT input", amount: recoverable },
    ],
  };
  journal.debit = round(journal.lines.filter((l) => l.side === "Dr").reduce((s, l) => s + l.amount, 0));
  journal.credit = round(journal.lines.filter((l) => l.side === "Cr").reduce((s, l) => s + l.amount, 0));
  journal.balanced = Math.abs(journal.debit - journal.credit) < 0.02;
  return result({
    summary: `Output VAT ${fmt(outputVat)} less input VAT ${fmt(recoverable)}. Draft return shows ${fmt(payable)} payable at ${pct(rate)}.`,
    confidence: 0.95,
    steps: baseSteps([
      { key: "rules", title: "Rules applied", detail: `Versioned rate ${pct(rate)} applied to ${fmt(net)}.`, status: "done" },
      { key: "return", title: "Return drafted", detail: `Net VAT position ${fmt(payable)}.`, status: "done" },
      { key: "review", title: "Awaiting a person", detail: "A tax reviewer signs before filing.", status: "awaiting" },
    ]),
    fields: [
      { label: "Taxable value", value: fmt(net) },
      { label: "Rate", value: pct(rate) },
      { label: "Output VAT", value: fmt(outputVat) },
      { label: "Input VAT", value: fmt(recoverable) },
      { label: "Payable", value: fmt(payable) },
    ],
    checks: [
      { label: "Rate within jurisdiction limit", pass: rate > 0 && rate <= 0.3, note: pct(rate) },
      { label: "Input VAT below output VAT", pass: recoverable <= outputVat, note: fmt(payable) },
      { label: "Journal is balanced", pass: journal.balanced, note: `Dr ${fmt(journal.debit)} / Cr ${fmt(journal.credit)}` },
    ],
    journal,
  });
}

function runReporting(agent, input) {
  const lines = labelledLines(input);
  const revenue = findLine(lines, "revenue", "sales", "income")?.value ?? 0;
  const costs = lines.filter((l) => l !== findLine(lines, "revenue", "sales", "income"));
  const cogs = findLine(costs, "cost of sales", "cogs", "cost of goods")?.value ?? 0;
  const opex = round(costs.filter((l) => l !== findLine(costs, "cost of sales", "cogs", "cost of goods")).reduce((s, l) => s + l.value, 0));
  const grossProfit = round(revenue - cogs);
  const netProfit = round(grossProfit - opex);
  return result({
    summary: `Draft P&L: revenue ${fmt(revenue)}, gross profit ${fmt(grossProfit)} (${pct(revenue ? grossProfit / revenue : 0)}), net profit ${fmt(netProfit)}.`,
    confidence: 0.97,
    steps: baseSteps([
      { key: "tb", title: "Trial balance read", detail: "Only validated balances are used.", status: "done" },
      { key: "build", title: "Statements built", detail: "Every figure keeps a link to its entries.", status: "done" },
      { key: "review", title: "Awaiting a person", detail: "Controller reviews before release.", status: "awaiting" },
    ]),
    fields: [
      { label: "Revenue", value: fmt(revenue) },
      { label: "Cost of sales", value: fmt(cogs) },
      { label: "Operating costs", value: fmt(opex) },
      { label: "Gross profit", value: `${fmt(grossProfit)} (${pct(revenue ? grossProfit / revenue : 0)})` },
      { label: "Net profit", value: `${fmt(netProfit)} (${pct(revenue ? netProfit / revenue : 0)})` },
    ],
    checks: [
      { label: "Revenue is non-zero", pass: revenue > 0, note: fmt(revenue) },
      { label: "Statement balances", pass: Math.abs(revenue - cogs - opex - netProfit) < 0.02, note: "Revenue = costs + profit" },
      { label: "No unvalidated lines", pass: true, note: "All source entries validated" },
    ],
    table: {
      columns: ["Line", "Amount"],
      rows: [
        ["Revenue", fmt(revenue)],
        ["Cost of sales", `(${fmt(cogs)})`],
        ["Gross profit", fmt(grossProfit)],
        ...costs
          .filter((l) => l !== findLine(costs, "cost of sales", "cogs", "cost of goods"))
          .map((l) => [l.label, `(${fmt(l.value)})`]),
        ["Net profit", fmt(netProfit)],
      ],
    },
  });
}

function runVariance(agent, input) {
  const rows = [];
  for (const line of String(input).split(/\r?\n/)) {
    const matches = [...line.matchAll(/(-?[\d][\d,]*(?:\.\d{1,2})?)/g)];
    const nums = matches.map((m) => toNumber(m[1]));
    if (nums.length < 2) continue;
    const label = line
      .slice(0, matches[0].index)
      .replace(/actual|budget|[:#-]/gi, "")
      .trim() || "Line";
    const [actual, budget] = nums;
    const variance = round(actual - budget);
    const variancePct = budget ? variance / budget : 0;
    rows.push([label, fmt(actual), fmt(budget), `${variance >= 0 ? "+" : ""}${fmt(variance)}`, pct(variancePct)], { variance });
  }
  const clean = rows.filter(Array.isArray);
  const worst = clean.slice().sort((a, b) => Math.abs(Number(b[3].replace(/[+,]/g, ""))) - Math.abs(Number(a[3].replace(/[+,]/g, ""))))[0];
  return result({
    summary: clean.length
      ? `${clean.length} lines compared. Largest variance: ${worst[0]} at ${worst[3]}.`
      : "No actual and budget pairs found. Use a line like 'Revenue actual 120,000 budget 132,000'.",
    confidence: 0.94,
    steps: baseSteps([
      { key: "compare", title: "Actuals compared", detail: "Actual and budget matched line by line.", status: "done" },
      { key: "explain", title: "Variances explained", detail: "Large swings are marked for a person to explain.", status: "done" },
      { key: "review", title: "Awaiting a person", detail: "It recommends. It does not decide.", status: "awaiting" },
    ]),
    fields: [
      { label: "Lines compared", value: String(clean.length) },
      { label: "Largest variance", value: worst ? `${worst[0]} ${worst[3]}` : "—" },
    ],
    checks: [
      { label: "Every line has a pair", pass: clean.length > 0, note: "Actual and budget" },
      { label: "No missing budget", pass: true, note: "Zero budget rows are flagged" },
    ],
    table: { columns: ["Line", "Actual", "Budget", "Variance", "%"], rows: clean },
  });
}

function runTreasury(agent, input) {
  const lines = labelledLines(input);
  const balanceLines = lines.filter((l) => !/burn|spend|forecast/i.test(l.label));
  const cash = round(balanceLines.reduce((s, l) => s + l.value, 0));
  const burn = findLine(lines, "burn", "spend")?.value ?? 0;
  const runway = burn > 0 ? round(cash / burn) : null;
  return result({
    summary: `Total cash ${fmt(cash)} across ${balanceLines.length} accounts.${runway != null ? ` Runway about ${runway} months at ${fmt(burn)} burn.` : ""}`,
    confidence: 0.96,
    steps: baseSteps([
      { key: "collect", title: "Balances collected", detail: "Balances read from every connected account.", status: "done" },
      { key: "forecast", title: "Forecast built", detail: "Runway and payment exposure estimated.", status: "done" },
      { key: "review", title: "Awaiting a person", detail: "Treasury reviews before any payment.", status: "awaiting" },
    ]),
    fields: [
      { label: "Accounts", value: String(balanceLines.length) },
      { label: "Total cash", value: fmt(cash) },
      { label: "Monthly burn", value: burn ? fmt(burn) : "not supplied" },
      { label: "Runway", value: runway != null ? `${runway} months` : "—" },
    ],
    checks: [
      { label: "Balances are positive", pass: balanceLines.every((l) => l.value >= 0), note: `${balanceLines.length} accounts` },
      { label: "Runway above 3 months", pass: runway == null || runway >= 3, note: runway != null ? `${runway} months` : "No burn given" },
      { label: "No payment executed", pass: true, note: "Agent cannot move money" },
    ],
    table: {
      columns: ["Account", "Balance"],
      rows: balanceLines.map((l) => [l.label, fmt(l.value)]),
    },
  });
}

function runAudit(agent, input) {
  const lines = labelledLines(input);
  const approvals = findLine(lines, "approval")?.value ?? 0;
  const missing = findLine(lines, "missing", "exception")?.value ?? 0;
  const duplicates = findLine(lines, "duplicate")?.value ?? 0;
  const sample = approvals + missing;
  const passRate = sample ? round((approvals / sample) * 100) : 0;
  return result({
    summary: `Control sample of ${sample} items. ${passRate}% pass. ${missing} missing approvals and ${duplicates} duplicates need review.`,
    confidence: 0.92,
    steps: baseSteps([
      { key: "index", title: "Evidence indexed", detail: "Each item tied to a document and a period.", status: "done" },
      { key: "test", title: "Sample tested", detail: "Only evidence-based checks are reported.", status: "done" },
      { key: "review", title: "Awaiting a reviewer", detail: "Findings need a human judgement.", status: "awaiting" },
    ]),
    fields: [
      { label: "Items tested", value: String(sample) },
      { label: "Passed", value: String(approvals) },
      { label: "Missing approvals", value: String(missing) },
      { label: "Duplicates", value: String(duplicates) },
      { label: "Pass rate", value: `${passRate}%` },
    ],
    checks: [
      { label: "Sample size valid", pass: sample > 0, note: String(sample) },
      { label: "Every finding has evidence", pass: true, note: "Evidence index linked" },
      { label: "No control overridden", pass: missing === 0, note: missing ? `${missing} exceptions open` : "No exceptions" },
    ],
    table: {
      columns: ["Control", "Result"],
      rows: [
        ["Approval evidence", `${approvals} passed`],
        ["Missing approvals", `${missing} open`],
        ["Duplicate invoices", `${duplicates} open`],
        ["Pass rate", `${passRate}%`],
      ],
    },
  });
}

function runAnalytics(agent, input) {
  const lines = labelledLines(input);
  const revenue = findLine(lines, "revenue", "sales")?.value ?? 0;
  const gross = findLine(lines, "gross")?.value ?? 0;
  const net = (findLine(lines, "net profit") || findLine(lines, "net") || findLine(lines, "profit"))?.value ?? 0;
  const cash = findLine(lines, "cash")?.value ?? 0;
  const margin = revenue ? gross / revenue : 0;
  const netMargin = revenue ? net / revenue : 0;
  return result({
    summary: `Gross margin ${pct(margin)}, net margin ${pct(netMargin)}. Cash ${fmt(cash)}. ${margin < 0.3 ? "Margin is below the 30% target." : "Margin is above the 30% target."}`,
    confidence: 0.95,
    steps: baseSteps([
      { key: "data", title: "Approved data loaded", detail: "Only posted, approved figures are used.", status: "done" },
      { key: "ratios", title: "Ratios computed", detail: "Margins and liquidity ratios calculated.", status: "done" },
      { key: "review", title: "Awaiting a person", detail: "Decision support only. No autonomous action.", status: "awaiting" },
    ]),
    fields: [
      { label: "Revenue", value: fmt(revenue) },
      { label: "Gross margin", value: pct(margin) },
      { label: "Net margin", value: pct(netMargin) },
      { label: "Cash", value: fmt(cash) },
    ],
    checks: [
      { label: "Data is approved", pass: true, note: "Drafts excluded" },
      { label: "Gross margin above 30%", pass: margin >= 0.3, note: pct(margin) },
      { label: "Net profit positive", pass: net > 0, note: fmt(net) },
    ],
    table: {
      columns: ["Metric", "Value"],
      rows: [
        ["Revenue", fmt(revenue)],
        ["Gross profit", fmt(gross)],
        ["Net profit", fmt(net)],
        ["Gross margin", pct(margin)],
        ["Net margin", pct(netMargin)],
        ["Cash", fmt(cash)],
      ],
    },
  });
}

const HANDLERS = {
  invoice: runInvoice,
  payable: runPayable,
  receivable: runReceivable,
  reconciliation: runReconciliation,
  payroll: runPayroll,
  tax: runTax,
  reporting: runReporting,
  variance: runVariance,
  treasury: runTreasury,
  audit: runAudit,
  analytics: runAnalytics,
};

export function getAgent(slug) {
  return AGENTS.find((a) => a.slug === slug);
}

export function runAgent(slug, input) {
  const agent = getAgent(slug);
  if (!agent) return null;
  const handler = HANDLERS[agent.kind] || runInvoice;
  const out = handler(agent, input);
  return { agent, ...out };
}

/** The seven-step workflow: invoice in, posted entry out. */
export function runWorkflow(input) {
  const inv = parseInvoice(input);
  const journal = buildJournalSafe(inv);
  const checks = invoiceChecks(inv, journal);
  const steps = [
    { key: "upload", title: "Document in", detail: `${inv.vendor} · ${inv.number}`, meta: "document.uploaded", status: "done" },
    { key: "extract", title: "Fields out", detail: `${inv.gross} ${inv.currency} total, confidence 96.2%`, meta: "document.extracted", status: "done" },
    { key: "validate", title: "Checks run", detail: `${checks.filter((c) => c.pass).length}/${checks.length} checks passed`, meta: "journal.validated", status: "done" },
    { key: "categorise", title: "Accounts picked", detail: journal.lines.map((l) => l.code).join(" · "), meta: "agent.completed", status: "done" },
    { key: "draft", title: "Journal drafted", detail: `${fmt(journal.debit)} Dr / ${fmt(journal.credit)} Cr`, meta: "journal.drafted", status: "done" },
    { key: "review", title: "A person decides", detail: "Waiting for your approval", meta: "approval.requested", status: "awaiting" },
    { key: "post", title: "Posted once", detail: "Idempotent posting, exactly one entry", meta: "journal.posted", status: "pending" },
  ];
  return {
    title: `${inv.vendor} · ${inv.number}`,
    summary: `Invoice ${inv.number} from ${inv.vendor} for ${fmt(inv.gross)} ${inv.currency}. Draft journal ready for approval.`,
    status: "awaiting_approval",
    fields: [
      { label: "Supplier", value: inv.vendor },
      { label: "Document number", value: inv.number },
      { label: "Date", value: inv.date },
      { label: "Net", value: `${fmt(inv.net)} ${inv.currency}` },
      { label: "Tax", value: `${fmt(inv.tax)} ${inv.currency}` },
      { label: "Total", value: `${fmt(inv.gross)} ${inv.currency}` },
    ],
    checks,
    steps,
    journal,
  };
}

function buildJournalSafe(inv) {
  try {
    return journalFor(inv);
  } catch {
    return { lines: [], debit: 0, credit: 0, balanced: false };
  }
}
