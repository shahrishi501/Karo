import AILoader from "@/components/smoothui/ai-loader";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/Sheet";
import { CalendarCheck, Pencil, Trash2 } from "lucide-react";
import { time, type Task } from "@/app/today/models/task";
import type { Turn } from "@/lib/chat/types";
import { approve, propose } from "@/app/chat/hooks/usePlan";
import Link from "next/link";
export function PlanCard({
  turn,
  signed,
  initialError,
}: {
  turn: Turn;
  signed: boolean;
  initialError?: string;
}) {
  const [items, set] = useState(turn.answer.items || []),
    [edit, pick] = useState<Task>(),
    [error, report] = useState(initialError || ""),
    [busy, wait] = useState(false);
  async function submit() {
    wait(true);
    report("");
    try {
      if (items.length) await approve(turn.id, items, signed);
      else set(await propose(turn, signed));
    } catch (e) {
      report(
        (e as Error).message === "quota"
          ? "AI usage limit reached. Try again later."
          : (e as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  const approved = turn.answer.approved;
  return (
    <div className="planCard">
      <strong>
        <CalendarCheck size={18} />
        {approved
          ? "Added to schedule"
          : items.length
            ? "Proposed schedule"
            : "Plan preview unavailable"}
      </strong>
      {items.map((t) => (
        <div key={t.id} className="slot">
          <div>
            <small>
              {new Date(t.day + "T12:00").toLocaleDateString("en-IN", {
                month: "short",
                year: turn.answer.period ? "numeric" : undefined,
                day: "numeric",
              })}{" "}
              · {time(t.start)} · {t.minutes} min
            </small>
            <b>{t.title}</b>
            {t.draft && (
              <details>
                <summary>Message draft</summary>
                {t.draft}
              </details>
            )}
          </div>
          {!approved && (
            <Button
              aria-label={"Edit " + t.title}
              disabled={busy}
              onClick={() => pick(t)}
            >
              <Pencil size={16} />
            </Button>
          )}
        </div>
      ))}
      {error && <p role="alert">{error}</p>}
      {approved ? (
        <Link href={"/today?day=" + items[0]?.day}>View schedule</Link>
      ) : (
        <Button disabled={busy} className="action" onClick={submit}>
          {busy ? (
            <AILoader
              label={items.length ? "Saving plan" : "Genie is planning"}
            />
          ) : items.length ? (
            "Approve plan"
          ) : (
            "Generate plan"
          )}
        </Button>
      )}
      {edit && (
        <Sheet title="Edit time block" close={() => pick(undefined)}>
          <form
            className="entryForm"
            onSubmit={(e) => {
              e.preventDefault();
              set(items.map((t) => (t.id === edit.id ? edit : t)));
              pick(undefined);
              report("");
            }}
          >
            <label>
              Activity
              <input
                required
                maxLength={4000}
                value={edit.title}
                onChange={(e) => pick({ ...edit, title: e.target.value })}
              />
            </label>
            <label>
              Date
              <input
                type="date"
                required
                value={edit.day}
                onChange={(e) => pick({ ...edit, day: e.target.value })}
              />
            </label>
            <label>
              Start
              <input
                type="time"
                required
                value={Number.isFinite(edit.start) ? time(edit.start) : ""}
                onChange={(e) =>
                  pick({ ...edit, start: e.target.valueAsNumber / 60000 })
                }
              />
            </label>
            <label>
              Minutes
              <input
                type="number"
                required
                min={1}
                max={960}
                value={edit.minutes || ""}
                onChange={(e) =>
                  pick({ ...edit, minutes: Number(e.target.value) })
                }
              />
            </label>
            {edit.draft !== undefined && (
              <label>
                Message draft
                <textarea
                  maxLength={20000}
                  value={edit.draft}
                  onChange={(e) => pick({ ...edit, draft: e.target.value })}
                />
              </label>
            )}
            <Button className="action" type="submit">
              Save changes
            </Button>
            {items.length > 1 && (
              <Button
                onClick={() => {
                  set(items.filter((t) => t.id !== edit.id));
                  pick(undefined);
                }}
              >
                <Trash2 size={15} /> Remove activity
              </Button>
            )}
          </form>
        </Sheet>
      )}
    </div>
  );
}
