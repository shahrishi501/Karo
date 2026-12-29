import { appFetch } from "@/lib/request";
import { LoadingRows } from "@/components/LoadingRows";
import GoogleTools from "./GoogleTools";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Heart,
  Layers,
  Leaf,
  Pin,
  Plus,
  Settings2,
  Timer,
  GripVertical,
  Check,
} from "lucide-react";
import {
  kinds,
  makeBlock,
  spaces,
  suggest,
  uid,
  type Space,
  totals,
  type Block,
  type Entry,
} from "@/lib/templates/model";
import type { useAgenda } from "./hooks/useAgenda";
import { Entries } from "./Entries";
import { Focus, format, useClock } from "./Focus";
import { z } from "zod";
import { dateKey } from "./models/task";
function summary(b: Block) {
  const rows = b.items;
  if (!rows.length) return "No entries yet";
  switch (b.kind) {
    case "Checklist":
    case "Task Manager":
    case "Routine":
    case "Habit Tracker":
      return (
        rows.filter((i) =>
          ["Routine", "Habit Tracker"].includes(b.kind)
            ? i.checks.includes(dateKey())
            : i.done,
        ).length +
        " of " +
        rows.length +
        " done"
      );
    case "Numerical Tracker":
      return rows[0].value.toLocaleString();
    case "Transaction Tracker":
      return "Balance " + totals(rows).balance.toLocaleString("en-IN");
    case "Time Tracker":
      return rows.reduce((sum, r) => sum + r.value, 0) + " min";
    case "Countdown":
      return (
        rows
          .map((i) => i.day)
          .sort()
          .find((day) => day >= dateKey()) || "All dates passed"
      );
    case "Goal Tracker":
      return rows[0].stage + " / " + rows[0].value;
    default:
      return rows.length === 1 ? "1 entry" : rows.length + " entries";
  }
}
const icons = [Layers, BookOpen, Leaf, Heart, Briefcase];
const colors = ["Blue", "Pine", "Plum", "Clay"];
function Badge({ s }: { s: Space }) {
  const Icon = icons[s.icon];
  return (
    <span className="spBadge" data-color={s.accent}>
      <Icon />
    </span>
  );
}
export function Spaces({
  active,
  agenda: a,
}: {
  active: boolean;
  agenda: ReturnType<typeof useAgenda>;
}) {
  const owner = a.user!.id,
    timer = useClock(owner);
  const [list, store] = useState<Space[]>([]),
    [ready, load] = useState(false),
    [error, report] = useState(""),
    [saving, busy] = useState(false);
  const [expanded, expand] = useState("");
  const revision = useRef(0),
    queue = useRef(Promise.resolve()),
    locked = useRef(false);
  const [id, select] = useState(""),
    [tab, show] = useState(""),
    [draft, edit] = useState<Space>(),
    [mode, set] = useState(""),
    [text, type] = useState(""),
    [query, search] = useState(""),
    [arrange, sort] = useState(false);
  const [samples, setSamples] = useState<Record<string, Entry[]>>({});
  const drag = useRef("");
  const [matching, wait] = useState(false),
    [hint, explain] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), [active, mode]);
  async function compose() {
    const controller = new AbortController();
    request.current = controller;
    wait(true);
    explain("");
    try {
      const r = await appFetch("/api/templates/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      if (!r.ok) throw Error();
      const data = z
        .object({
          name: z.string().trim().min(1).max(80),
          components: z.array(z.enum(kinds)).min(1),
          minutes: z.int().min(1).max(180),
        })
        .parse(await r.json());
      if (!controller.signal.aborted)
        begin(
          [...new Set(data.components)].map((k) => ({
            ...makeBlock(k),
            focus: data.minutes,
          })),
          data.name,
        );
    } catch {
      if (!controller.signal.aborted) {
        const blocks = suggest(text);
        explain(
          blocks.length
            ? "Genie unavailable. Review these local matches."
            : "Genie unavailable. Choose components below.",
        );
        begin(blocks, text.trim().slice(0, 80));
      }
    } finally {
      wait(false);
    }
  }
  const weekend = [0, 6].includes(new Date(a.day + "T12:00").getDay()) ? 1 : 0;
  useEffect(() => {
    let live = true;
    appFetch("/api/templates", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (data.owner !== owner) throw Error();
        if (live) {
          const loaded = spaces.parse(data.entries);
          store(loaded);
          const widget = new URLSearchParams(location.search).get("widget");
          if (widget) expand(widget);
          const target = new URLSearchParams(location.search).get("space");
          if (target && loaded.some((x) => x.id === target)) select(target);
          revision.current = data.revision;
          load(true);
        }
      })
      .catch(() => {
        if (live) report("Spaces unavailable. Reload to retry.");
      });
    return () => {
      live = false;
    };
  }, [owner]);
  useEffect(() => {
    if (active) window.scrollTo(0, 0);
  }, [active, mode, id]);
  function save(entries: Space[]) {
    if (locked.current) return;
    store(entries);
    busy(true);
    const job = queue.current
      .then(async () => {
        if (locked.current) return;
        const r = await appFetch("/api/templates", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ owner, entries, revision: revision.current }),
        });
        if (r.status === 409) {
          locked.current = true;
          throw Error("Spaces changed elsewhere. Reload before editing.");
        }
        if (!r.ok) throw Error("Could not save. Changes are only in memory.");
        revision.current = (await r.json()).revision;
        report("");
      })
      .catch((e) => report(e.message))
      .finally(() => {
        if (job === queue.current) busy(false);
      });
    queue.current = job;
  }
  const tempKey = "quick-timer-" + owner;
  const [temporary, keep] = useState<Space | undefined>(() => {
    try {
      return spaces.parse(
        JSON.parse(sessionStorage.getItem(tempKey) || "[]"),
      )[0];
    } catch {
      return undefined;
    }
  });
  useEffect(() => {
    if (temporary) sessionStorage.setItem(tempKey, JSON.stringify([temporary]));
    else sessionStorage.removeItem(tempKey);
  }, [temporary, tempKey]);
  const current = list.find((s) => s.id === id);
  const quick = temporary?.id === id;
  const s = draft || current || (quick ? temporary : undefined);
  const b = s?.blocks.find((x) => x.id === tab) || s?.blocks[0];
  function patch(block: Block) {
    save(
      list.map((x) => ({
        ...x,
        blocks: x.blocks.map((y) => (y.id === block.id ? block : y)),
      })),
    );
  }
  function launch(x: Space, t = "") {
    edit(undefined);
    set("");
    select(x.id);
    show(t);
    location.hash = "spaces";
  }
  function pin(block: Block, size: number) {
    const pins = [...block.pins] as Block["pins"];
    pins[weekend] = size;
    patch({ ...block, pins });
  }
  const pins = list
    .flatMap((x) =>
      x.blocks.filter((y) => y.pins[weekend]).map((y) => ({ x, y })),
    )
    .sort((p, q) => p.y.order[weekend] - q.y.order[weekend]);
  function move(from: string, to: string) {
    const ids = pins.map((p) => p.y.id);
    if (!ids.includes(from) || !ids.includes(to) || from === to) return;
    const target = ids.indexOf(to);
    ids.splice(ids.indexOf(from), 1);
    ids.splice(target, 0, from);
    save(
      list.map((x) => ({
        ...x,
        blocks: x.blocks.map((y) => {
          const order = [...y.order] as Block["order"];
          order[weekend] = ids.indexOf(y.id);
          return { ...y, order };
        }),
      })),
    );
  }
  function begin(blocks: Block[], name = "") {
    edit({ id: uid(), name, icon: 0, accent: 0, blocks });
    show("");
    set("edit");
  }
  function modify(part: Partial<Block>) {
    if (!draft || !b) return;
    edit({
      ...draft,
      blocks: draft.blocks.map((y) => (y.id === b.id ? { ...y, ...part } : y)),
    });
  }
  function record(i: Entry, task: string) {
    if (!b) return;
    if (quick && temporary)
      keep({ ...temporary, blocks: [{ ...b, items: [i, ...b.items] }] });
    else patch({ ...b, items: [i, ...b.items] });
    const now = new Date();
    a.save([
      ...a.tasks.map((t) => (t.id === task ? { ...t, done: true } : t)),
      {
        id: i.id,
        day: i.day,
        start: Math.max(0, now.getHours() * 60 + now.getMinutes() - i.value),
        minutes: i.value,
        title: "Focus / " + i.title,
        done: true,
      },
    ]);
  }
  const selected = pins.find((p) => p.y.id === expanded);
  useEffect(() => {
    if (!active && expanded && ready)
      document
        .getElementById("dashboard-widget")
        ?.scrollIntoView({ block: "nearest" });
  }, [expanded, active, ready]);
  const status = error ? (
    <p role="alert">
      {error}
      {(!ready || locked.current) && (
        <button onClick={() => location.reload()}>Reload Spaces</button>
      )}
      {ready && !locked.current && (
        <button onClick={() => save(list)}>Retry save</button>
      )}
    </p>
  ) : saving ? (
    <small role="status">Saving…</small>
  ) : null;
  const running = timer.clock;
  const runningSpace = [...list, ...(temporary ? [temporary] : [])].find((x) =>
    x.blocks.some((y) => y.id === running?.id),
  );
  if (!active)
    return (
      <div className="sp spToday">
        {status}
        {running && runningSpace && (
          <button
            className="spPrimary"
            onClick={() => launch(runningSpace, running.id)}
          >
            <Timer size={18} />
            {running.label} {format(running.left)}
          </button>
        )}
        {!!pins.length && (
          <>
            <div className="spLine">
              <strong className="spGrow">
                {weekend ? "Weekend" : "Weekday"} widgets
              </strong>
              <button onClick={() => sort(!arrange)}>
                {arrange ? "Done" : "Arrange"}
              </button>
            </div>
            <div className="spGrid">
              {pins.map(({ x, y }, index) => (
                <div
                  data-pin={y.id}
                  key={y.id}
                  data-color={x.accent}
                  className={"spTile size" + y.pins[weekend]}
                >
                  {arrange ? (
                    <>
                      <strong>
                        {x.name} / {y.kind}
                      </strong>
                      <div className="spLine">
                        <button
                          style={{ touchAction: "none" }}
                          aria-label="Drag widget"
                          onPointerDown={(e) => {
                            drag.current = y.id;
                            e.currentTarget.setPointerCapture(e.pointerId);
                          }}
                          onPointerUp={(e) =>
                            move(
                              drag.current,
                              document
                                .elementFromPoint(e.clientX, e.clientY)
                                ?.closest<HTMLElement>("[data-pin]")?.dataset
                                .pin || "",
                            )
                          }
                        >
                          <GripVertical />
                        </button>
                        <select
                          aria-label="Widget size"
                          value={y.pins[weekend]}
                          onChange={(e) => pin(y, Number(e.target.value))}
                        >
                          {["Remove", "Small", "Medium", "Large"].map(
                            (n, i) => (
                              <option key={n} value={i}>
                                {n}
                              </option>
                            ),
                          )}
                        </select>
                      </div>
                      <button
                        disabled={!index}
                        onClick={() => move(y.id, pins[index - 1].y.id)}
                      >
                        Move earlier
                      </button>
                    </>
                  ) : (
                    <button
                      aria-expanded={expanded === y.id}
                      onClick={() =>
                        y.kind === "Timer"
                          ? launch(x, y.id)
                          : expand(expanded === y.id ? "" : y.id)
                      }
                    >
                      <small>{x.name}</small>
                      <strong>{y.kind}</strong>
                      {y.kind === "Timer"
                        ? format(
                            running?.id === y.id ? running.left : y.focus * 60,
                          )
                        : summary(y)}
                      {y.pins[weekend] > 1 &&
                        y.items
                          .slice(0, y.pins[weekend] === 2 ? 1 : 3)
                          .map((i) => <small key={i.id}>{i.title}</small>)}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {selected && !arrange && selected.y.kind !== "Timer" && (
              <section
                id="dashboard-widget"
                className="dashboardWidget"
                data-color={selected.x.accent}
              >
                <div className="spLine">
                  <strong className="spGrow">{selected.x.name}</strong>
                  <button onClick={() => launch(selected.x, selected.y.id)}>
                    Open Space
                  </button>
                  <button onClick={() => expand("")}>Close</button>
                </div>
                <Entries
                  key={selected.y.id}
                  block={selected.y}
                  change={(items) => patch({ ...selected.y, items })}
                />
              </section>
            )}
          </>
        )}
      </div>
    );
  return (
    <div className="sp spPage" data-color={s?.accent ?? 0}>
      <div className="spLine">
        {(s || mode) && (
          <button
            aria-label="Back"
            onClick={() => {
              if (mode === "preview") {
                set("edit");
                return;
              }
              if (!mode) select("");
              set("");
              edit(undefined);
            }}
          >
            <ArrowLeft />
          </button>
        )}
        <span className="spGrow">
          {mode === "preview"
            ? "Preview"
            : mode === "edit"
              ? "Customize"
              : mode
                ? "New Space"
                : s
                  ? "My Spaces"
                  : "Karo"}
        </span>
        {!mode && ready && (
          <button
            aria-label={s ? "Customize" : "Create Space"}
            onClick={() => {
              if (s) {
                explain("");
                edit(s);
                set("edit");
              } else {
                type("");
                explain("");
                set("new");
              }
            }}
          >
            {s ? <Settings2 /> : <Plus />}
          </button>
        )}
      </div>
      {status}
      {mode === "edit" && hint && <p role="status">{hint}</p>}
      {!ready ? (
        !error && <LoadingRows label="Loading Spaces" />
      ) : mode === "new" ? (
        <>
          <h1>Create a Space</h1>
          <p>Describe what you want to track, or pick a starting point.</p>
          <textarea
            disabled={matching}
            placeholder="Study algebra for 25 minutes each day"
            value={text}
            maxLength={300}
            onChange={(e) => type(e.target.value)}
          />
          <button
            className="spPrimary"
            disabled={matching || !text.trim()}
            onClick={compose}
          >
            {matching ? "Creating draft…" : "Draft with Genie"}{" "}
            <ArrowRight size={18} />
          </button>
          <button onClick={() => begin([])}>
            <Plus size={18} />
            Start blank
          </button>
        </>
      ) : null}
      {ready && !s && !mode && (
        <>
          <h1>My Spaces</h1>
          {temporary && (
            <button onClick={() => launch(temporary)}>
              <Timer size={18} />
              Open temporary timer
            </button>
          )}
          {!list.length ? (
            <div className="spEmpty">
              <Layers size={54} />
              <h2>What would you like to start?</h2>
              <p>
                Keep a routine, organize a project or set aside time to focus.
              </p>
              <button
                className="spPrimary"
                onClick={() => {
                  type("");
                  explain("");
                  set("new");
                }}
              >
                <Plus size={18} />
                Create a Space
              </button>
            </div>
          ) : (
            <>
              <input
                type="search"
                placeholder="Search spaces"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
              {list
                .filter((x) =>
                  x.name.toLowerCase().includes(query.toLowerCase()),
                )
                .map((x) => (
                  <button
                    className="spRow"
                    key={x.id}
                    onClick={() => launch(x)}
                  >
                    <Badge s={x} />
                    <span className="spGrow">
                      {x.name}
                      <small>{x.blocks.map((y) => y.kind).join(", ")}</small>
                    </span>
                    <ArrowRight size={17} />
                  </button>
                ))}
            </>
          )}
        </>
      )}
      {s && (
        <>
          {mode === "edit" && draft ? (
            <>
              <label>
                Space name
                <input
                  value={draft.name}
                  maxLength={80}
                  onChange={(e) => edit({ ...draft, name: e.target.value })}
                />
              </label>
              <div className="spScroll">
                {icons.map((Icon, i) => (
                  <button
                    key={i}
                    aria-label={["Layers", "Book", "Leaf", "Heart", "Work"][i]}
                    aria-pressed={draft.icon === i}
                    onClick={() => edit({ ...draft, icon: i })}
                  >
                    <Icon size={21} />
                  </button>
                ))}
              </div>
              <div className="spScroll">
                {colors.map((c, i) => (
                  <button
                    key={c}
                    data-color={i}
                    aria-pressed={i === draft.accent}
                    onClick={() => edit({ ...draft, accent: i })}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <h1>
              <Badge s={s} />
              {s.name}
            </h1>
          )}
          {!mode && <GoogleTools key={s.id} />}
          <div className="spScroll">
            {s.blocks.map((y) => (
              <button
                key={y.id}
                aria-pressed={y.id === b?.id}
                onClick={() => {
                  show(y.id);
                }}
              >
                {y.kind}
              </button>
            ))}
          </div>
          {mode === "edit" && b ? (
            <>
              <strong>{b.kind}</strong>
              {b.kind === "Timer" &&
                (
                  [
                    ["focus", "Focus minutes"],
                    ["rest", "Break minutes"],
                    ["long", "Long break minutes"],
                    ["rounds", "Rounds"],
                  ] as const
                ).map(([key, title]) => (
                  <label className="spLine" key={key}>
                    {title}
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={b[key] || ""}
                      onChange={(e) =>
                        modify({ [key]: Number(e.target.value) })
                      }
                    />
                  </label>
                ))}
              {(["insights", "streaks"] as const).map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={b[key]}
                    onChange={() => modify({ [key]: !b[key] })}
                  />
                  {key === "insights"
                    ? "Activity insights"
                    : "Streak and contribution graph"}
                </label>
              ))}
              {!current?.blocks.some((x) => x.id === b.id) && (
                <button
                  onClick={() =>
                    edit({
                      ...s,
                      blocks: s.blocks.filter((y) => y.id !== b.id),
                    })
                  }
                >
                  Remove component
                </button>
              )}
            </>
          ) : (
            b && (
              <>
                {mode === "preview" ? (
                  <p>Preview only. Trial entries won’t be saved.</p>
                ) : quick ? (
                  <button
                    onClick={() => {
                      edit(s);
                      set("preview");
                    }}
                  >
                    Save as Space
                  </button>
                ) : (
                  <button onClick={() => pin(b, b.pins[weekend] ? 0 : 1)}>
                    <Pin size={16} />
                    {b.pins[weekend] ? "Unpin from" : "Pin to"}{" "}
                    {weekend ? "weekends" : "weekdays"}
                  </button>
                )}
                {b.kind === "Timer" ? (
                  mode === "preview" ? (
                    <div className="spRing">
                      <div>
                        <small>Round 1 of {b.rounds}</small>
                        <strong>{format(b.focus * 60)}</strong>
                        <small>{b.rest} min break</small>
                      </div>
                    </div>
                  ) : (
                    <Focus
                      key={b.id}
                      block={b}
                      {...timer}
                      tasks={a.tasks}
                      finish={record}
                    />
                  )
                ) : (
                  <Entries
                    key={b.id + mode}
                    block={
                      mode === "preview"
                        ? { ...b, items: samples[b.id] ?? b.items }
                        : b
                    }
                    change={(items) =>
                      mode === "preview"
                        ? setSamples((previous) => ({
                            ...previous,
                            [b.id]: items,
                          }))
                        : patch({ ...b, items })
                    }
                  />
                )}
              </>
            )
          )}
        </>
      )}
      {(mode === "new" || mode === "edit") && (
        <>
          <h2>{draft ? "Add components" : "Choose a template"}</h2>
          <div className="spGrid">
            {kinds.map((k) => {
              const added = draft?.blocks.some((y) => y.kind === k);
              return (
                <button
                  key={k}
                  disabled={added}
                  onClick={() => {
                    const y = makeBlock(k);
                    if (!draft) begin([y], k);
                    else {
                      edit({ ...draft, blocks: [...draft.blocks, y] });
                      show(y.id);
                      window.scrollTo(0, 0);
                    }
                  }}
                >
                  {added ? <Check size={16} /> : <Plus size={16} />}
                  {k}
                </button>
              );
            })}
          </div>
        </>
      )}
      {draft && (
        <div className="spFoot">
          {mode === "preview" &&
            !current &&
            draft.blocks.length === 1 &&
            b?.kind === "Timer" && (
              <button
                onClick={() => {
                  keep(draft);
                  launch(draft);
                }}
              >
                Use without saving
              </button>
            )}
          <button
            className="spPrimary"
            disabled={!spaces.safeParse([draft]).success || locked.current}
            onClick={() => {
              if (mode === "edit") {
                setSamples({});
                set("preview");
                return;
              }
              const next = {
                ...draft,
                name: draft.name.trim(),
                blocks: draft.blocks.map((y) => {
                  const live = current?.blocks.find((z) => z.id === y.id);
                  return live
                    ? {
                        ...y,
                        items: live.items,
                        pins: live.pins,
                        order: live.order,
                      }
                    : y;
                }),
              };
              save(
                current
                  ? list.map((x) => (x.id === id ? next : x))
                  : [next, ...list],
              );
              if (quick) keep(undefined);
              launch(next, b?.id);
            }}
          >
            {mode === "edit"
              ? "Preview Space"
              : current
                ? "Apply changes"
                : "Create Space"}
          </button>
        </div>
      )}
    </div>
  );
}
