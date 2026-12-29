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
