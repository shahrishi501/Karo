import { forward } from "@/services/intelligence";
export function POST(req: Request) {
  return forward(
    req,
    req.headers.get("content-type")?.startsWith("multipart/form-data")
      ? "transcribe"
      : "speak",
  );
}
