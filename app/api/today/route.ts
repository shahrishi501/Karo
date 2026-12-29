import { sameOrigin } from "@/lib/request-policy";
import { auth } from "@/lib/auth/server";
import { agendas, database } from "@/services/database";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
const body = z.object({
  owner: z.string(),
  revision: z.number().int().nonnegative(),
  tasks: z
    .array(
      z.object({
        id: z.string().max(100),
        day: z.iso.date(),
        start: z.number().int().min(0).max(1439),
        minutes: z.number().int().positive().max(1440),
        title: z.string().max(4000),
        draft: z.string().max(20000).optional(),
        moves: z.number().int().nonnegative().optional(),
        done: z.boolean().optional(),
      }),
    )
    .max(3000),
});
export async function GET() {
  const owner = (await auth?.getSession())?.data?.user?.id;
  if (!owner) return new Response(null, { status: 401 });
  const [row] = await database()
    .select()
    .from(agendas)
    .where(eq(agendas.owner, owner));
  return Response.json(row ?? { owner, revision: 0, tasks: [] }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
export async function PUT(request: Request) {
  if (!sameOrigin(request)) return new Response(null, { status: 403 });
  const owner = (await auth?.getSession())?.data?.user?.id;
  if (!owner) return new Response(null, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || parsed.data.owner !== owner)
    return new Response(null, { status: 400 });
  const { revision, tasks } = parsed.data;
  const db = database();
  const [result] =
    revision === 0
      ? await db
          .insert(agendas)
          .values({ owner, tasks })
          .onConflictDoNothing()
          .returning({ revision: agendas.revision })
      : await db
          .update(agendas)
          .set({ tasks, revision: revision + 1 })
          .where(and(eq(agendas.owner, owner), eq(agendas.revision, revision)))
          .returning({ revision: agendas.revision });
  return result ? Response.json(result) : new Response(null, { status: 409 });
}
