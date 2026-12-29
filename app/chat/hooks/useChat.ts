import { propose } from "@/app/chat/hooks/usePlan";
import { useEffect, useRef, useState } from "react";
import { loadChat, sendChat, deleteChat } from "@/lib/chat/api";
import type { Turn, Thread } from "@/lib/chat/types";
import { removeMemory } from "@/lib/memory/api";
export function useChat() {
  const [turns, set] = useState<Turn[]>([]),
    [threads, history] = useState<Thread[]>([]),
    [active, select] = useState<string>(),
    [busy, wait] = useState(true),
    [error, report] = useState(""),
    [signed, identify] = useState(false),
    [automatic, auto] = useState(false),
    [input, type] = useState(""),
    [planning, setPlanning] = useState(false),
    [pending, show] = useState("");
  function url(id?: string) {
    window.history.replaceState(null, "", id ? "/chat?thread=" + id : "/chat");
  }
  const loadVersion = useRef(0);
  async function load(id?: string) {
    const version = ++loadVersion.current;
    wait(true);
    report("");
    try {
      const data = await loadChat(id);
      if (version !== loadVersion.current) return;
      identify(data.signedIn);
      auto(data.automatic);
      history(data.threads);
      const current = data.turns.length ? id : undefined;
      select(current);
      set(data.turns);
      const voice = new URLSearchParams(location.search).has("voice");
      type(voice ? sessionStorage.getItem("karigar-voice-prefix") || "" : "");
      sessionStorage.removeItem("karigar-voice-prefix");
      url(current);
    } catch {
      if (version === loadVersion.current)
        report("Couldn’t load chat. Check your connection and retry.");
    } finally {
      if (version === loadVersion.current) wait(false);
    }
  }
  useEffect(() => {
    void load(new URLSearchParams(location.search).get("thread") || undefined);
    return () => {
      loadVersion.current++;
    };
  }, []);
  async function send(message = input, spoken?: string) {
    const text = message.trim();
    if (!text || busy) return;
    report("");
    wait(true);
    show(text);
    type("");
    try {
      const turn = await sendChat(text, active, spoken);
      if (turn.answer.plan) {
        setPlanning(true);
        try {
          turn.answer.items = await propose(turn, signed);
        } catch (e) {
          turn.planError =
            (e as Error).message === "quota"
              ? "AI usage limit reached. Try later."
              : (e as Error).message;
        }
      }
      set((prev) => [...prev, turn]);
      if (turn.thread) {
        identify(true);
        select(turn.thread);
        url(turn.thread);
        history((prev) => [
          {
            id: turn.thread,
            title:
              prev.find((t) => t.id === turn.thread)?.title ||
              text.slice(0, 64),
            updated: new Date().toISOString(),
          },
          ...prev.filter((t) => t.id !== turn.thread),
        ]);
      }
    } catch (e) {
      report((e as Error).message);
      type(text);
    } finally {
      setPlanning(false);
      show("");
      wait(false);
    }
  }
  async function erase(id: string) {
    if (!confirm("Delete this chat? Saved memories are kept separately."))
      return;
    wait(true);
    try {
      await deleteChat(id);
      history((t) => t.filter((x) => x.id !== id));
      if (active === id) {
        set([]);
        select(undefined);
        url();
      }
    } catch {
      report("Couldn’t delete this conversation.");
    } finally {
      wait(false);
    }
  }
  async function decide(id: string, approve: boolean) {
    wait(true);
    try {
      const response = await fetch("/api/chat/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, approve }),
      });
      if (!response.ok) throw Error();
      await load(active);
    } catch {
      report(
        "Couldn’t confirm the change. Check your saved details and retry.",
      );
    } finally {
      wait(false);
    }
  }
  async function undo(id: string) {
    if (!confirm("Remove this saved memory?")) return;
    wait(true);
    try {
      await removeMemory(id);
      await load(active);
    } catch {
      report("Couldn’t remove that memory.");
    } finally {
      wait(false);
    }
  }
  return {
    input,
    type,
    busy,
    error,
    turns,
    threads,
    active,
    signed,
    automatic,
    pending,
    planning,
    load,
    send,
    erase,
    decide,
    undo,
  };
}
