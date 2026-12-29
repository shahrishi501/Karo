import {
  json,
  ownerId,
  privateHeaders,
  sameOrigin,
  sqlClient,
} from "@/services/memory";
import { z } from "zod";
type Params = { params: Promise<{ id: string }> };
export async function GET(req: Request, { params }: Params) {
  const owner = await ownerId(),
    { id } = await params;
  if (!owner) return json({}, 401);
  if (!z.uuid().safeParse(id).success) return json({}, 404);
  const sql = sqlClient();
  const [row] =
    await sql`SELECT value,encode(document,'base64') AS bytes FROM karigar_memory WHERE owner_id=${owner} AND id=${id} AND kind='pdf'`;
  if (!row) return json({}, 404);
  return new Response(Buffer.from(row.bytes, "base64"), {
    headers: {
      ...privateHeaders,
      "Content-Type": "application/pdf",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition":
        "attachment; filename=document.pdf; filename*=UTF-8''" +
        encodeURIComponent(row.value).replaceAll("'", "%27"),
    },
  });
}
export async function DELETE(req: Request, { params }: Params) {
  if (!sameOrigin(req)) return json({}, 403);
  const owner = await ownerId(),
    { id } = await params;
  if (!owner) return json({}, 401);
  if (!z.uuid().safeParse(id).success) return json({}, 404);
  const sql = sqlClient();
  const rows =
    await sql`DELETE FROM karigar_memory WHERE owner_id=${owner} AND id=${id} RETURNING id`;
  return json({}, rows.length ? 200 : 404);
}
