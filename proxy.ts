import { auth } from "@/lib/auth/server";
import { NextResponse } from "next/server";

// Exchange Neon's OAuth verifier before the member layout checks the session.
export default auth?.middleware({ loginUrl: "/sign-in" }) ??
  (() => NextResponse.next());

export const config = {
  matcher: [
    {
      source: "/today",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
    {
      source: "/onboarding",
      has: [{ type: "query", key: "neon_auth_session_verifier" }],
    },
  ],
};
