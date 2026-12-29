import { z } from "zod";
import { json, ownerId, sameOrigin, sqlClient } from "@/services/memory";

const input = z.object({
  id: z.uuid(),
  revision: z.number().int().nonnegative().optional(),
  items: z
    .array(
      z
        .object({
          id: z.uuid(),
          title: z.string().trim().min(1).max(4000),
          day: z.iso.date(),
          start: z.number().int().min(0),
          minutes: z.number().int().positive().max(960),
          draft: z.string().max(20000).optional(),
        })
        .refine((x) => x.start + x.minutes <= 1440),
    )
    .min(1)
    .max(40),
});
export async function POST(req: Request) {
  const owner = await ownerId();
  if (!owner || !sameOrigin(req)) return json({}, 403);
  const data = input.safeParse(await req.json().catch(() => null));
  if (!data.success) return json({}, 400);
  const { id, items, revision } = data.data,
    sql = sqlClient(),
    payload = JSON.stringify(items);
  if (revision === undefined) {
    const rows =
      await sql`UPDATE karigar_chats SET answer=answer || jsonb_build_object('items',${payload}::jsonb)
 WHERE owner_id=${owner} AND turn_id=${id} AND answer->>'plan'='true' AND NOT(answer ? 'items') RETURNING turn_id`;
    return json({}, rows.length ? 200 : 409);
  }
  // Lock the source turn and mark it approved only if the agenda revision matched.
  const rows = await sql`WITH source AS (
 SELECT turn_id FROM karigar_chats WHERE owner_id=${owner} AND turn_id=${id}
 AND answer->>'plan'='true' AND NOT(answer ? 'approved') FOR UPDATE
 ), saved AS (
 INSERT INTO karigar_agendas AS a(owner_id,tasks)
 SELECT ${owner}::text,${payload}::jsonb FROM source
 WHERE ${revision}::integer=0 OR EXISTS(SELECT 1 FROM karigar_agendas WHERE owner_id=${owner}::text)
 ON CONFLICT(owner_id) DO UPDATE SET tasks=a.tasks||excluded.tasks,revision=a.revision+1
 WHERE a.revision=${revision} AND jsonb_array_length(a.tasks)+jsonb_array_length(excluded.tasks)<=3000
 RETURNING owner_id)
 UPDATE karigar_chats SET answer=answer||jsonb_build_object('items',${payload}::jsonb,'approved',true)
 WHERE owner_id=${owner} AND turn_id=${id} AND EXISTS(SELECT 1 FROM saved) RETURNING turn_id`;
  return json({}, rows.length ? 200 : 409);
}
