import {
  json,
  list,
  ownerId,
  memoryService,
  sameOrigin,
} from "@/services/memory";
import { z } from "zod";
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({}, 403);
  const body = z
    .object({
      question: z.string().trim().min(1).max(3000),
      explicit: z.boolean().default(false),
    })
    .safeParse(await req.json().catch(() => null));
  if (!body.success) return json({}, 400);
  const owner = await ownerId();
  try {
    const records = owner ? await list(owner, true) : [];
    const r = await memoryService(
      "recall",
      JSON.stringify({ ...body.data, records }),
      req.signal,
    );
    if (!r.ok) throw Error();
    const { hits } = (await r.json()) as {
      hits: null | { id: string; excerpt: string }[];
    };
    if (hits === null) return json(null);
    const matches = hits.flatMap((hit) => {
      const record = records.find((x) => x.id === hit.id);
      if (!record) return [];
      const { id, kind, label, value, searchable } = record;
      return [{ id, kind, label, value, searchable, excerpt: hit.excerpt }];
    });
    return json({
      matches,
      message: !owner
        ? "Sign in to access your personal memory."
        : matches.length
          ? "Here’s what I found in your memory."
          : "I couldn’t find that in your memory. Try a different label or save it first.",
    });
  } catch {
    return json({ error: "Memory is unavailable. Try again." }, 503);
  }
}
