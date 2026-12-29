export type MemoryKind = "text" | "link" | "pdf";
export type Memory = {
  id: string;
  label: string;
  kind: MemoryKind;
  value: string;
  searchable: boolean;
  excerpt?: string;
};
export type Recall = { matches: Memory[]; message: string };
