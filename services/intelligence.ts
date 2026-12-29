import { ownerId, sqlClient } from "@/services/memory";
// Fast burst protection. FastAPI reserves every actual provider call in Neon.
const buckets = new Map<string, { until: number; count: number }>();
export async function authorize(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return 403;
  if (req.headers.get("sec-fetch-site") === "cross-site") return 403;
  const id = await ownerId();
  if (!id) return 401;
  const now = Date.now();
  for (const [k, v] of buckets) if (v.until <= now) buckets.delete(k);
  const current = buckets.get(id) ?? { until: now + 60000, count: 0 };
  buckets.set(id, current);
  return ++current.count > 24 ? 429 : 0;
}

// Keep the browser on the same origin. Never forward cookies or client-supplied service headers.
export async function forward(
  req: Request,
  route: "space-draft" | "plan" | "speak" | "transcribe" | "voice-ticket",
) {
  try {
    const denied = await authorize(req);
    if (denied) return new Response(null, { status: denied });
    const token = process.env.INTELLIGENCE_TOKEN;
    const base = process.env.INTELLIGENCE_URL;
    if (!token || !base) return new Response(null, { status: 503 });
    const size = Number(req.headers.get("content-length"));
    if (!size || size > 4000000) return new Response(null, { status: 413 });
    let body: BodyInit = await req.arrayBuffer();
    const user = await ownerId();
    if (!user) return new Response(null, { status: 401 });
    if (body.byteLength > 4000000) return new Response(null, { status: 413 });
    if (route === "plan") {
      const input = JSON.parse(new TextDecoder().decode(body));
      const preferences: Record<string, string> = {};
      {
        const sql = sqlClient();
        const rows =
          await sql`SELECT label,left(value,120) as value FROM karigar_memory WHERE owner_id=${user} AND COALESCE((SELECT auto_memory FROM karigar_preferences WHERE owner_id=${user}),true) AND kind='text' AND lower(label) IN ('work hours','wake up time','timezone','preference','goal')`;
        for (const row of rows)
          preferences[row.label.toLowerCase()] = row.value;
      }
      body = JSON.stringify({ ...input, preferences });
    }
    const upstream = await fetch(new URL("/" + route, base), {
      method: "POST",
      body,
      cache: "no-store",
      redirect: "error",
      headers: {
        authorization: "Bearer " + token,
        "x-actor": user,
        "x-guest": "false",
        "content-type":
          route === "transcribe"
            ? req.headers.get("content-type")!
            : "application/json",
      },
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(50000)]),
    });
    if (!upstream.ok)
      return new Response(null, {
        status: upstream.status === 401 ? 502 : upstream.status,
      });
    return new Response(upstream.body, {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": route === "speak" ? "audio/wav" : "application/json",
      },
    });
  } catch (e) {
    return new Response(null, {
      status: e instanceof Error && e.name === "TimeoutError" ? 504 : 503,
    });
  }
}
