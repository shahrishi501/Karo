import type { Item } from "@/lib/assistant/types";
export type Task = Item & { id: string; done?: boolean; moves?: number };
export function dateKey(d = new Date(), offset = 0) {
  const x = new Date(d);
  x.setDate(x.getDate() + offset);
  return [
    x.getFullYear(),
    String(x.getMonth() + 1).padStart(2, "0"),
    String(x.getDate()).padStart(2, "0"),
  ].join("-");
}
export const shift = (day: string, n: number) =>
  dateKey(new Date(day + "T12:00"), n);
export const time = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export function fit(item: Item, list: Item[]) {
  let { day, start, minutes } = item;
  for (;;) {
    if (start + minutes > 1380) {
      day = shift(day, 1);
      start = 420;
      continue;
    }
    const clash = list.find(
      (t) =>
        t.day === day &&
        start < t.start + t.minutes &&
        start + minutes > t.start,
    );
    if (!clash) return { ...item, start, day };
    start = clash.start + clash.minutes;
  }
}
