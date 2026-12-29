import { useState } from "react";
import { Check, Trash2, Plus } from "lucide-react";
import { type Block, type Entry, totals, uid } from "@/lib/templates/model";
import { dateKey, shift } from "./models/task";
export function Stats({ block }: { block: Block }) {
  const dates = new Set(
    block.items.flatMap((i) =>
      ["Habit Tracker", "Routine"].includes(block.kind) ? i.checks : [i.day],
    ),
  );
  let streak = 0;
  for (let d = dateKey(); dates.has(d); d = shift(d, -1)) streak++;
  return (
    <>
      {block.insights && (
        <p>
          {block.items.length} entries across {dates.size} active days
        </p>
      )}
      {block.streaks && (
        <div>
          <strong>{streak} day streak</strong>
          <div className="spHeat">
            {Array.from({ length: 84 }, (_, i) => {
              const day = dateKey(new Date(), i - 83);
              return <i key={day} title={day} data-on={dates.has(day)} />;
            })}
          </div>
        </div>
      )}
    </>
  );
}
export function Entries({
  block: b,
  change,
}: {
  block: Block;
  change: (items: Entry[]) => void;
}) {
  const [listView, setListView] = useState(false);
  const k = b.kind,
    today = dateKey(),
    [day, setDay] = useState(today);
  const number = [
    "Numerical Tracker",
    "Transaction Tracker",
    "Time Tracker",
    "Goal Tracker",
  ].includes(k);
  const date = [
    "Planner",
    "Timeline",
    "Countdown",
    "Task Manager",
    "Journal",
    "Transaction Tracker",
    "Time Tracker",
    "Numerical Tracker",
  ].includes(k);
  const check = [
    "Task Manager",
    "Checklist",
    "Habit Tracker",
    "Routine",
    "Planner",
    "Timeline",
  ].includes(k);
  const daily = k === "Habit Tracker" || k === "Routine",
    goal = k === "Goal Tracker",
    board = k === "Kanban Board";
  const money = k === "Transaction Tracker";
  const { income, expenses, balance } = totals(money ? b.items : []);
  const amount = (n: number) =>
    n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const label = goal
    ? "Target"
    : k === "Time Tracker"
      ? "Minutes"
      : k === "Transaction Tracker"
        ? "Amount"
        : "Value";
  const ordered = ["Countdown", "Timeline", "Planner"].includes(k)
    ? [...b.items].sort((a, c) => a.day.localeCompare(c.day))
    : b.items;
  const done = (i: Entry) => (daily ? i.checks.includes(today) : i.done);
  function update(i: Entry, patch: Partial<Entry>) {
    change(b.items.map((x) => (x.id === i.id ? { ...x, ...patch } : x)));
  }
  const row = (i: Entry) => (
    <div className="spLine" key={i.id}>
      {check && (
        <button
          aria-label={"Complete " + i.title}
          aria-pressed={done(i)}
          onClick={() =>
            update(
              i,
              daily
                ? {
                    checks: done(i)
                      ? i.checks.filter((d) => d !== today)
                      : [...i.checks, today],
                  }
                : { done: !i.done },
            )
          }
        >
          <span className="spCheck">{done(i) && <Check size={16} />}</span>
        </button>
      )}
      <div className="spGrow">
        {i.title}
        {date && (
          <small>
            {i.day}
            {k === "Countdown" &&
              " / " +
                (Date.parse(i.day) - Date.parse(today)) / 86400000 +
                " days"}
          </small>
        )}
        {goal && (
          <>
            <progress value={i.stage} max={i.value} />
            <button
              disabled={i.stage >= i.value}
              onClick={() => update(i, { stage: i.stage + 1 })}
            >
              +1 ({i.stage}/{i.value})
            </button>
          </>
        )}
        {board && (
          <select
            aria-label="Status"
            value={i.stage}
            onChange={(e) => update(i, { stage: Number(e.target.value) })}
          >
            {["To do", "In progress", "Done"].map((name, n) => (
              <option key={name} value={n}>
                {name}
              </option>
            ))}
          </select>
        )}
      </div>
      {number && !goal && <strong>{i.value}</strong>}
      <button
        aria-label={"Delete " + i.title}
        onClick={() => {
          if (confirm("Delete this entry?"))
            change(b.items.filter((x) => x.id !== i.id));
        }}
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
  return (
    <>
      {check && b.items.length > 0 && (
        <p>
          {b.items.filter(done).length} of {b.items.length} complete
        </p>
      )}
      {money && (
        <dl className="budgetSummary">
          <div>
            <dt>Income</dt>
            <dd>{amount(income)}</dd>
          </div>
          <div>
            <dt>Expenses</dt>
            <dd>{amount(expenses)}</dd>
          </div>
          <div>
            <dt>Balance</dt>
            <dd>{amount(balance)}</dd>
          </div>
        </dl>
      )}
      {number && !goal && !money && b.items.length > 0 && (
        <p>
          {k === "Numerical Tracker" ? "Latest" : "Total"}{" "}
          <strong>
            {(k === "Numerical Tracker"
              ? b.items[0].value
              : b.items.reduce((n, x) => n + x.value, 0)
            ).toLocaleString()}{" "}
            {k === "Time Tracker" ? "min" : ""}
          </strong>
        </p>
      )}
      <form
        className="spForm"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            data = new FormData(form),
            title = String(data.get("title")).trim();
          if (!title) return;
          const item = {
            id: uid(),
            title,
            value:
              Number(data.get("value")) *
              (money && data.get("direction") === "expense" ? -1 : 1),
            day,
            stage: 0,
            checks: [],
            done: false,
          };
          change(k === "Routine" ? [...b.items, item] : [item, ...b.items]);
          form.reset();
          setDay(today);
        }}
      >
        {["Notes", "Journal", "Database"].includes(k) ? (
          <textarea
            required
            maxLength={5000}
            name="title"
            aria-label="Entry"
            placeholder="Write an entry…"
          />
        ) : (
          <input
            required
            maxLength={200}
            aria-label="Item"
            name="title"
            placeholder={daily ? "Activity" : "Add an item"}
          />
        )}
        {money && (
          <select name="direction" aria-label="Transaction type">
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
        )}
        {number && (
          <input
            name="value"
            type="number"
            step={money ? "0.01" : "any"}
            min={money || goal || k === "Time Tracker" ? 0.01 : undefined}
            required
            placeholder={label}
            aria-label={label}
          />
        )}
        {date && (
          <input
            type="date"
            aria-label="Date"
            required
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        )}
        <button className="spPrimary">
          <Plus size={17} />
          Add
        </button>
      </form>
      {(board || k === "Collection") && (
        <div role="group" aria-label="Record layout" className="spScroll">
          <button aria-pressed={!listView} onClick={() => setListView(false)}>
            {board ? "Board" : "Grid"}
          </button>
          <button aria-pressed={listView} onClick={() => setListView(true)}>
            List
          </button>
        </div>
      )}
      {board && !listView ? (
        <div className="spBoard">
          {["To do", "In progress", "Done"].map((stage, n) => (
            <div key={stage}>
              <strong>{stage}</strong>
              {ordered.filter((i) => i.stage === n).map(row)}
            </div>
          ))}
        </div>
      ) : (
        <div className={k === "Collection" && !listView ? "spGrid" : ""}>
          {ordered.map(row)}
        </div>
      )}
      <Stats block={b} />
    </>
  );
}
