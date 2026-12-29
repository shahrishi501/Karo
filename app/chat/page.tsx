"use client";
import { useState, useEffect, useRef } from "react";
import { GenieVoice } from "@/components/GenieVoice";
import AILoader from "@/components/smoothui/ai-loader";
import AIConversation from "@/components/smoothui/ai-conversation";
import { GmailSearch } from "./components/GmailSearch";
import { BudgetSummary } from "./components/BudgetSummary";
import { SpaceCard } from "./components/SpaceCard";
import { PlanCard } from "@/app/chat/components/PlanCard";
import Link from "next/link";
import {
  ArrowUp,
  History,
  SquarePen,
  Trash2,
  Languages,
  Undo2,
} from "lucide-react";
import { useLiveVoice } from "@/app/chat/hooks/useLiveVoice";
import { Sheet } from "@/components/Sheet";
import { Button } from "@/components/ui/button";
import { MemoryRow } from "@/app/memory/components/MemoryRow";
import { suggestions } from "@/app/chat/models/prompts";
import { useChat } from "@/app/chat/hooks/useChat";
export default function Chat() {
  const c = useChat();
  const [panel, open] = useState("");
  const voice = useLiveVoice(c);
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (new URLSearchParams(location.search).has("history"))
      open("Chat history");
  }, []);
  useEffect(() => {
    if (voice.status && field.current)
      field.current.scrollTop = field.current.scrollHeight;
  }, [c.input, voice.status]);
  function draft(text: string) {
    c.type(text);
    field.current?.focus();
  }
  return (
    <main className="mobilePage chatRoom">
      <header className="appTop">
        <Button
          disabled={c.busy || !!voice.status}
          aria-label="Chat history"
          onClick={() => open("Chat history")}
        >
          <History size={22} />
        </Button>
        <strong>
          <img src="/star.svg" alt="" width={25} />
          Genie
        </strong>
        <Button
          disabled={c.busy || !!voice.status}
          aria-label="New chat"
          onClick={() => c.load()}
        >
          <SquarePen size={21} />
        </Button>
      </header>
      {!c.turns.length && !c.pending && (
        <div className="chatStart">
          <img src="/genie.webp" alt="" width="240" height="160" />
          <h1>What’s on your mind?</h1>
          <p>
            {c.busy ? (
              <AILoader label="Opening chat" />
            ) : c.signed ? (
              c.automatic ? (
                "I’ll remember details you share about yourself. You can undo a save or turn this off in Profile."
              ) : (
                "Automatic memory is off. Your conversations still appear in History."
              )
            ) : (
              "Sign in to keep conversations and remember personal details."
            )}
          </p>
          {!c.signed && !c.busy && <Link href="/sign-in">Sign in</Link>}
          {suggestions.map((s) => (
            <Button
              disabled={c.busy || !!voice.status}
              key={s}
              onClick={() => draft(s)}
            >
              {s}
            </Button>
          ))}
        </div>
      )}
      <AIConversation
        key={c.active || "new"}
        contentKey={c.turns.length + ":" + Boolean(c.pending) + ":" + c.error}
      >
        <div className="turns" role="log" aria-label="Conversation">
          {c.turns.map((t) => (
            <div key={t.id}>
              <p className="mine">{t.question}</p>
              <div className="theirs">
                <img src="/star.svg" alt="Genie" width="24" height="24" />
                <div>
                  {(!t.answer.plan || t.answer.private) && (
                    <p>{t.answer.reply}</p>
                  )}
                  {t.answer.confirmChange && (
                    <div>
                      <Button
                        disabled={c.busy || !!voice.status}
                        onClick={() => c.decide(t.id, true)}
                      >
                        Confirm
                      </Button>
                      <Button
                        disabled={c.busy || !!voice.status}
                        onClick={() => c.decide(t.id, false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  )}
                  {t.matches.map((m) => (
                    <div key={m.id}>
                      <MemoryRow entry={m} />
                      {t.answer.added?.includes(m.id) && (
                        <Button
                          disabled={c.busy || !!voice.status}
                          onClick={() => c.undo(m.id)}
                        >
                          <Undo2 size={15} />
                          Undo save
                        </Button>
                      )}
                    </div>
                  ))}
                  {t.answer.budgetSummary && <BudgetSummary />}
                  {t.answer.space && <SpaceCard draft={t.answer.space} />}
                  {t.answer.plan && (
                    <PlanCard
                      turn={t}
                      signed={c.signed}
                      initialError={t.planError}
                    />
                  )}
                  {t.answer.private && !t.answer.space && c.signed && (
                    <Link className="manage" href="/memory">
                      Manage memory
                    </Link>
                  )}
                </div>
              </div>
              {t.answer.gmailQuery && (
                <GmailSearch initial={t.answer.gmailQuery} />
              )}
            </div>
          ))}
          {c.pending && (
            <>
              <p className="mine">{c.pending}</p>
              <div className="theirs">
                <img src="/star.svg" alt="" width="24" height="24" />
                <AILoader
                  label={c.planning ? "Genie is planning" : "Genie is thinking"}
                  variant={c.planning ? "grid" : "dots"}
                />
              </div>
            </>
          )}
          {c.error && (
            <div role="alert">
              {c.error}
              {!c.signed && (
                <Button
                  disabled={c.busy}
                  onClick={() =>
                    c.load(
                      new URLSearchParams(location.search).get("thread") ||
                        undefined,
                    )
                  }
                >
                  Retry
                </Button>
              )}
            </div>
          )}
        </div>
      </AIConversation>
      <form
        className="composer liveComposer"
        onSubmit={(e) => {
          e.preventDefault();
          if (voice.status) voice.finish(true);
          else void c.send();
        }}
      >
        <GenieVoice
          disabled={c.busy || voice.status === "Finishing…"}
          listening={!!voice.status}
          onPress={() => (voice.status ? voice.finish() : voice.start())}
        />
        <span
          role="status"
          className={voice.error ? "voiceLine voiceError" : "voiceLine hearing"}
        >
          {voice.error ||
            voice.status ||
            (voice.translate ? "Translating voice to English" : "")}
        </span>
        <div className="messageField">
          <textarea
            ref={field}
            rows={1}
            maxLength={3000}
            aria-label="Message Genie"
            placeholder="Message Genie…"
            value={c.input}
            disabled={c.busy || !!voice.status}
            onChange={(e) => c.type(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                if (voice.status) voice.finish(true);
                else void c.send();
              }
            }}
          />
          <Button
            aria-label="Translate voice to English"
            title="Translate voice to English"
            aria-pressed={voice.translate}
            disabled={c.busy || !!voice.status}
            onClick={voice.toggle}
          >
            <Languages size={18} />
          </Button>
        </div>
        <Button
          type="submit"
          disabled={
            c.busy ||
            voice.status === "Finishing…" ||
            (!c.input.trim() && voice.status !== "Listening…")
          }
          aria-label="Send message"
        >
          <ArrowUp size={21} />
        </Button>
      </form>
      {panel && (
        <Sheet title={panel} close={() => open("")}>
          {panel === "Chat history" ? (
            <>
              {!c.threads.length && (
                <p>
                  {c.signed
                    ? "Your conversations will appear here."
                    : "Sign in to save conversations."}
                </p>
              )}
              {c.threads.map((t) => (
                <div className="threadRow" key={t.id}>
                  <Button
                    disabled={c.busy || !!voice.status}
                    onClick={() => {
                      open("");
                      void c.load(t.id);
                    }}
                  >
                    <span>
                      {t.title}
                      <small>{new Date(t.updated).toLocaleDateString()}</small>
                    </span>
                  </Button>
                  <Button
                    disabled={c.busy || !!voice.status}
                    aria-label={"Delete " + t.title}
                    onClick={() => c.erase(t.id)}
                  >
                    <Trash2 size={18} />
                  </Button>
                </div>
              ))}
            </>
          ) : null}
        </Sheet>
      )}
    </main>
  );
}
