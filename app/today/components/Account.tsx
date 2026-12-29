import Link from "next/link";
import { useState } from "react";
import { client } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
export function Account({ email }: { email?: string }) {
  const [error, set] = useState(false);
  return (
    <div className="account">
      <h3>Account</h3>
      {email ? (
        <>
          <p>{email}</p>
          <Button
            onClick={async () => {
              try {
                const r = await client.signOut();
                if (!r.error) {
                  location.replace("/");
                  return;
                }
              } catch {}
              set(true);
            }}
          >
            Sign out
          </Button>
          {error && <p role="alert">Couldn’t sign out. Try again.</p>}
        </>
      ) : (
        <>
          <Link href="/sign-in">Sign in</Link>
          <Link href="/sign-up">Create an account</Link>
        </>
      )}
      <Link href="/onboarding">Set up Karo</Link>
    </div>
  );
}
