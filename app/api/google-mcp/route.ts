import { ownerId, sameOrigin, json } from "@/services/memory";
import { z } from "zod";

const hosts = {
  list_calendars: "calendar",
  list_events: "calendar",
  create_event: "calendar",
  update_event: "calendar",
  get_values: "sheets",
  update_values: "sheets",
  search_threads: "gmail",
  create_draft: "gmail",
  update_draft: "gmail",
};
const request = z.object({
  name: z.enum(Object.keys(hosts) as (keyof typeof hosts)[]),
  arguments: z.record(z.string(), z.unknown()),
});
export async function POST(req: Request) {
  if (!sameOrigin(req) || !(await ownerId())) return json(null, 403);
  const token = req.headers.get("authorization");
  if (!token?.startsWith("Bearer ")) return json(null, 401);
  const input = request.safeParse(await req.json().catch(() => null));
  if (!input.success) return json(null, 400);
  const host = hosts[input.data.name];
  try {
    const response = await fetch(
      "https://" + host + "mcp.googleapis.com/mcp/v1",
      {
        method: "POST",
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(25000),
        headers: {
          Authorization: token,
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: input.data,
        }),
      },
    );
    if (!response.ok) return json(null, response.status);
    const stream = response.headers
      .get("content-type")
      ?.includes("text/event-stream");
    const frames = stream
      ? (await response.text())
          .split(/\r?\n\r?\n/)
          .map((s) =>
            s
              .split(/\r?\n/)
              .filter((l) => l.startsWith("data:"))
              .map((l) => l.slice(5))
              .join("\n"),
          )
          .filter(Boolean)
      : [await response.text()];
    for (const frame of frames) {
      const rpc = JSON.parse(frame);
      if (rpc.method === "elicitation/create") return json(null, 428);
      if (rpc.id !== 1) continue;
      if (rpc.error || rpc.result?.isError) return json(null, 422);
      const result = rpc.result;
      const data =
        result.structuredContent ??
        JSON.parse(
          result.content.find((v: { type: string }) => v.type === "text").text,
        );
      return json(host === "sheets" ? (data.content ?? data) : data);
    }
  } catch {
    return json(null, 502);
  }
  return json(null, 502);
}
