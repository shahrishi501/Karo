import { neon } from "@neondatabase/serverless";
import { auth } from "@/lib/auth/server";
import type { Memory } from "@/lib/memory/types";
export async function ownerId() {
  return (await auth?.getSession())?.data?.user.id;
}
export const sqlClient = () => neon(process.env.DATABASE_URL!);
export const privateHeaders = { "Cache-Control": "private, no-store" };
export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: privateHeaders });
}
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  return (
    !!origin &&
    new URL(origin).host === req.headers.get("host") &&
    req.headers.get("sec-fetch-site") !== "cross-site"
  );
}
export async function list(owner: string, search = false) {
  const sql = sqlClient();
  return (await sql`SELECT id,label,kind,value,updated_at::text AS version,extracted<>'' AS searchable, CASE WHEN ${search} THEN left(extracted,24000) ELSE '' END AS extracted FROM karigar_memory WHERE owner_id=${owner} ORDER BY updated_at DESC`) as (Memory & {
    version: string;
    extracted: string;
  })[];
}
export async function memoryService(
  path: "extract" | "recall",
  data: BodyInit,
  signal: AbortSignal,
) {
  const url = process.env.INTELLIGENCE_URL,
    token = process.env.INTELLIGENCE_TOKEN;
  if (!url || !token) throw Error("Memory service not configured");
  return fetch(new URL("/memory/" + path, url), {
    method: "POST",
    headers: {
      authorization: "Bearer " + token,
      "Content-Type":
        path === "extract" ? "application/pdf" : "application/json",
    },
    body: data,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
}
