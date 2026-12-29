"use client";
import { useEffect, useState } from "react";
import { BookUser, ChevronRight, MessageSquareText, Brain } from "lucide-react";
import Link from "next/link";
import { client } from "@/lib/auth/client";
import { loadChat, setAutomatic } from "@/lib/chat/api";
import { Account } from "@/app/today/components/Account";

import { Button } from "@/components/ui/button";
export default function Profile() {
  const [profile, set] = useState<{ name: string; email: string }>(),
    [auto, toggle] = useState(false),
    [busy, wait] = useState(true),
    [error, report] = useState("");
  useEffect(() => {
    Promise.all([client.getSession(), loadChat()])
      .then(([session, prefs]) => {
        set(session.data?.user);
        toggle(prefs.automatic);
      })
      .catch(() => report("Couldn’t load preferences."))
      .finally(() => wait(false));
  }, []);
  return (
    <main className="mobilePage profile">
      <h1>Profile</h1>
      {busy && !profile ? (
        <div className="person loadingPerson" role="status">
          <div className="shimmer" />
          <div>
            <span className="aiHidden">Loading profile</span>
            <span className="shimmer" />
            <span className="shimmer" />
          </div>
        </div>
      ) : (
        <div className="person">
          <div>{profile?.name[0]?.toUpperCase() || "K"}</div>
          <div>
            <h2>{profile?.name || "Guest"}</h2>
            <small>{profile?.email || "On this device"}</small>
          </div>
        </div>
      )}
      <Link href="/memory">
        <BookUser />
        Personal memory
        <ChevronRight />
      </Link>
      {profile && (
        <div className="pref">
          <Brain />
          <span>
            Remember details from chat
            <small>
              Save supported personal facts and profile links automatically.
              Personalize Sarvam replies and plans with saved preferences, hours
              and goals. Chat history is separate.
            </small>
          </span>
          <Button
            role="switch"
            aria-checked={auto}
            aria-label="Automatic memory"
            disabled={busy}
            onClick={async () => {
              wait(true);
              report("");
              try {
                toggle((await setAutomatic(!auto)).automatic);
              } catch {
                report("Couldn’t change this preference.");
              } finally {
                wait(false);
              }
            }}
          >
            {auto ? "On" : "Off"}
          </Button>
        </div>
      )}
      <Link href="/chat?history=1">
        <MessageSquareText />
        Chat history
        <ChevronRight />
      </Link>
      {error && <p role="alert">{error}</p>}
      {!busy && <Account email={profile?.email} />}
    </main>
  );
}
