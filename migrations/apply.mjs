import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
for (const file of [
  "001_agenda",
  "002_memory",
  "003_memory_index",
  "004_chat",
  "005_history",
  "006_preferences",
  "007_usage",
  "008_templates",
]) {
  await sql.query(
    await readFile(new URL("./" + file + ".sql", import.meta.url), "utf8"),
  );
  console.log("Applied", file);
}
