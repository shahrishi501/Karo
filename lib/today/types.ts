import type { Task } from "@/app/today/models/task";
export type Agenda = { owner: string; revision: number; tasks: Task[] };
