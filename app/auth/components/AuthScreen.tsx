"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Brand } from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { client } from "@/lib/auth/client";
export function AuthScreen({ create }: { create: boolean }) {
  const [busy, setBusy] = useState(false),
    [visible, reveal] = useState(false),
    [message, report] = useState("");
  const [googlePending, setGooglePending] = useState(false);
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has("error")) {
      report("Google sign-in didn’t finish. Try again or use email.");
      history.replaceState(history.state, "", url.pathname);
    }
    const reset = () => setGooglePending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function googleSignIn() {
    if (busy || googlePending) return;
    setGooglePending(true);
    report("");
    try {
      const result = await client.signIn.social({
        provider: "google",
        callbackURL: location.origin + "/today",
        newUserCallbackURL: location.origin + "/onboarding",
        errorCallbackURL: location.origin + location.pathname + "?error=google",
      });
      if (!result.error && result.data?.url) return;
    } catch {
      // Keep the email form available when OAuth cannot start.
    }
    setGooglePending(false);
    report("Couldn’t start Google sign-in. Try again or use email.");
  }
  async function submit(data: FormData) {
    if (busy || googlePending) return;
    const email = String(data.get("email")).trim(),
      name = String(data.get("name")).trim(),
      password = String(data.get("password"));
    if (create && !name) {
      report("Enter your name.");
      return;
    }
    setBusy(true);
    report("");
    try {
      const result = create
        ? await client.signUp.email({ name, email, password })
        : await client.signIn.email({ email, password });
      if (result.error)
        report(
          result.error.message ||
            "Couldn’t sign in. Check your details and retry.",
        );
      else if (create && !result.data.token)
        report("Check your inbox to verify your email, then sign in.");
      else {
        location.replace(create ? "/onboarding" : "/today");
        return;
      }
    } catch {
      report("Couldn’t connect. Check your connection and try again.");
    }
    setBusy(false);
  }
  return (
    <main className="entry">
      <header>
        <Brand />
        <Link href="/#features">Watch the demo</Link>
      </header>
      <div className="entryBody">
        <form
          className="flow"
          onSubmit={(e) => {
            e.preventDefault();
            void submit(new FormData(e.currentTarget));
          }}
        >
          <h1>{create ? "Meet Genie" : "Welcome back"}</h1>
          <p>
            {create
              ? "Create an account to keep your plans in sync across devices."
              : "Sign in to pick up where you left off."}
          </p>
          <Button
            className="googleLogin"
            disabled={busy || googlePending}
            onClick={googleSignIn}
          >
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48">
              <path
                fill="#FFC107"
                d="M43.61 20H42V20H24v8h11.3A12 12 0 1 1 32 15l5.66-5.66A20 20 0 1 0 44 24c0-1.34-.13-2.68-.39-4Z"
              />
              <path
                fill="#FF3D00"
                d="M6.3 14.7l6.57 4.82A12 12 0 0 1 32 15l5.66-5.66A20 20 0 0 0 6.3 14.7Z"
              />
              <path
                fill="#4CAF50"
                d="M24 44a20 20 0 0 0 13.41-5.17l-6.19-5.24A12 12 0 0 1 12.84 28.4l-6.52 5.02A20 20 0 0 0 24 44Z"
              />
              <path
                fill="#1976D2"
                d="M43.61 20H24v8h11.3a12 12 0 0 1-4.08 5.59l6.19 5.24A20 20 0 0 0 44 24c0-1.34-.13-2.68-.39-4Z"
              />
            </svg>
            {googlePending ? "Opening Google…" : "Continue with Google"}
          </Button>
          <div className="emailDivider">or use email</div>
          {create && (
            <label>
              Name
              <input
                required
                name="name"
                maxLength={80}
                autoComplete="name"
                placeholder="Your name"
              />
            </label>
          )}
          <label>
            Email
            <input
              required
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>
          <label htmlFor="password">Password</label>
          <div className="password">
            <input
              required
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              minLength={create ? 8 : 1}
              autoComplete={create ? "new-password" : "current-password"}
              placeholder={
                create ? "At least 8 characters" : "Enter your password"
              }
            />
            <Button
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => reveal(!visible)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </Button>
          </div>
          {message && <p role="alert">{message}</p>}
          <Button
            className="primary"
            type="submit"
            disabled={busy || googlePending}
          >
            {busy ? "Please wait…" : create ? "Create account" : "Sign in"}
          </Button>
          <div className="alternate">
            {create ? "Already registered?" : "New to Karo?"}{" "}
            <Link href={create ? "/sign-in" : "/sign-up"}>
              {create ? "Sign in" : "Create an account"}
            </Link>
          </div>
        </form>
        <img
          className="scene"
          src="/genie.webp"
          width="1200"
          height="800"
          alt=""
        />
      </div>
    </main>
  );
}
