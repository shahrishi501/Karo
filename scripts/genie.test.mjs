import { test } from "node:test";
import assert from "node:assert/strict";
import { spaceDraft, spaces, kinds } from "../lib/templates/model.ts";
import { appFetch } from "../lib/request.ts";

test("Budget requests get an empty ledger without invented transactions", () => {
  for (const q of [
    "create a simple budget tracker for me",
    "track my daily expenses",
    "बजट ट्रैकर बनाओ",
    "make a money tracker",
  ]) {
    const [space] = spaces.parse([spaceDraft(q)]);
    assert.equal(space.blocks[0].kind, "Transaction Tracker");
    assert.equal(space.blocks[0].items.length, 0);
  }
  assert.equal(
    spaceDraft("Create it for me", "a simple budget tracker").name,
    "Budget tracker",
  );
});
test("Explicit component requests use the existing library", () => {
  for (const kind of kinds)
    assert.ok(
      spaceDraft("create a " + kind)?.blocks.some((b) => b.kind === kind),
      kind,
    );
});
test("Planning, explanations and sensitive details bypass Space creation", () => {
  for (const q of [
    "Create a planner for 2027",
    "Create a planner for January",
    "Explain my budget tracker",
    "Do not make a tracker",
    "Create a budget with my bank account",
    "Remind me to update my budget tracker",
  ])
    assert.equal(spaceDraft(q), undefined, q);
});
test("A temporary gateway failure retries a read once and never repeats a write", async (t) => {
  let calls = 0;
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: ++calls === 2 ? 200 : 503 }),
  );
  assert.equal((await appFetch("/api/chat")).status, 200);
  assert.equal(
    (await appFetch("/api/templates", { method: "PUT" })).status,
    503,
  );
  assert.equal(calls, 3);
});

import {
  applyWidget,
  dashboardDraft,
  totals,
  budgetSummaryRequest,
} from "../lib/templates/model.ts";
import { quickTemplate, templates } from "../constants/templates.ts";

test("All Today starters resolve by name, preserving ordinary chat", () => {
  for (const t of templates)
    assert.equal(quickTemplate("Use the " + t.title + " template"), t);
  assert.equal(quickTemplate("Explain the exam prep template"), undefined);
});
test("Dashboard widgets preserve existing entries and retries are idempotent", () => {
  const date = "2027-01-01";
  const budget = dashboardDraft("Pin my budget tracker to my dashboard", date);
  const a = applyWidget([], budget);
  const expense = dashboardDraft("Spent ₹1,250.25 on rent", date);
  const b = applyWidget(a.entries, expense, budget.id);
  const c = applyWidget(b.entries, expense, budget.id);
  assert.deepEqual(b, c);
  assert.equal(a.widget, b.widget);
  assert.deepEqual(c.entries[0].blocks[0].pins, [2, 2]);
  const d = applyWidget(
    c.entries,
    dashboardDraft("add 2500 income to my budget tracker", date),
    budget.id,
  );
  assert.deepEqual(totals(d.entries[0].blocks[0].items), {
    income: 2500,
    expenses: 1250.25,
    balance: 1249.75,
  });
  assert.ok(budgetSummaryRequest("What's my budget balance?"));
  assert.ok(!budgetSummaryRequest("What is my bank balance?"));
  assert.equal(dashboardDraft("Don't add 250 to my budget", date), undefined);
  assert.equal(dashboardDraft("I spent 2 hours exercising", date), undefined);
});
test("Chat can add entries to lists", () => {
  const draft = dashboardDraft("Add call Ria to my checklist", "2027-01-01");
  const block = applyWidget([], draft).entries[0].blocks[0];
  assert.equal(block.kind, "Checklist");
  assert.equal(block.items[0].title, "call Ria");
});
