import { appFetch } from "@/lib/request";
import type { Plan, RequestData } from "@/lib/assistant/types";

export async function plan(data: RequestData): Promise<Plan> {
  const res = await appFetch("/api/assistant", {
    headers: { "Content-Type": "application/json" },
    method: "POST",
    body: JSON.stringify(data),
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "quota"
        : res.status === 422 && data.period
          ? "Genie couldn’t fill every checkpoint. Try generating the plan again."
          : "Planning service unavailable. Try again later.",
    );
  return res.json();
}
export async function transcribe(
  recording: Blob,
  language: string,
  signal: AbortSignal,
): Promise<string> {
  const body = new FormData();
  body.set("file", recording, "clip." + recording.type.split("/")[1]);
  body.set("language", language);
  const r = await fetch("/api/assistant/voice", {
    method: "POST",
    body,
    signal,
  });
  if (!r.ok)
    throw Error(
      r.status === 401
        ? "Sign in to use voice capture."
        : r.status === 422
          ? "No speech detected. Try speaking closer to the microphone."
          : r.status === 429
            ? "Voice usage limit reached. Try again later."
            : "Couldn’t transcribe. Try a shorter recording or type your request.",
    );
  return (await r.json()).transcript;
}
export async function narrate(
  text: string,
  language: string,
  signal: AbortSignal,
) {
  const r = await fetch("/api/assistant/voice", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
    signal,
  });
  if (!r.ok) throw Error();
  return r.blob();
}
