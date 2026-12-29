import { appFetch } from "@/lib/request";
import type { Agenda } from "@/lib/today/types";
export async function readAgenda(): Promise<Agenda> {
  const r = await appFetch("/api/today", { cache: "no-store" });
  if (!r.ok) throw Error("Unable to load agenda");
  return r.json();
}
export async function writeAgenda(data: Agenda): Promise<number> {
  const r = await appFetch("/api/today", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!r.ok)
    throw Error(
      r.status === 409
        ? "Agenda changed elsewhere. Reload to see the latest version."
        : "Couldn’t save your changes. Check your connection.",
    );
  return (await r.json()).revision;
}
