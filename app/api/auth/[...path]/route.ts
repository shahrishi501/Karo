import { auth } from "@/lib/auth/server";
function unavailable() {
  return Response.json(
    { message: "Neon Auth is not configured." },
    { status: 503 },
  );
}
export const { GET, POST, PUT, DELETE, PATCH } = auth?.handler() ?? {
  GET: unavailable,
  POST: unavailable,
  PUT: unavailable,
  DELETE: unavailable,
  PATCH: unavailable,
};
