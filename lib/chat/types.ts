import type { Memory } from "@/lib/memory/types";
export type Thread = { id: string; title: string; updated: string };
export type Turn = {
  id: string;
  thread: string;
  question: string;
  planError?: string;
  answer: {
    reply: string;
    space?: import("@/lib/templates/model").Space;
    budgetSummary?: boolean;
    gmailQuery?: string;
    confirmChange?: boolean;
    pending?: string;
    plan?: boolean;
    planText?: string;
    period?: string;
    items?: import("@/app/today/models/task").Task[];
    approved?: boolean;
    added?: string[];
    private?: boolean;
  };
  matches: Memory[];
};
export type ChatState = {
  signedIn: boolean;
  automatic: boolean;
  threads: Thread[];
  turns: Turn[];
};
