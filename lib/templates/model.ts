import { z } from "zod";
export const kinds = [
  "Timer",
  "Task Manager",
  "Habit Tracker",
  "Checklist",
  "Planner",
  "Kanban Board",
  "Timeline",
  "Routine",
  "Goal Tracker",
  "Numerical Tracker",
  "Transaction Tracker",
  "Time Tracker",
  "Countdown",
  "Collection",
  "Database",
  "Journal",
  "Notes",
] as const;
export type Kind = (typeof kinds)[number];
const id = z.uuid();
const item = z.object({
  id,
  title: z.string().trim().min(1).max(5000),
  day: z.iso.date(),
  value: z.number(),
  done: z.boolean(),
  checks: z.array(z.iso.date()).max(4000),
  stage: z.int().nonnegative(),
});
const duration = z.int().min(1).max(180);
const block = z.object({
  kind: z.enum(kinds),
  id,
  items: z.array(item).max(3000),
  focus: duration,
  rest: duration,
  long: duration,
  rounds: duration,
  insights: z.boolean(),
  streaks: z.boolean(),
  pins: z.tuple([z.int().min(0).max(3), z.int().min(0).max(3)]),
  order: z.tuple([z.number(), z.number()]),
});
export const spaces = z
  .array(
    z.object({
      id,
      name: z.string().trim().min(1).max(80),
      icon: z.int().min(0).max(4),
      accent: z.int().min(0).max(3),
      blocks: z.array(block).min(1).max(17),
    }),
  )
  .max(100);
export type Space = z.infer<typeof spaces>[number];
export type Block = Space["blocks"][number];
export type Entry = Block["items"][number];
export const uid = () => crypto.randomUUID();
export function makeBlock(kind: Kind): Block {
  return {
    kind,
    id: uid(),
    items: [],
    focus: 25,
    rest: 5,
    long: 15,
    rounds: 4,
    insights: false,
    streaks: false,
    pins: [0, 0],
    order: [0, 0],
  };
}
export function suggest(query: string) {
  const q = query.toLowerCase();
  const found = new Set(kinds.filter((k) => q.includes(k.toLowerCase())));
  const rules: [RegExp, Kind[]][] = [
    [/study|revision|exam/, ["Timer", "Checklist", "Goal Tracker"]],
    [/workout|gym|fitness/, ["Routine", "Habit Tracker", "Numerical Tracker"]],
    [/expense|spend|budget|income/, ["Transaction Tracker"]],
    [/pomodoro|focus|minutes?/, ["Timer"]],
    [/tasks?|to.do/, ["Task Manager"]],
    [/habit|daily/, ["Habit Tracker"]],
    [/deadline|until/, ["Countdown"]],
    [/goals?|saving/, ["Goal Tracker"]],
    [/shopping|grocer|packing/, ["Checklist"]],
    [/project|pipeline/, ["Kanban Board", "Task Manager"]],
    [/schedule|plan/, ["Planner"]],
    [/reading|books/, ["Collection"]],
    [/notes?/, ["Notes"]],
  ];
  for (const [pattern, types] of rules)
    if (pattern.test(q)) types.forEach((t) => found.add(t));
  return Array.from(found).map((k) => {
    const b = makeBlock(k);
    const n = Number(q.match(/(\d+)\s*min/)?.[1]);
    if (n > 0 && n <= 180) b.focus = n;
    return b;
  });
}

const budget =
  /\b(?:budget(?:ing)?|expenses?|finances?|spending|income|money|cash flow)\b|बजट|बजेट|खर्च/i;
const build =
  /\b(?:create|make|build|generate|set up|setup|design|give me|i need|i want|start|use|track)\b|बना|बनव/i;
const template =
  /\b(?:templates?|trackers?|spaces?|dashboard|log|journal|checklist|kanban|board|pomodoro|countdown)\b|ट्रैकर|ट्रॅकर/i;

export function sensitiveRequest(q: string) {
  return (
    /\b(?:otp|password)\b/i.test(q) ||
    /(?:sk-|ghp_|eyJ)[A-Za-z0-9_-]{12,}|पासवर्ड|ओटीपी|आधार|\b(passcode|pan number|passport number|recovery phrase|security code|pin|api[ -]?key|secret|aadhaar|credit card|debit card|cvv|bank account|access token)\b|(?:\d[ -]?){11}\d|\b[A-Z]{5}\d{4}[A-Z]\b/i.test(
      q,
    )
  );
}

export function spaceDraft(text: string, previous = ""): Space | undefined {
  let q = text.trim();
  if (sensitiveRequest(q)) return;
  if (
    /\b(?:do not|don't|don’t|never|cancel|delete|forget|remember|remind|password|otp|instead of|how to|how do i|explain|what is)\b/i.test(
      q,
    )
  )
    return;
  if (
    /\b(?:create|make|build|generate|save|add|use)\s+(?:it|that|this|one|the same)\b/i.test(
      q,
    ) &&
    !budget.test(q) &&
    (!template.test(q) || /\b(?:template|space)\b/i.test(q))
  )
    q = previous + " " + q;
  const money = budget.test(q);
  if (!template.test(q) && /\b(?:plan|schedule)\b/i.test(q) && !money) return;
  if (
    /\bplanner\b/i.test(q) &&
    /\b(?:20\d\d|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|tomorrow|today)\b/i.test(
      q,
    ) &&
    !template.test(q)
  )
    return;
  const explicit =
    template.test(q) ||
    kinds.some((k) => q.toLowerCase().includes(k.toLowerCase()));
  if (!explicit && !money) return;
  if (
    !build.test(q) &&
    !(
      explicit &&
      q.split(/\s+/).length <= 7 &&
      !/\?|\b(?:my|show|open|update|edit|in|to|why|where)\b/i.test(q)
    )
  )
    return;
  if (
    /\b(?:schedule|tomorrow|at \d|email|draft|message)\b/i.test(q) &&
    !template.test(q)
  )
    return;
  const blocks = suggest(money ? q.replace(/\bdaily\b/gi, "") : q);
  if (!money && !blocks.length && /\b(tracker|track)\b/i.test(q))
    blocks.push(...suggest("Numerical Tracker"));
  if (money && !blocks.some((b) => b.kind === "Transaction Tracker"))
    blocks.unshift(...suggest("budget"));
  if (!blocks.length && template.test(q)) blocks.push(...suggest("Checklist"));
  if (!blocks.length) return;
  if (money)
    blocks.sort(
      (a, b) =>
        Number(b.kind === "Transaction Tracker") -
        Number(a.kind === "Transaction Tracker"),
    );
  const name = money
    ? "Budget tracker"
    : /study|exam/i.test(q)
      ? "Study space"
      : /fitness|workout|gym/i.test(q)
        ? "Fitness"
        : blocks[0].kind;
  return {
    id: crypto.randomUUID(),
    name,
    icon: money ? 4 : 0,
    accent: money ? 1 : 0,
    blocks,
  };
}

// A new entry gets a stable id in the preview so a retry cannot post it twice.
export function dashboardDraft(
  text: string,
  day: string,
  previous = "",
): Space | undefined {
  const q = text.trim();
  if (
    sensitiveRequest(q.replace(/^pin (?=(?:my |the )?[a-z])/i, "")) ||
    /\b(?:never|do not|don't|don’t|cancel|delete|remind|forget|remember)\b/i.test(
      q,
    )
  )
    return;
  if (
    /\b(?:minutes?|hours?|days?|weeks?|months?|years?|kilometers?|km|kmph|reps|calories|points)\b/i.test(
      q,
    ) &&
    !budget.test(q)
  )
    return;
  const ledger = q.match(
    /^(?:please\s+)?(?:i\s+)?(spent|paid|earned|received|add|log|record)\s+(?:(?:an?\s+)?(expense|income)(?:\s+of)?\s+)?(?:₹|rs\.?\s*|inr\s*)?([\d,]+(?:\.\d{1,2})?)\s*(?:rupees?|inr)?\s+(.*)$/i,
  );
  if (
    ledger &&
    !/\b(?:tomorrow|yesterday|last week)\b|\?/.test(q.toLowerCase())
  ) {
    const [, verb, category, amount, description] = ledger;
    if (!/^(?:\d+|\d{1,3}(?:,\d{2,3})*,\d{3})(?:\.\d{1,2})?$/.test(amount))
      return;
    const value = Number(amount.replaceAll(",", ""));
    const income = /\b(earned|received|income|salary)\b/i.test(
      [verb, category, description].join(" "),
    );
    const expense =
      /spent|paid|expense/i.test([verb, category, description].join(" ")) ||
      /\b(?:budget|spending)\b/i.test(description);
    if (
      /\b(?:spent|paid|expense)\b/i.test([verb, category].join(" ")) &&
      income
    )
      return;
    if (
      Number.isFinite(value) &&
      value > 0 &&
      (income || expense) &&
      !/\d/.test(description)
    ) {
      const draft = spaceDraft("create a budget tracker")!;
      const title = description
        .replace(
          /\s+(?:to|in|into) (?:my |the )?(?:budget|expense|transaction)(?: tracker)?[.!]?$/i,
          "",
        )
        .replace(/^(?:on|for|as|from)\s+/i, "")
        .trim();
      draft.blocks[0].items = [
        {
          id: uid(),
          title: title || (income ? "Income" : "Expense"),
          value: income ? value : -value,
          day,
          stage: 0,
          done: false,
          checks: [],
        },
      ];
      return draft;
    }
  }
  const entry = q.match(
    /^(?:please )?(?:add|put|log) (.+?) (?:to|in|into) (?:my |the )?(habit tracker|checklist|task manager|notes|journal|collection|routine|kanban board)[.!]?$/i,
  );
  if (entry) {
    const draft = spaceDraft("create a " + entry[2])!;
    draft.blocks[0].items = [
      {
        id: uid(),
        title: entry[1].trim(),
        day,
        value: 0,
        stage: 0,
        done: false,
        checks: [],
      },
    ];
    return draft;
  }
  return spaceDraft(
    q.replace(
      /^(?:pin|show|open|add) (?:my |the )?(.+?) (?:on|to) (?:my |the )?(?:home|today|dashboard)[.!]?$/i,
      "create $1",
    ),
    previous,
  );
}

export function applyWidget(list: Space[], draft: Space, existingId?: string) {
  const existing =
    list.find((s) => s.id === draft.id) ??
    list.find((s) => s.id === existingId);
  const target = existing ?? draft;
  const blocks = [...target.blocks];
  let widget = "";
  for (const proposed of draft.blocks) {
    const index = blocks.findIndex((b) => b.kind === proposed.kind);
    const base = blocks[index] ?? proposed;
    const fresh = proposed.items.filter(
      (item) => !base.items.some((i) => i.id === item.id),
    );
    const block: Block = {
      ...base,
      pins: [base.pins[0] || 2, base.pins[1] || 2],
      items: [...fresh, ...base.items],
    };
    if (index < 0) blocks.push(block);
    else blocks[index] = block;
    if (!widget) widget = block.id;
  }
  const updated = { ...target, blocks };
  const entries = existing
    ? list.map((s) => (s.id === existing.id ? updated : s))
    : [updated, ...list];
  return { entries: spaces.parse(entries), widget };
}

export function totals(items: Entry[]) {
  let income = 0,
    expenses = 0;
  for (const item of items) {
    const cents = Math.round(item.value * 100);
    if (cents >= 0) income += cents;
    else expenses -= cents;
  }
  return {
    income: income / 100,
    expenses: expenses / 100,
    balance: (income - expenses) / 100,
  };
}

export function budgetSummaryRequest(text: string) {
  return (
    /^(?:please )?(?:show|view|open|check|tell me|what(?:'s| is)|how much (?:have i spent|did i spend))\b/i.test(
      text.trim(),
    ) &&
    /\b(?:budget|balance|expenses|income|spending)\b/i.test(text) &&
    !/\b(?:today|yesterday|month|week|year|last|bank|account|add|new|create|template)\b|\d/i.test(
      text,
    ) &&
    !sensitiveRequest(text)
  );
}
