import { forward } from "@/services/intelligence";
export function POST(req: Request) {
  return forward(req, "space-draft");
}
