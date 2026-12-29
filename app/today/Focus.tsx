import { useState, useEffect } from "react";
import { type Block, uid, type Entry } from "@/lib/templates/model";
import { dateKey, type Task } from "./models/task";
import { Stats } from "./Entries";
export type Clock = {
  id: string;
  end: number;
  left: number;
  total: number;
  round: number;
  rest: boolean;
  task: string;
  label: string;
};
export const format = (seconds: number) =>
  String(Math.floor(seconds / 60)).padStart(2, "0") +
  ":" +
  String(seconds % 60).padStart(2, "0");
export function useClock(owner: string) {
  const key = "karo-focus-" + owner;
  const [clock, set] = useState<Clock | null>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (!clock) {
      sessionStorage.removeItem(key);
      return;
    }
    const c = clock;
    function tick(pause = false) {
      const left = Math.max(0, Math.ceil((c.end - Date.now()) / 1000));
      const next = { ...c, left, end: pause || !left ? 0 : c.end };
      sessionStorage.setItem(key, JSON.stringify({ ...next, end: 0 }));
      set(next);
    }
    sessionStorage.setItem(key, JSON.stringify({ ...c, end: 0 }));
    if (!c.end) return;
    const hide = () => {
      if (document.hidden) tick(true);
    };
    const id = setInterval(() => tick(), 1000);
    document.addEventListener("visibilitychange", hide);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [clock, key]);
  return { clock, set };
}
export function Focus({
  block: b,
  clock,
  set,
  tasks,
  finish,
}: ReturnType<typeof useClock> & {
  block: Block;
  tasks: Task[];
  finish: (item: Entry, task: string) => void;
}) {
  const c = clock?.id === b.id ? clock : null;
  const [task, link] = useState("");
  const [label, name] = useState("");
  const left = c?.left ?? b.focus * 60;
  const total = c?.total ?? left;
  function start(rest = false, round = 1) {
    if (clock && !c && !confirm("Replace the current timer?")) return;
    const seconds =
      60 * (rest ? ((round - 1) % b.rounds === 0 ? b.long : b.rest) : b.focus);
    set({
      id: b.id,
      round,
      rest,
      total: seconds,
      left: seconds,
      end: Date.now() + seconds * 1000,
      task: c?.task ?? task,
      label:
        c?.label ||
        tasks.find((t) => t.id === task)?.title ||
        label.trim() ||
        "Focus",
    });
  }
  function record(completed: boolean, rest: boolean) {
    if (!c) return;
    finish(
      {
        title: c.label,
        id: uid(),
        day: dateKey(),
        value: c.total / 60,
        stage: 0,
        checks: [],
        done: true,
      },
      completed ? c.task : "",
    );
    if (rest) start(true, c.round + 1);
    else set(null);
  }
  return (
    <>
      {!c && (
        <>
          <select
            aria-label="Link today's task"
            value={task}
            onChange={(e) => link(e.target.value)}
          >
            <option value="">No linked task</option>
            {tasks
              .filter((t) => t.day === dateKey() && !t.done)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
          </select>
          {!task && (
            <input
              placeholder="What are you focusing on?"
              aria-label="Focus activity"
              value={label}
              maxLength={160}
              onChange={(e) => name(e.target.value)}
            />
          )}
        </>
      )}
      <div
        className="spRing"
        style={{
          background:
            "conic-gradient(var(--accent) " +
            (left / total) * 360 +
            "deg,var(--line) 0)",
        }}
      >
        <div>
          <small>
            {c?.rest
              ? "Break"
              : "Round " +
                ((((c?.round ?? 1) - 1) % b.rounds) + 1) +
                " of " +
                b.rounds}
          </small>
          <strong>{format(left)}</strong>
          <small>{c?.label || "Focus"}</small>
        </div>
      </div>
      <div className="spActions">
        {!c ? (
          <button className="spPrimary" onClick={() => start()}>
            Start focus
          </button>
        ) : left > 0 ? (
          <>
            <button
              className="spPrimary"
              onClick={() =>
                set({ ...c, end: c.end ? 0 : Date.now() + left * 1000 })
              }
            >
              {c.end ? "Pause" : "Resume"}
            </button>
            <button
              onClick={() => {
                if (confirm("Discard this unfinished interval?")) set(null);
              }}
            >
              Reset
            </button>
          </>
        ) : c.rest ? (
          <>
            <button className="spPrimary" onClick={() => start(false, c.round)}>
              Next round
            </button>
            <button onClick={() => set(null)}>Finish</button>
          </>
        ) : (
          <>
            <strong>Round complete</strong>
            {c.task && (
              <label>
                <input
                  type="checkbox"
                  checked={task === "done"}
                  onChange={(e) => link(e.target.checked ? "done" : "")}
                />{" "}
                Mark task complete
              </label>
            )}
            <div>
              {[5, 10, 15].map((m) => (
                <button
                  key={m}
                  disabled={c.total >= 86400 - m * 60}
                  onClick={() =>
                    set({
                      ...c,
                      left: m * 60,
                      total: c.total + m * 60,
                      end: Date.now() + m * 60000,
                    })
                  }
                >
                  +{m} min
                </button>
              ))}
            </div>
            <button
              className="spPrimary"
              onClick={() => {
                record(task === "done", true);
                link("");
              }}
            >
              Save & start break
            </button>
            <button
              onClick={() => {
                record(task === "done", false);
                link("");
              }}
            >
              Save & finish
            </button>
          </>
        )}
      </div>
      <Stats block={b} />
      {b.items.length > 0 && (
        <details>
          <summary>Session history</summary>
          {b.items.map((i) => (
            <p key={i.id}>
              {i.day} / {i.title} / {i.value} min
            </p>
          ))}
        </details>
      )}
    </>
  );
}
