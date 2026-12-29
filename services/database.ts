import { drizzle } from "drizzle-orm/neon-http";
import { pgTable, text, integer, jsonb } from "drizzle-orm/pg-core";
import type { Task } from "@/app/today/models/task";

export const agendas = pgTable("karigar_agendas", {
  owner: text("owner_id").primaryKey(),
  revision: integer("revision").notNull().default(1),
  tasks: jsonb("tasks").$type<Task[]>().notNull(),
});

export function database() {
  return drizzle(process.env.DATABASE_URL!);
}
