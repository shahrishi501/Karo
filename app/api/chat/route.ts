import { quickTemplate } from "@/constants/templates";
import {
  budgetSummaryRequest,
  dashboardDraft,
  sensitiveRequest,
} from "@/lib/templates/model";
import { gmailSearch } from "@/lib/chat/gmail";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { authorize } from "@/services/intelligence";
import { json, ownerId, sqlClient, list, sameOrigin } from "@/services/memory";
import type { Memory } from "@/lib/memory/types";
type Hit = { id: string; excerpt?: string };
type Answer = {
  reply: string;
  space?: import("@/lib/templates/model").Space;
  budgetSummary?: boolean;
  gmailQuery?: string;
  change?: {
    id: string;
    version: string;
    replacement?: { value: string; kind: "link" | "text" };
  };
  pending?: string;
  private?: boolean;
  hits?: Hit[];
  added?: string[];
  plan?: boolean;
  planText?: string;
  period?: string;
};
type Row = { id: string; thread: string; question: string; answer: Answer };
function present(row: Row, records: Memory[]) {
  // Offer the search on earlier requests that were routed to memory onboarding.
  const retry =
    row.answer.pending && row.answer.private && gmailSearch(row.question);
  const { hits = [], change, ...answer } = (retry || row.answer) as Answer;
  const matches = hits.flatMap((hit) => {
    const r = records.find((item) => item.id === hit.id);
    if (!r) return [];
    return [
      {
        id: r.id,
        kind: r.kind,
        label: r.label,
        value: r.value,
        searchable: r.searchable,
        excerpt: hit.excerpt,
      },
    ];
  });
  if (hits.length && !matches.length)
    answer.reply = "This memory has been removed.";
  return { ...row, answer: { ...answer, confirmChange: !!change }, matches };
}
async function automatic(owner: string) {
  const sql = sqlClient();
  const [row] =
    await sql`SELECT auto_memory FROM karigar_preferences WHERE owner_id=${owner}`;
  return row?.auto_memory ?? true;
}
export async function GET(req: Request) {
  const owner = await ownerId();
  if (!owner)
    return json({ signedIn: false, threads: [], turns: [], automatic: false });
  const sql = sqlClient();
  const thread = new URL(req.url).searchParams.get("thread");
  if (thread && !z.uuid().safeParse(thread).success) return json({}, 400);
  const [threads, turns, records, enabled] = await Promise.all([
    sql`SELECT DISTINCT ON (thread_id) thread_id AS id,left(question,64) AS title,max(created_at) OVER (PARTITION BY thread_id) AS updated FROM karigar_chats WHERE owner_id=${owner} ORDER BY thread_id,created_at`,
    thread
      ? sql`SELECT thread_id AS thread, turn_id AS id, question,answer FROM karigar_chats WHERE owner_id=${owner} AND thread_id=${thread} ORDER BY created_at`
      : [],
    thread ? list(owner) : [],
    automatic(owner),
  ]);
  return json({
    signedIn: true,
    automatic: enabled,
    threads: threads.sort(
      (a, b) => Date.parse(b.updated) - Date.parse(a.updated),
    ),
    turns: (turns as Row[]).map((row) => present(row, records)),
  });
}
export async function PATCH(req: Request) {
  const owner = await ownerId();
  if (!owner || !sameOrigin(req)) return json({}, 403);
  const parsed = z
    .object({ automatic: z.boolean() })
    .safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({}, 400);
  const sql = sqlClient();
  await sql`INSERT INTO karigar_preferences(owner_id,auto_memory) VALUES(${owner},${parsed.data.automatic}) ON CONFLICT(owner_id) DO UPDATE SET auto_memory=excluded.auto_memory`;
  return json(parsed.data);
}
export async function DELETE(req: Request) {
  const owner = await ownerId();
  if (!owner || !sameOrigin(req)) return json({}, 403);
  const id = new URL(req.url).searchParams.get("thread");
  if (!z.uuid().safeParse(id).success) return json({}, 400);
  const sql = sqlClient();
  await sql`DELETE FROM karigar_chats WHERE owner_id=${owner} AND thread_id=${id}`;
  return json({});
}
const input = z.object({
  text: z.string().trim().min(1).max(3000),
  thread: z.uuid().optional(),
  day: z.iso.date().optional(),
  spoken: z.enum(["hi-IN", "mr-IN", "en-IN"]).optional(),
});
const decision = z.object({
  forget: z.uuid().optional(),
  savedReply: z.string().max(150).optional(),
  reply: z.string().max(16000).optional(),
  pending: z.string().max(80).optional(),
  private: z.boolean().optional(),
  plan: z.boolean().optional(),
  period: z
    .string()
    .regex(/^20\d{2}(-(0[1-9]|1[0-2]))?$/)
    .optional(),
  planText: z.string().max(3000).optional(),
  hits: z
    .array(z.object({ id: z.uuid(), excerpt: z.string().max(500).optional() }))
    .optional(),
  facts: z
    .array(
      z
        .object({
          label: z.string().min(1).max(80),
          kind: z.enum(["link", "text"]),
          value: z.string().min(1).max(500),
        })
        .refine(
          (f) =>
            f.kind !== "link" ||
            z.url({ protocol: /^https?$/ }).safeParse(f.value).success,
        ),
    )
    .max(8)
    .optional(),
});
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({}, 403);
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return json({ error: "Enter a message up to 3,000 characters." }, 400);
  const denied = await authorize(req);
  if (denied === 401) return json({ error: "Sign in to chat." }, 401);
  if (denied)
    return json(
      { error: "Please wait before sending another message." },
      denied,
    );
  const { text, thread } = body.data;
  const owner = await ownerId(),
    sql = sqlClient();
  const search =
    gmailSearch(text) ??
    (budgetSummaryRequest(text)
      ? { reply: "Your current tracker totals", budgetSummary: true }
      : undefined);
  if (owner && search) {
    if (thread) {
      const [existing] =
        await sql`SELECT 1 FROM karigar_chats WHERE owner_id=${owner} AND thread_id=${thread} LIMIT 1`;
      if (!existing)
        return json({ error: "Conversation no longer available." }, 404);
    }
    const id = randomUUID(),
      threadId = thread ?? randomUUID();
    await sql`INSERT INTO karigar_chats(owner_id,thread_id,turn_id,question,answer) VALUES(${owner},${threadId},${id},${text},${JSON.stringify(search)}::jsonb)`;
    return json(
      present({ id, thread: threadId, question: text, answer: search }, []),
    );
  }
  const recall =
    /\b(previous chats?|past conversations?|last chat|discussed|did we discuss|did i (?:say|ask)|chat history|earlier chats?)\b/i.test(
      text,
    );
  const terms = (text.toLowerCase().match(/[\p{L}\p{M}\d]+/gu) ?? [])
    .filter(
      (w) =>
        !/^(what|when|where|about|previous|past|last|chat|chats|conversation|conversations|discussed|did|we|i|say|discuss|ask|history|earlier|you|me|tell|in|my|our|the|a|and|of|show|from|for|to|on)$/i.test(
          w,
        ),
    )
    .slice(0, 10)
    .join(" | ");
  const [records, enabled, recent, episodes] = owner
    ? await Promise.all([
        list(owner, true),
        automatic(owner),
        thread
          ? sql`SELECT question,answer FROM karigar_chats WHERE owner_id=${owner} AND thread_id=${thread} ORDER BY created_at DESC LIMIT 14`
          : [],
        recall
          ? sql`SELECT left(question,240) AS topic FROM karigar_chats
        WHERE owner_id=${owner} AND NOT coalesce((answer->>'private')::boolean,false)
        AND (${terms}::text='' OR to_tsvector('simple',question) @@ websearch_to_tsquery('simple',${terms.replaceAll(" | ", " OR ")}))
        ORDER BY created_at DESC LIMIT 5`
          : [],
      ])
    : [[], false, [], []];
  if (owner && thread && !recent.length)
    return json({ error: "Conversation no longer available." }, 404);
  if (owner) {
    const previous = recent[0];
    const starter = !sensitiveRequest(text) && quickTemplate(text);
    const space =
      !starter &&
      dashboardDraft(
        text,
        body.data.day ?? new Date().toISOString().slice(0, 10),
        previous && !previous.answer.private ? previous.question : "",
      );
    if (space || starter) {
      const id = randomUUID(),
        threadId = thread ?? randomUUID();
      const answer: Answer = starter
        ? {
            reply: "Review the " + starter.title + " template.",
            plan: true,
            planText: (
              starter.prompt +
              "\nAdapt the example to these instructions: " +
              text
            ).slice(0, 3000),
          }
        : {
            reply: "Review this dashboard update.",
            private: Boolean(space && space.blocks.some((b) => b.items.length)),
            space: space || undefined,
          };
      await sql`INSERT INTO karigar_chats(owner_id,thread_id,turn_id,question,answer) VALUES(${owner},${threadId},${id},${text},${JSON.stringify(answer)}::jsonb)`;
      return json(
        present({ id, thread: threadId, question: text, answer }, []),
      );
    }
  }
  const summary = recent
    .slice(4)
    .filter((row) => !row.answer.private)
    .map((row) => row.question.slice(0, 70))
    .reverse()
    .join(" • ");
  const history = recent
    .slice(0, 8)
    .reverse()
    .map((row) => ({
      question: row.question,
      reply: row.answer.reply,
      pending: row.answer.pending,
      private: row.answer.private ?? false,
    }));
  if (!owner) return json({ error: "Sign in to chat." }, 401);
  if (!process.env.INTELLIGENCE_URL || !process.env.INTELLIGENCE_TOKEN)
    return json({ error: "Chat service unavailable." }, 503);
  const r = await fetch(new URL("/chat", process.env.INTELLIGENCE_URL), {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(49000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + process.env.INTELLIGENCE_TOKEN,
      "X-Actor": owner,
      "X-Guest": "false",
    },
    body: JSON.stringify({
      question: text,
      spoken: body.data.spoken,
      summary,
      episodes: episodes.map((row) => row.topic),
      records,
      automatic: enabled,
      signed_in: !!owner,
      history,
    }),
  }).catch(() => null);
  if (!r)
    return json({ error: "Chat service unavailable. Try again later." }, 503);
  if (!r.ok)
    return json(
      {
        error:
          r.status === 429
            ? "AI usage limit reached. Saved memory is still available."
            : r.status === 400
              ? "Remove passwords, codes or sensitive identifiers before sending."
              : "Chat service unavailable. Try again later.",
      },
      r.status,
    );
  const { facts, forget, savedReply, ...out } = decision.parse(await r.json());
  const id = randomUUID(),
    threadId = thread ?? randomUUID();
  const answer: Answer = {
    ...out,
    reply: out.reply || "Check your saved details in Profile.",
  };
  let refs = records;
  if (owner) {
    const changes =
      facts?.flatMap((f) => {
        const old = records.find(
          (r) => r.label.toLowerCase() === f.label.toLowerCase(),
        );
        return old && old.value !== f.value ? [{ old, f }] : [];
      }) ?? [];
    if (forget || changes.length) {
      const old = forget
        ? records.find((r) => r.id === forget)
        : changes[0].old;
      if (!old) return json({ error: "Memory changed. Please retry." }, 409);
      if (!forget && (facts?.length !== 1 || old.kind === "pdf" || !enabled)) {
        answer.reply =
          "No memories changed. Review conflicting details individually in Profile → Memory.";
      } else {
        const replacement = forget ? undefined : changes[0].f;
        answer.change = { id: old.id, version: old.version, replacement };
        if (replacement)
          answer.reply =
            "Replace your saved " +
            old.label +
            " with “" +
            replacement.value +
            "”?";
      }
      answer.private = true;
      await sql`INSERT INTO karigar_chats(owner_id,thread_id,turn_id,question,answer) VALUES(${owner},${threadId},${id},${text},${JSON.stringify(answer)}::jsonb)`;
    } else if (facts?.length && enabled) {
      const result = await sql`WITH added AS (
 INSERT INTO karigar_memory(owner_id,label,kind,value)
 SELECT ${owner}::uuid,f.label,f.kind,f.value FROM jsonb_to_recordset(${JSON.stringify(facts)}::jsonb) AS f(label text,kind text,value text)
 WHERE COALESCE((SELECT auto_memory FROM karigar_preferences WHERE owner_id=${owner}),true)
 ON CONFLICT DO NOTHING RETURNING id,label,kind,value
), summary AS (SELECT COALESCE(jsonb_agg(id),'[]'::jsonb) AS ids,COALESCE(jsonb_agg(jsonb_build_object('id',id)),'[]'::jsonb) AS hits,count(*) AS total FROM added)
INSERT INTO karigar_chats(owner_id,thread_id,turn_id,question,answer)
SELECT ${owner}::uuid,${threadId}::uuid,${id}::uuid,${text},(${JSON.stringify(answer)}::jsonb || jsonb_build_object('private',true,'added',ids,'hits',hits,'reply',CASE WHEN total=0 THEN 'Nothing changed. Check your existing details and memory settings in Profile.' WHEN total<${facts.length} THEN 'I saved the new details and left existing memories unchanged.' ELSE ${savedReply ?? "Saved to your personal memory."}::text END)) FROM summary RETURNING answer`;
      Object.assign(answer, result[0].answer);
      refs = await list(owner);
    } else {
      await sql`INSERT INTO karigar_chats(owner_id,thread_id,turn_id,question,answer) VALUES(${owner},${threadId},${id},${text},${JSON.stringify(answer)}::jsonb)`;
    }
  }
  return json(present({ id, thread: threadId, question: text, answer }, refs));
}
