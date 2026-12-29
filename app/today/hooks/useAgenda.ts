import { recall } from "@/lib/memory/api";
import type { Recall } from "@/lib/memory/types";
import { client } from "@/lib/auth/client";
import { readAgenda, writeAgenda } from "@/lib/today/api";
import { useEffect, useState, useRef } from "react";

import { plan } from "@/lib/assistant/api";
import { dateKey, fit, type Task } from "@/app/today/models/task";
export function useAgenda() {
  const [answer, respond] = useState<Recall | null>(null);
  const [tasks, set] = useState<Task[]>([]),
    [day, select] = useState(""),
    [busy, loading] = useState(false),
    [error, report] = useState(""),
    [preview, show] = useState<Task[]>([]);
  const [user, identify] = useState<{
      id: string;
      email: string;
      name: string;
    }>(),
    [notice, notify] = useState("");
  const revision = useRef(0),
    queue = useRef(Promise.resolve());
  useEffect(() => {
    const today = dateKey();
    const requested = new URLSearchParams(location.search).get("day") || "";
    const selected =
      /^\d{4}-\d{2}-\d{2}$/.test(requested) &&
      Number.isFinite(Date.parse(requested))
        ? requested
        : today;
    let active = true;
    async function load() {
      try {
        const session = await client.getSession();
        if (session.error) throw Error();
        if (session.data?.user) {
          const data = await readAgenda();
          if (!active) return;
          if (data.owner !== session.data.user.id) throw Error();
          notify("");
          identify(session.data.user);
          revision.current = data.revision;
          set(data.tasks);
          select(selected);
          return;
        }
        if (active) location.replace("/#features");
      } catch {
        if (active) notify("Agenda service unavailable. Reload to retry.");
      }
    }
    const timeout = window.setTimeout(() => {
      if (active) notify("Check your connection and retry.");
    }, 20000);
    void load().finally(() => window.clearTimeout(timeout));
    if (process.env.NODE_ENV === "production")
      navigator.serviceWorker
        ?.register("/sw.js")
        .then(async () => {
          if (!navigator.serviceWorker.controller) {
            await navigator.serviceWorker.ready;
            if (active) location.reload();
          }
        })
        .catch(() => {
          /* Online use still works without a service worker. */
        });
    return () => {
      window.clearTimeout(timeout);
      active = false;
    };
  }, []);
  function save(list: Task[]) {
    if (user) {
      notify("Saving…");
      const job = queue.current
        .then(async () => {
          revision.current = await writeAgenda({
            owner: user.id,
            revision: revision.current,
            tasks: list,
          });
          if (queue.current === job) notify("");
        })
        .catch((e: Error) => notify(e.message));
      queue.current = job;
    } else return;
    set(list);
  }
  function update(task: Task) {
    save(tasks.map((t) => (t.id === task.id ? task : t)));
  }
  async function capture(
    text: string,
    modeChoice: "auto" | "memory" | "plan" = "auto",
  ) {
    loading(true);
    report("");
    try {
      if (modeChoice !== "plan") {
        const response = await recall(text, modeChoice === "memory");
        if (response) {
          respond(response);
          return;
        }
      }
      const result = await plan({
        text,
        day,
        context: tasks
          .filter((t) => t.day >= day && !t.done)
          .slice(0, 40)
          .map(({ title, day, start, minutes, moves }) => ({
            moves,
            title,
            day,
            start,
            minutes,
          })),
      });
      if (!result.items.length) throw Error();
      const list: Task[] = [];
      for (const item of result.items) {
        const slot = fit(item, [...tasks, ...list]);
        if (result.period && !slot.day.startsWith(result.period)) {
          report(
            "A task would fall outside the requested period. Try a shorter plan.",
          );
          return;
        }
        list.push({ ...slot, id: crypto.randomUUID() });
      }
      show(
        list.sort((a, b) => a.day.localeCompare(b.day) || a.start - b.start),
      );
    } catch (e) {
      report(
        e instanceof Error && e.message === "quota"
          ? "AI usage limit reached. Try again later."
          : "Couldn’t complete your request. Check your connection and try again.",
      );
    } finally {
      loading(false);
    }
  }
  const agenda = tasks
    .filter((t) => t.day === day)
    .sort((a, b) => a.start - b.start);
  function delay() {
    const rest = tasks.filter((t) => t.day !== day || t.done);
    for (const task of agenda.filter((t) => !t.done))
      rest.push({ ...task, ...fit({ ...task, start: task.start + 60 }, rest) });
    save(rest);
  }
  return {
    user,
    notice,
    answer,
    respond,
    tasks,
    day,
    select,
    busy,
    error,
    report,

    preview,
    show,
    save,
    update,
    capture,
    agenda,
    delay,
  };
}
