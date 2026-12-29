import { dateKey } from "@/app/today/models/task";
import { appFetch } from "@/lib/request";
import type { Task } from "@/app/today/models/task";
import type { ChatState, Turn } from "@/lib/chat/types";
async function call<T>(path = "", method = "GET", body?: unknown): Promise<T> {
  const r = await appFetch("/api/chat" + path, {
    method,
    cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw Error(data?.error || "Couldn’t reach Karo. Please retry.");
  return data;
}
export const loadChat = (id?: string) =>
  call<ChatState>(id ? "?thread=" + id : "");
export const sendChat = (text: string, thread?: string, spoken?: string) =>
  call<Turn>("", "POST", { text, thread, spoken, day: dateKey() });
export const deleteChat = (id: string) => call("?thread=" + id, "DELETE");
export const setAutomatic = (automatic: boolean) =>
  call<{ automatic: boolean }>("", "PATCH", { automatic });

export async function voiceTicket(translate: boolean) {
  const r = await appFetch("/api/assistant/live", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      language: "unknown",
      mode: translate ? "translate" : "transcribe",
    }),
  });
  if (!r.ok)
    throw new Error(
      r.status === 401
        ? "Sign in to use voice."
        : r.status === 429
          ? "Voice limit reached. Try again later."
          : "Voice is unavailable. You can still type.",
    );
  return (await r.json()).ticket as string;
}

export async function savePlan(id: string, items: Task[], revision?: number) {
  const r = await appFetch("/api/chat/plan", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, items, revision }),
  });
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "This plan or schedule changed. Reload to see the latest version."
        : "Couldn’t save this plan. Please retry.",
    );
}
