"use client";
import { useSpacesView } from "@/components/AppNav";
import { BudgetSummary } from "@/app/chat/components/BudgetSummary";
import { SpaceCard } from "@/app/chat/components/SpaceCard";
import {
  budgetSummaryRequest,
  dashboardDraft,
  type Space,
} from "@/lib/templates/model";
import { Spaces } from "./Spaces";
import Link from "next/link";
import {
  Wallet,
  BookUser,
  BookOpen,
  Timer,
  GraduationCap,
  ShoppingBag,
  NotebookPen,
  Sunset,
  TrainFront,
  BookMarked,
} from "lucide-react";
import { MemoryRow } from "@/app/memory/components/MemoryRow";
import { Account } from "@/app/today/components/Account";
import { templates, quickTemplate } from "@/constants/templates";
import { starters } from "@/constants/setup";
import { useState, useEffect } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Ellipsis,
  Mail,
  Mic,
  ArrowUp,
  Pause,
  AudioLines,
  ListFilter,
  Clock3,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/Sheet";
import { AgendaLoading } from "./components/AgendaLoading";
import { Hills } from "@/app/today/components/Hills";
import { useAgenda } from "@/app/today/hooks/useAgenda";
import { fit, dateKey, shift, time, type Task } from "@/app/today/models/task";
import { example } from "@/constants/demo";
import { useOpenVoice } from "@/components/GenieVoice";
import AILoader from "@/components/smoothui/ai-loader";
import { useBrief } from "@/app/today/hooks/useBrief";
export default function Today() {
  const a = useAgenda();
  const [balances, showBalances] = useState(false);
  const [widget, setWidget] = useState<Space>();
  const spacesView = useSpacesView();
  const openVoice = useOpenVoice();
  const [memoryMode, focusMemory] = useState(false);
  const audio = useBrief(a.day);
  const speaking = !!audio.state;
  const [panel, open] = useState(""),
    [input, type] = useState(""),
    [id, pick] = useState(""),
    [draft, edit] = useState("");
  useEffect(() => {
    if (!a.day) return;

    const params = new URLSearchParams(location.search);
    const added = params.get("added");
    if (added) {
      const target = document.getElementById("task-" + added);
      target?.scrollIntoView({ block: "center" });
      target?.classList.add("justAdded");
    }
    if (params.get("ask") === "memory") {
      focusMemory(true);
      open("Ask Genie");
      return;
    }
    const template = templates.find((t) => t.key === params.get("template"));
    if (template) {
      type(template.prompt);
      open("Ask Genie");
      return;
    }
    const key = params.get("starter");
    if (key !== null && starters[Number(key)]) {
      type(starters[Number(key)].prompt);
      open("Ask Genie");
    }
  }, [a.day]);
  if (!a.day) return <AgendaLoading spaces={spacesView} notice={a.notice} />;
  const { agenda, day, tasks } = a;
  const today = dateKey(),
    date = new Date(day + "T12:00"),
    pending = agenda.filter((t) => !t.done),
    drafts = pending.filter((t) => t.draft),
    task = tasks.find((t) => t.id === id);
  const greeting =
    day === today
      ? "Good " +
        (new Date().getHours() < 12
          ? "morning"
          : new Date().getHours() < 17
            ? "afternoon"
            : "evening") +
        (tasks.length >= 3 && a.user?.name
          ? ", " + a.user.name.split(" ")[0]
          : "")
      : day === shift(today, 1)
        ? "Tomorrow"
        : date.toLocaleDateString("en-US", { weekday: "long" });
  function close() {
    audio.stop();
    setWidget(undefined);
    showBalances(false);
    if (a.answer || memoryMode) type("");
    focusMemory(false);
    a.respond(null);
    const currentTurn = new URLSearchParams(location.search).get("turn");
    if (currentTurn) sessionStorage.removeItem("karigar-plan-" + currentTurn);
    if (/starter=|template=|ask=|turn=/.test(location.search))
      history.replaceState(null, "", "/today");
    open("");
    a.show([]);
    a.report("");
  }
  function detail(t: Task) {
    pick(t.id);
    edit(t.draft || "");
    open("Task details");
  }
  function voice() {
    audio.stop();
    openVoice(panel ? input : "");
  }
  function briefing() {
    void audio.play(pending);
  }
  const capture = "Ask Genie";
  function submitRequest() {
    if (memoryMode) return a.capture(input, "memory");
    if (budgetSummaryRequest(input)) return showBalances(true);
    const starter = quickTemplate(input);
    if (starter)
      return a.capture(
        (starter.prompt + "\nAdapt to: " + input).slice(0, 3000),
        "plan",
      );
    const draft = dashboardDraft(input, day);
    if (draft) return setWidget(draft);
    return a.capture(input, "auto");
  }
  return (
    <main className="dashboard" data-spaces={spacesView}>
      <header className="top">
        <div className="crumb">
          <img src="/star.svg" alt="" width="24" />
          Karo <ChevronRight size={14} />{" "}
          <span>
            {day === today
              ? "Today"
              : date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                })}
          </span>
        </div>
        <div className="memoryNav">
          <Button
            size="icon"
            aria-label="Settings"
            onClick={() => open("Settings")}
          >
            <Ellipsis />
          </Button>
        </div>
      </header>
      <div className="cover">
        <Hills />
      </div>
      <div className="document">
        <CalendarDays className="pageIcon" size={54} strokeWidth={1.65} />
        <h1>{greeting}</h1>
        {a.notice && (
          <p role="status" className="syncNotice">
            {a.notice}
          </p>
        )}
        <Button className="date" onClick={() => open("Schedule")}>
          {date.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
          <ChevronDown size={15} />
        </Button>

        <div className="bar">
          <Button onClick={() => open(capture)}>
            <img src="/star.svg" width="23" alt="" />
            Ask Genie anything…
          </Button>
          <Button
            className="mic"
            aria-label="Voice input"
            onClick={() => {
              voice();
            }}
          >
            <Mic size={21} />
          </Button>
        </div>

        <Spaces active={spacesView} agenda={a} key={a.user?.id} />
        <article>
          <Button
            size="icon"
            aria-label={speaking ? "Stop" : "Listen to brief"}
            onClick={briefing}
          >
            {speaking ? <Pause size={19} /> : <AudioLines size={21} />}
          </Button>
          <p>
            {pending.length ? (
              <>
                <strong>
                  {pending.length} task{pending.length === 1 ? "" : "s"}
                </strong>{" "}
                left
                {drafts.length ? (
                  <>
                    ,{" "}
                    <strong>
                      {drafts.length} draft{drafts.length === 1 ? "" : "s"}
                    </strong>{" "}
                    ready to review
                  </>
                ) : null}
                .
              </>
            ) : (
              "You’re all caught up."
            )}
            <Button className="listen" onClick={briefing}>
              {audio.state || "Listen to brief"}
            </Button>
          </p>
        </article>
        {audio.warning && !panel && (
          <small role="status">{audio.warning}</small>
        )}
        <div className="dailyProgress" aria-hidden="true">
          {agenda.map((t) => (
            <i className={t.done ? "complete" : ""} key={t.id} />
          ))}
        </div>
        <div className="dashTemplates">
          <h2>Quick templates</h2>
          <div>
            <Button
              onClick={() => {
                type("Create a budget tracker");
                setWidget(dashboardDraft("Create a budget tracker", day));
                open(capture);
              }}
            >
              <Wallet size={19} />
              Budget tracker
            </Button>
            {templates.map((template, i) => {
              const Icon = [
                BookOpen,
                Mail,
                ShoppingBag,
                Timer,
                GraduationCap,
                Sunset,
                NotebookPen,
                BookMarked,
                TrainFront,
              ][i];
              return (
                <Button
                  key={template.key}
                  onClick={() => {
                    type(template.prompt);
                    open(capture);
                  }}
                >
                  <Icon size={19} />
                  {template.title}
                </Button>
              );
            })}
          </div>
        </div>
        <header className="agenda">
          <h2>{day === today ? "Today’s plan" : "Day plan"}</h2>
          <small>
            {agenda.length - pending.length}/{agenda.length} done
          </small>
          <Button
            size="icon"
            aria-label="Adjust schedule"
            onClick={() => open("Schedule")}
          >
            <ListFilter size={20} />
          </Button>
        </header>
        {agenda.map((t) => (
          <div
            id={"task-" + t.id}
            className={"task " + (t.done ? "done" : "")}
            key={t.id}
          >
            <Checkbox
              checked={!!t.done}
              aria-label={(t.done ? "Undo " : "Complete ") + t.title}
              onCheckedChange={() => a.update({ ...t, done: !t.done })}
            />
            <Button className="details" onClick={() => detail(t)}>
              <span className="title">
                {t.title}
                {t.draft && !t.done && (
                  <span className="review">
                    <Mail size={14} />
                    Review draft
                  </span>
                )}
              </span>
              <span className="when">
                <time>{time(t.start)}</time>
                <small>{t.minutes} min</small>
              </span>
            </Button>
          </div>
        ))}
        {!agenda.length && (
          <Button className="action" onClick={() => open(capture)}>
            Plan this day
          </Button>
        )}
      </div>
      {panel && (
        <Sheet
          title={
            a.answer
              ? "Personal memory"
              : a.preview.length
                ? "Review plan"
                : panel
          }
          close={close}
        >
          {panel === capture &&
            (balances ? (
              <BudgetSummary />
            ) : widget ? (
              <>
                <SpaceCard draft={widget} />
                <Button onClick={() => setWidget(undefined)}>
                  Edit request
                </Button>
              </>
            ) : a.answer ? (
              <div className="answer">
                <p>{a.answer.message}</p>
                {a.answer.matches.map((entry) => (
                  <MemoryRow key={entry.id} entry={entry} />
                ))}
                <Link href={a.user ? "/memory" : "/sign-in"}>
                  {a.user ? "Manage memory" : "Sign in"}
                </Link>
                <Button
                  className="action"
                  onClick={() => {
                    a.respond(null);
                    type("");
                  }}
                >
                  Ask another question
                </Button>
                <Button
                  onClick={() => {
                    a.respond(null);
                    void a.capture(input, "plan");
                  }}
                >
                  Plan this as a task instead
                </Button>
              </div>
            ) : a.preview.length ? (
              <>
                <Button onClick={() => audio.play(a.preview, true)}>
                  <AudioLines size={18} />
                  {audio.state || "Listen to plan"}
                </Button>
                {audio.warning && <small role="status">{audio.warning}</small>}
                {a.preview.map((t) => (
                  <p key={t.id}>
                    {t.day} / {time(t.start)} / {t.title}
                    {t.draft && " / Draft"}
                  </p>
                ))}
                <Button
                  className="action"
                  onClick={() => {
                    a.save([...tasks, ...a.preview]);
                    a.select(a.preview[0].day);
                    type("");
                    close();
                  }}
                >
                  Add to schedule
                </Button>
                <Button
                  onClick={() => {
                    audio.stop();
                    a.show([]);
                  }}
                >
                  Edit request
                </Button>
              </>
            ) : (
              <>
                <p>
                  {memoryMode
                    ? "Search your saved links, notes and PDFs."
                    : "Plan your day, create a tracker or add an entry."}
                </p>
                <textarea
                  aria-label="Your request"
                  autoFocus
                  placeholder={
                    memoryMode
                      ? "What’s my GitHub link?"
                      : "Try “Create a budget tracker” or “Spent ₹250 on lunch”"
                  }
                  value={input}
                  onChange={(e) => type(e.target.value)}
                  maxLength={3000}
                />
                <header>
                  <Button
                    onClick={() =>
                      type(memoryMode ? "Show my saved links" : example)
                    }
                  >
                    Try an example
                  </Button>
                  <Button
                    aria-label="Dictate"
                    disabled={a.busy}
                    onClick={voice}
                  >
                    <Mic />
                  </Button>
                </header>
                {a.error && <p role="alert">{a.error}</p>}
                <Button
                  className="action"
                  disabled={a.busy || !input.trim()}
                  onClick={submitRequest}
                >
                  {a.busy ? (
                    <AILoader
                      label={
                        memoryMode ? "Genie is searching" : "Genie is working"
                      }
                    />
                  ) : memoryMode ? (
                    "Search memory"
                  ) : (
                    "Ask Genie"
                  )}
                  <ArrowUp size={18} />
                </Button>
                <Button
                  disabled={a.busy}
                  aria-pressed={memoryMode}
                  onClick={() => focusMemory(!memoryMode)}
                >
                  <BookUser size={18} />
                  {memoryMode ? "Back to assistant" : "Search only my memory"}
                </Button>
              </>
            ))}
          {panel === "Task details" && task && (
            <>
              <h3>{task.title}</h3>
              <p>
                {task.day} / {time(task.start)} to{" "}
                {time(task.start + task.minutes)}
              </p>
              {task.draft && (
                <>
                  <textarea
                    aria-label="Email draft"
                    value={draft}
                    onChange={(e) => edit(e.target.value)}
                  />
                  <Button
                    className="action"
                    disabled={!draft.trim()}
                    onClick={() => {
                      a.update({ ...task, draft });
                      location.href =
                        "mailto:?subject=" +
                        encodeURIComponent(task.title) +
                        "&body=" +
                        encodeURIComponent(draft);
                    }}
                  >
                    Approve & open email
                  </Button>
                  <small>Add a recipient and send in your mail app.</small>
                </>
              )}
              {(task.moves || 0) >= 2 && (
                <p>
                  Postponed twice already. Try spending five minutes on the
                  first step before moving it again.
                </p>
              )}
              <Button
                className="action"
                onClick={() => {
                  const moved = fit(
                    {
                      ...task,
                      day: shift(task.day < today ? today : task.day, 1),
                    },
                    tasks,
                  );
                  if (
                    !confirm(
                      "Move to " + moved.day + " at " + time(moved.start) + "?",
                    )
                  )
                    return;
                  a.update({ ...task, ...moved, moves: (task.moves || 0) + 1 });
                  close();
                }}
              >
                Move to tomorrow
              </Button>
              <Button
                onClick={() => {
                  if (!confirm("Remove this task?")) return;
                  a.save(tasks.filter((t) => t.id !== id));
                  close();
                }}
              >
                Remove task
              </Button>
            </>
          )}
          {panel === "Schedule" && (
            <>
              <header>
                <Button
                  aria-label="Previous day"
                  onClick={() => a.select(shift(day, -1))}
                >
                  <ChevronLeft />
                </Button>
                <input
                  aria-label="Plan date"
                  type="date"
                  value={day}
                  onChange={(e) => e.target.value && a.select(e.target.value)}
                />
                <Button
                  aria-label="Next day"
                  onClick={() => a.select(shift(day, 1))}
                >
                  <ChevronRight />
                </Button>
              </header>
              <Button className="action" onClick={close}>
                View {day}
              </Button>
              <Button
                onClick={() => {
                  a.select(today);
                  close();
                }}
              >
                Back to today
              </Button>
              <p>
                Running late? Shift unfinished tasks by one hour. Anything past
                11 pm rolls into the next day.
              </p>
              <Button
                disabled={!pending.length}
                onClick={() => {
                  if (!confirm("Shift all unfinished tasks by one hour?"))
                    return;
                  a.delay();
                  close();
                }}
              >
                <Clock3 size={18} /> Shift by one hour
              </Button>
            </>
          )}
          {panel === "Settings" && (
            <>
              <Link href="/profile" className="memoryLink">
                Open profile
              </Link>
              <Account email={a.user?.email} /> <h3>Install Karo</h3>
              <p>
                On iPhone, use Safari’s Share menu and choose Add to Home
                Screen. On Android, choose Install app or Add to Home screen in
                Chrome.
              </p>
              <p>
                Signed-in tasks are saved in Neon. Planning sends your request
                and upcoming tasks to the server and, if configured, Sarvam.
                Sarvam transcribes recordings you choose to send and reads task
                titles and times aloud. Voice playback requires Sarvam.
              </p>
              {tasks.some((t) => t.id.startsWith("demo")) && (
                <Button
                  onClick={() => {
                    if (!confirm("Remove all sample tasks?")) return;
                    a.save(tasks.filter((t) => !t.id.startsWith("demo")));
                    close();
                  }}
                >
                  Remove sample tasks
                </Button>
              )}
            </>
          )}
          {panel === "Daily brief" && (
            <>
              <p>Audio unavailable. {drafts.length} drafts ready for review.</p>
              {pending.map((t) => (
                <p key={t.id}>
                  {time(t.start)} / {t.title}
                </p>
              ))}
            </>
          )}
        </Sheet>
      )}
    </main>
  );
}
