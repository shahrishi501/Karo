export type Item = {
  title: string;
  minutes: number;
  start: number;
  day: string;
  draft?: string;
};
export type RequestData = {
  period?: string;
  text: string;
  day: string;
  context: Item[];
};
export type Plan = { period?: string | null; items: Item[]; local: boolean };
