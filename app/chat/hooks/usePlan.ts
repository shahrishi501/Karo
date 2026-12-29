import { readAgenda } from "@/lib/today/api";
import { plan } from "@/lib/assistant/api";
import { savePlan } from "@/lib/chat/api";
import type { Turn } from "@/lib/chat/types";
import { dateKey, fit, type Task } from "@/app/today/models/task";

async function current(signed: boolean) {
  if (!signed) throw Error("Sign in to plan your day.");
  return readAgenda();
}
export async function propose(turn: Turn, signed: boolean) {
  const day = dateKey(),
    { tasks } = await current(signed);
  const { period } = turn.answer;
  const inPeriod = (date: string) => !period || date.startsWith(period);
  if (period && period < day.slice(0, period.length))
    throw Error("That period has ended. Choose a current or future month.");
  const result = await plan({
    period,
    text: turn.answer.planText ?? turn.question,
    day,
    context: tasks
      .filter((t) => !t.done && t.day >= day && inPeriod(t.day))
      .slice(0, 40)
      .map(({ day, title, start, minutes, moves }) => ({
        day,
        title,
        start,
        minutes,
        moves,
      })),
  });
  const items: Task[] = [];
  for (const item of result.items) {
    const slot = fit(item, [...tasks, ...items]);
    if (!inPeriod(item.day) || !inPeriod(slot.day))
      throw Error(
        "A task falls outside the requested period. Try a shorter plan.",
      );
    items.push({ ...slot, id: crypto.randomUUID() });
  }
  if (!items.length)
    throw Error("No schedule found. Try adding a date or duration.");
  items.sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start);
  if (signed) await savePlan(turn.id, items);
  return items;
}
export async function approve(id: string, items: Task[], signed: boolean) {
  const { tasks, revision } = await current(signed);
  const all = [...tasks];
  for (const item of items) {
    if (
      !item.title.trim() ||
      !item.day ||
      item.minutes < 1 ||
      item.minutes > 960 ||
      !Number.isInteger(item.minutes) ||
      !Number.isInteger(item.start) ||
      item.start < 0 ||
      item.start + item.minutes > 1440
    )
      throw Error("Check the title, time and duration.");
    if (
      all.some(
        (t) =>
          t.day === item.day &&
          item.start < t.start + t.minutes &&
          t.start < item.start + item.minutes,
      )
    )
      throw Error("Time conflict for " + item.title + ". Edit its start time.");
    all.push(item);
  }
  await savePlan(id, items, revision);
  const first = items
    .slice()
    .sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start)[0];
  location.assign("/today?day=" + first.day + "&added=" + first.id);
}
