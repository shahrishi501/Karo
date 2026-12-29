import { json, ownerId, sameOrigin, sqlClient } from "@/services/memory";
import { spaces } from "@/lib/templates/model";
import { z } from "zod";
const payload = z.object({
  owner: z.string(),
  revision: z.int().nonnegative(),
  entries: spaces,
});
export async function GET() {
  const owner = await ownerId();
  if (!owner) return json(null, 401);
  const sql = sqlClient();
  const [row] =
    await sql`SELECT revision,entries FROM karigar_templates WHERE owner_id=${owner} AND template='spaces-v1'`;
  return json({
    owner,
    revision: row?.revision ?? 0,
    entries: row?.entries ?? [],
  });
}
export async function PUT(req: Request) {
  const owner = await ownerId();
  if (!owner || !sameOrigin(req)) return json(null, 403);
  const parsed = payload.safeParse(await req.json().catch(() => null));
  if (!parsed.success || parsed.data.owner !== owner) return json(null, 400);
  const { revision, entries } = parsed.data;
  const data = JSON.stringify(entries);
  if (data.length > 4000000) return json(null, 413);
  const sql = sqlClient();
  const [row] =
    revision === 0
      ? await sql`INSERT INTO karigar_templates(owner_id,template,entries) VALUES(${owner},'spaces-v1',${data}::jsonb) ON CONFLICT DO NOTHING RETURNING revision`
      : await sql`UPDATE karigar_templates SET entries=${data}::jsonb,revision=revision+1 WHERE owner_id=${owner} AND template='spaces-v1' AND revision=${revision} RETURNING revision`;
  return row ? json(row) : json(null, 409);
}
