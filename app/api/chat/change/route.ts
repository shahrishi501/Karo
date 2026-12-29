import { z } from "zod";
import { json, ownerId, sameOrigin, sqlClient } from "@/services/memory";

export async function POST(req: Request) {
  const owner = await ownerId();
  if (!owner || !sameOrigin(req)) return json({}, 403);
  const input = z
    .object({ id: z.uuid(), approve: z.boolean() })
    .safeParse(await req.json().catch(() => null));
  if (!input.success) return json({}, 400);
  const { id, approve } = input.data,
    sql = sqlClient();
  // Only the stored proposal can be applied. Lock it and reject stale memory versions.
  const rows = await sql`WITH source AS (
 SELECT turn_id,answer->'change' AS c FROM karigar_chats
 WHERE owner_id=${owner} AND turn_id=${id} AND answer ? 'change' FOR UPDATE
 ), removed AS (
 DELETE FROM karigar_memory m USING source s WHERE ${approve}::boolean AND NOT (s.c ? 'replacement')
 AND m.owner_id=${owner} AND m.id=(s.c->>'id')::uuid AND m.updated_at::text=s.c->>'version' RETURNING m.id
 ), replaced AS (
 UPDATE karigar_memory m SET value=s.c#>>'{replacement,value}',kind=s.c#>>'{replacement,kind}',updated_at=now(),extracted=''
 FROM source s WHERE ${approve}::boolean AND s.c ? 'replacement' AND m.kind<>'pdf'
 AND m.owner_id=${owner} AND m.id=(s.c->>'id')::uuid AND m.updated_at::text=s.c->>'version'
 AND COALESCE((SELECT auto_memory FROM karigar_preferences WHERE owner_id=${owner}),true)
 RETURNING m.id
 )
 UPDATE karigar_chats t SET answer=(answer-'change')||jsonb_build_object('reply',CASE
 WHEN EXISTS(SELECT 1 FROM removed) THEN 'Removed from memory. Chat history is unchanged.'
 WHEN EXISTS(SELECT 1 FROM replaced) THEN 'Memory updated.'
 WHEN ${approve}::boolean THEN 'Memory or settings changed. Nothing was saved.'
 ELSE 'Cancelled. Nothing changed.' END)
 FROM source s WHERE t.turn_id=s.turn_id AND t.owner_id=${owner} RETURNING t.turn_id`;
  return json({}, rows.length ? 200 : 409);
}
