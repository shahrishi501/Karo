import { forward } from "@/services/intelligence";
import { sameOrigin } from "@/services/memory";
export function POST(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  return forward(req, "voice-ticket");
}
