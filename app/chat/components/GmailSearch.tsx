"use client";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Mail, RefreshCw, SlidersHorizontal } from "lucide-react";
import {
  callGoogle,
  client,
  requestGoogle,
  type Grant,
} from "@/lib/google-client";
import { currentSearch } from "@/lib/chat/gmail";
import styles from "@/components/Gmail.module.css";
import { GmailThreads, type Results } from "@/components/GmailThreads";

export function GmailSearch({ initial }: { initial: string }) {
  const [query, edit] = useState(() => currentSearch(initial));
  const [grant, setGrant] = useState<Grant>();
  const [ready, loaded] = useState(false);
  const [editing, configure] = useState(false);
  const [busy, wait] = useState("");
  const [error, fail] = useState("");
  const [results, setResults] = useState<Results>();
  const [limit, expand] = useState(3);
  const alive = useRef(false);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  function clear() {
    setGrant(undefined);
    setResults(undefined);
    fail("");
    expand(3);
  }
  useEffect(() => {
    if (!grant) return;
    const timer = setTimeout(() => {
      clear();
      fail("Access expired. Connect Gmail again to search.");
    }, grant.expires_in * 1000);
    return () => clearTimeout(timer);
  }, [grant]);
  const threads = results?.threads ?? [];
  async function search(g: Grant, more: boolean) {
    if (!alive.current) return;
    wait("Searching Gmail…");
    try {
      const data = await callGoogle<Results>(g, clear, "search_threads", {
        query: query.trim(),
        pageSize: 10,
        view: "THREAD_VIEW_SUMMARY",
        ...(more ? { pageToken: results?.nextPageToken } : {}),
      });
      if (
        !data ||
        typeof data !== "object" ||
        (data.threads !== undefined && !Array.isArray(data.threads))
      )
        throw Error("Gmail returned an unexpected response. Try again.");
      const combined = more
        ? [...threads, ...(data.threads ?? [])]
        : data.threads || [];
      setResults({
        ...data,
        threads: Array.from(new Map(combined.map((t) => [t.id, t])).values()),
      });
      expand(more ? threads.length + 3 : 3);
      configure(false);
      if (!more)
        requestAnimationFrame(() =>
          panel.current?.scrollIntoView({ block: "start" }),
        );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Gmail search failed. Try again.");
    } finally {
      wait("");
    }
  }
  function submit(more = false) {
    if (busy || !query.trim()) return;
    fail("");
    if (grant) return void search(grant, more);
    wait("Waiting for Google…");
    requestGoogle(
      ["gmail.readonly"],
      (g) => {
        if (!alive.current) return;
        setGrant(g);
        void search(g, false);
      },
      () => {
        wait("");
        fail("Google didn’t grant access. Allow the popup and try again.");
      },
    );
  }
  if (!client) return <p>Google MCP sign-in isn’t configured.</p>;
  const remaining = threads.length - limit;
  return (
    <section
      ref={panel}
      className={styles.panel}
      aria-label="Gmail search"
      data-tool-results={results || editing ? "gmail" : undefined}
    >
      <Script
        src="https://accounts.google.com/gsi/client"
        onReady={() => loaded(true)}
        onError={() =>
          fail("Google couldn’t load. Check your connection and reload.")
        }
      />
      <div className={styles.header}>
        <Mail size={19} aria-hidden="true" />
        <strong>Gmail</strong>
        <span>{grant ? "Connected" : "Read only"}</span>
        <button
          type="button"
          disabled={!!busy}
          aria-expanded={editing}
          onClick={() => configure(!editing)}
        >
          <SlidersHorizontal size={15} />
          {editing ? "Close" : "Edit search"}
        </button>
      </div>
      {editing && (
        <label>
          Gmail search terms
          <textarea
            disabled={!!busy}
            value={query}
            onChange={(e) => {
              edit(e.target.value);
              setResults(undefined);
              fail("");
            }}
            rows={5}
          />
        </label>
      )}
      {!grant && (
        <small>
          Read-only access. Karo doesn’t save email previews to chat history or
          memory.
        </small>
      )}
      {error && <div role="alert">{error}</div>}
      {(!results || editing) && (
        <button
          type="button"
          className={styles.primary}
          disabled={!ready || !!busy || !query.trim()}
          onClick={() => submit()}
        >
          {busy || (grant ? "Search Gmail" : "Connect Gmail & search")}
        </button>
      )}
      {results && (
        <>
          <div role="status" className={styles.status}>
            {busy ||
              (threads.length
                ? "Showing " +
                  Math.min(limit, threads.length) +
                  (results.nextPageToken
                    ? " of " + threads.length + "+"
                    : " of " + threads.length) +
                  " conversations"
                : results.omittedContent
                  ? "Google withheld results. Check your permissions."
                  : "No matches. Edit the search to try different terms.")}
          </div>
          <GmailThreads threads={threads.slice(0, limit)} />
          {(remaining > 0 || results.nextPageToken) && (
            <button
              className={styles.more}
              disabled={!!busy}
              onClick={() => (remaining > 0 ? expand(limit + 3) : submit(true))}
            >
              <ChevronDown size={16} />{" "}
              {remaining > 0
                ? "Show " + Math.min(3, remaining) + " more"
                : "Load more from Gmail"}
            </button>
          )}
        </>
      )}
      {grant && (
        <div className={styles.footer}>
          {results && !editing && (
            <button disabled={!!busy} onClick={() => submit()}>
              <RefreshCw size={14} />
              Refresh
            </button>
          )}
          <button disabled={!!busy} onClick={clear}>
            End session
          </button>
        </div>
      )}
    </section>
  );
}
