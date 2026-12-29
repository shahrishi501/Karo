export type Item = {
  title: string;
  minutes: number;
  start: number;
  day: string;
  draft?: string;
};
export type RequestData = { text: string; day: string; context: Item[] };
export type Plan = { items: Item[]; local: boolean };
