import { appFetch } from "@/lib/request";
import type { Memory, Recall } from "@/lib/memory/types";
export class MemoryError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function request<T>(path = "", init?: RequestInit): Promise<T> {
  const r = await appFetch("/api/memory" + path, {
    cache: "no-store",
    ...init,
  });
  const data = await r.json();
  if (!r.ok)
    throw new MemoryError(data.error || "Couldn’t access memory.", r.status);
  return data;
}
export const readMemory = () => request<Memory[]>();
export const saveMemory = (body: FormData) =>
  request<{ id: string }>("", { method: "POST", body });
export const removeMemory = (id: string) =>
  request("/" + id, { method: "DELETE" });
export const recall = (question: string, explicit = false) =>
  request<Recall | null>("/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question, explicit }),
  });
