import type { MemoryKind } from "@/lib/memory/types";
export type Editor = {
  id?: string;
  kind: MemoryKind;
  label: string;
  value?: string;
};
export const presets: Editor[] = [
  { label: "LinkedIn", kind: "link" },
  { label: "GitHub", kind: "link" },
  { label: "Portfolio", kind: "link" },
  { label: "Résumé", kind: "pdf" },
];
