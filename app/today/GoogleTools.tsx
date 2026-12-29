"use client";
import { GmailThreads, type Results } from "@/components/GmailThreads";
import Script from "next/script";
import { useState, useEffect } from "react";

import {
  client,
  requestGoogle,
  callGoogle,
  type Grant,
} from "@/lib/google-client";
const scopes = {
  Calendar: ["calendar.calendarlist.readonly", "calendar.events"],
  Sheets: ["spreadsheets"],
  Gmail: ["gmail.readonly", "gmail.drafts"],
};
type Service = keyof typeof scopes;
type Calendar = { id: string; summary: string };
type EventItem = {
  id: string;
  summary: string;

  start: { dateTime?: string; date?: string };
};
export default function GoogleTools() {
  const [service, choose] = useState<Service>("Calendar");
  const [open, toggle] = useState(false);
  const [ready, loaded] = useState(false);
  const [failed, fail] = useState(false);
  return (
    <details
      className="googleTools"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>Google Calendar, Sheets &amp; Gmail</summary>
      {open && (
        <>
          <div className="spScroll">
            {(Object.keys(scopes) as Service[]).map((k) => (
              <button
                key={k}
                aria-pressed={service === k}
                onClick={() => choose(k)}
              >
                {k}
              </button>
            ))}
          </div>
          {!client ? (
            <p>
              Google setup required. Add NEXT_PUBLIC_GOOGLE_MCP_CLIENT_ID to
              .env.local and restart Karo.
            </p>
          ) : (
            <>
              <Script
                src="https://accounts.google.com/gsi/client"
                onReady={() => loaded(true)}
                onError={() => fail(true)}
              />
              {failed ? (
                <p>
                  Google sign-in could not load. Check your connection and
                  reload.
                </p>
              ) : (
                <Panel key={service} service={service} ready={ready} />
              )}
            </>
          )}
        </>
      )}
    </details>
  );
}
function Panel({ service, ready }: { service: Service; ready: boolean }) {
  const [grant, setGrant] = useState<Grant>();
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const [calendars, setCalendars] = useState<Calendar[]>([]);
  const [selected, select] = useState("");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [url, setUrl] = useState("");
  const [grid, setGrid] = useState<string[][]>([]);
  const [cell, setCell] = useState("A1");
  const [value, setValue] = useState("");
  const [mail, setMail] = useState<NonNullable<Results["threads"]>>([]);
  const [to, setTo] = useState("");
  const [body, setBody] = useState("");
  const [draft, setDraft] = useState("");
  useEffect(() => {
    if (!grant) return;
    const timer = setTimeout(() => {
      setGrant(undefined);
      say("Session expired. Connect again.");
    }, grant.expires_in * 1000);
    return () => clearTimeout(timer);
  }, [grant]);
  function call<T>(name: string, args: Record<string, unknown>) {
    return callGoogle<T>(grant, () => setGrant(undefined), name, args);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true);
    say("");
    try {
      await action();
    } catch (e) {
      say(e instanceof Error ? e.message : "Unable to reach Google.");
    } finally {
      setBusy(false);
    }
  }
  function connect() {
    setBusy(true);
    say("");
    const error = () => {
      say("Could not connect. Check consent and popup settings.");
      setBusy(false);
    };
    requestGoogle(
      scopes[service],
      (g) => {
        setGrant(g);
        setRole("");
        setBusy(false);
        setCalendars([]);
        select("");
        setEvents([]);
        setMail([]);
        setGrid([]);
        setDraft("");
      },
      error,
    );
  }
  const [role, setRole] = useState("");
  const writable = ["writer", "owner", "writerWithoutPrivateAccess"].includes(
    role,
  );
  async function listCalendars() {
    const all: Calendar[] = [];
    let page = "";
    do {
      const result = await call<{
        calendars?: Calendar[];
        nextPageToken?: string;
      }>("list_calendars", page ? { pageToken: page } : {});
      all.push(...(result.calendars ?? []));
      page = result.nextPageToken || "";
    } while (page);
    setCalendars(all);
    select(all.find((c) => c.id === selected)?.id || all[0]?.id || "");
    setEvents([]);
    setRole("");
    say(
      all.length ? "Load events to check edit access." : "No calendars found.",
    );
  }
  async function refresh() {
    const result = await call<{ events?: EventItem[]; accessRole?: string }>(
      "list_events",
      {
        calendarId: selected,
        pageSize: 10,
        orderBy: "startTime",
        startTime: new Date().toISOString(),
      },
    );
    setEvents(result.events || []);
    setRole(result.accessRole || "");
    if (!result.events?.length) say("No upcoming events.");
  }
  const file = url
    .trim()
    .match(
      /^(?:https:\/\/docs\.google\.com\/spreadsheets\/d\/)?([\w-]+)(?:[/?#].*)?$/,
    )?.[1];
  async function read() {
    const data = await call<{ values?: string[][] }>("get_values", {
      spreadsheetId: file,
      range: "A1:F10",
    });
    setGrid((data.values || []).map((row) => row.map(String)));
    if (!data.values?.length) say("First tab is empty in A1:F10.");
  }
  async function inbox() {
    const data = await call<Results>("search_threads", {
      query: "in:inbox",
      pageSize: 5,
      view: "THREAD_VIEW_SUMMARY",
    });
    setMail(data.threads ?? []);
    if (!data.threads?.length) say("No inbox previews available.");
  }
  async function saveDraft() {
    const result = await call<{ id: string }>(
      draft ? "update_draft" : "create_draft",
      { ...(draft ? { draftId: draft } : {}), to: [to], subject: title, body },
    );
    setDraft(result.id);
    say("Saved to Gmail drafts. Nothing sent.");
  }
  return (
    <>
      <fieldset disabled={busy}>
        {!grant ? (
          <>
            <small>
              Session only. Switching tools or closing this panel clears access
              and unsaved edits.
            </small>
            <button className="spPrimary" disabled={!ready} onClick={connect}>
              Connect Google {service}
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                setGrant(undefined);
                say("");
                setTo("");
                setTitle("");
                setBody("");
                setUrl("");
                setValue("");
              }}
            >
              End {service} session
            </button>
            {service === "Calendar" ? (
              <>
                <button onClick={() => run(listCalendars)}>
                  Load calendars
                </button>
                {selected && (
                  <>
                    <select
                      aria-label="Calendar"
                      value={selected}
                      onChange={(e) => {
                        select(e.target.value);
                        setRole("");
                        setEvents([]);
                        say("");
                      }}
                    >
                      {calendars.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.summary}
                        </option>
                      ))}
                    </select>
                    <button onClick={() => run(refresh)}>
                      Show next 10 events
                    </button>
                    {events.map((e) => (
                      <div key={e.id}>
                        <strong>{e.summary || "Busy"}</strong>
                        <br />
                        {e.start.dateTime
                          ? new Date(e.start.dateTime).toLocaleString()
                          : e.start.date}
                        {writable && (
                          <button
                            onClick={() => {
                              const name = prompt(
                                "New event title",
                                e.summary,
                              )?.trim();
                              if (name && name !== e.summary)
                                run(async () => {
                                  await call("update_event", {
                                    calendarId: selected,
                                    eventId: e.id,
                                    summary: name,
                                  });
                                  setEvents(
                                    events.map((x) =>
                                      x.id === e.id
                                        ? { ...x, summary: name }
                                        : x,
                                    ),
                                  );
                                  say("Renamed. Refresh before editing again.");
                                });
                            }}
                          >
                            Rename
                          </button>
                        )}
                      </div>
                    ))}
                    {writable ? (
                      <>
                        <input
                          placeholder="Event title"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                        <label>
                          Start in local time
                          <input
                            type="datetime-local"
                            value={when}
                            onChange={(e) => setWhen(e.target.value)}
                          />
                        </label>
                        <button
                          className="spPrimary"
                          disabled={!when || !title.trim()}
                          onClick={() =>
                            run(async () => {
                              const start = new Date(when);
                              await call("create_event", {
                                calendarId: selected,
                                summary: title,
                                startTime: start.toISOString(),
                                endTime: new Date(
                                  +start + 3600000,
                                ).toISOString(),
                              });
                              setTitle("");
                              setWhen("");
                              setEvents([]);
                              say(
                                "Event created. Reload upcoming events to see changes.",
                              );
                            })
                          }
                        >
                          Create 1-hour event
                        </button>
                      </>
                    ) : (
                      <small>
                        {role
                          ? "Read-only calendar"
                          : "Load events to check edit access."}
                      </small>
                    )}
                  </>
                )}
              </>
            ) : service === "Sheets" ? (
              <>
                <input
                  placeholder="Google Sheets URL or ID"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    setGrid([]);
                    say("");
                  }}
                />
                <button disabled={!file} onClick={() => run(read)}>
                  Read first tab · A1:F10
                </button>
                <div style={{ overflowX: "auto" }}>
                  <table>
                    <tbody>
                      {grid.map((row, i) => (
                        <tr key={i}>
                          <th>{i + 1}</th>
                          {row.map((v, j) => (
                            <td key={j}>
                              <button
                                onClick={() => {
                                  setCell("ABCDEF"[j] + (i + 1));
                                  setValue(v);
                                }}
                              >
                                {v || "—"}
                              </button>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <label>
                  Cell on first tab
                  <input
                    value={cell}
                    onChange={(e) => setCell(e.target.value.toUpperCase())}
                  />
                </label>
                <input
                  placeholder="New text"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
                <button
                  className="spPrimary"
                  disabled={
                    !file || !value || !/^([A-F])([1-9]|10)$/.test(cell)
                  }
                  onClick={() => {
                    if (
                      confirm(
                        "Replace any value or formula in " +
                          cell +
                          " on the first tab with this text?",
                      )
                    )
                      run(async () => {
                        await call("update_values", {
                          spreadsheetId: file,
                          range: cell,
                          values: [[value]],
                        });
                        setGrid([]);
                        say("Cell saved. Read the tab again to refresh.");
                      });
                  }}
                >
                  Save cell
                </button>
              </>
            ) : (
              <>
                <button onClick={() => run(inbox)}>Load 5 inbox threads</button>
                <GmailThreads threads={mail} />
                <input
                  type="email"
                  placeholder="Recipient"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
                <input
                  placeholder="Subject"
                  maxLength={40}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <textarea
                  placeholder="Message"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
                <button
                  className="spPrimary"
                  disabled={
                    !/^[^\s@,<>]+@[^\s@,<>]+$/.test(to) || !title || !body
                  }
                  onClick={() => {
                    if (
                      !draft ||
                      confirm(
                        "Replace this Gmail draft, including any edits made outside Karo?",
                      )
                    )
                      run(saveDraft);
                  }}
                >
                  {draft ? "Update Gmail draft" : "Create Gmail draft"}
                </button>
                {draft && (
                  <button
                    onClick={() => {
                      setDraft("");
                      setBody("");
                      setTitle("");
                      setTo("");
                      say("");
                    }}
                  >
                    New draft
                  </button>
                )}
              </>
            )}
          </>
        )}
      </fieldset>
      <div role="status">{busy ? "Working…" : message}</div>
    </>
  );
}
