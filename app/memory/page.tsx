"use client";
import { LoadingRows } from "@/components/LoadingRows";
import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, Plus, BookUser, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/Sheet";
import { MemoryRow } from "@/app/memory/components/MemoryRow";
import { useMemory } from "@/app/memory/hooks/useMemory";
import { presets } from "@/app/memory/models/entry";
import type { MemoryKind } from "@/lib/memory/types";
export default function MemoryPage() {
  const m = useMemory(),
    e = m.editor;
  const [filter, search] = useState("");
  const available = presets.filter(
    (p) =>
      !m.entries?.some((t) => t.label.toLowerCase() === p.label.toLowerCase()),
  );
  const filtered = m.entries?.filter((t) =>
    (t.label + " " + t.value)
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  return (
    <main className="memoryPage">
      <header>
        <Link href="/profile">
          <ChevronLeft size={18} />
          Profile
        </Link>
        {m.entries && (
          <Button onClick={() => m.open({ label: "", kind: "text" })}>
            <Plus size={18} />
            Add memory
          </Button>
        )}
      </header>
      <BookUser size={40} strokeWidth={1.6} />
      <h1>Personal memory</h1>
      <p>
        Save details you often need. Ask Genie for a link, a fact or a passage
        from your résumé.
      </p>
      {m.guest ? (
        <Link className="memoryLogin" href="/sign-in">
          Sign in to access your memory
        </Link>
      ) : m.entries ? (
        <>
          <div className="memoryShortcuts">
            {available.map((p) => (
              <Button key={p.label} onClick={() => m.open(p)}>
                <Plus size={16} />
                {p.label}
              </Button>
            ))}
          </div>
          {m.entries.length ? (
            <>
              <label className="memorySearch">
                <Search size={18} />
                <input
                  type="search"
                  aria-label="Filter memories"
                  placeholder="Filter by label or value"
                  value={filter}
                  onChange={(ev) => search(ev.target.value)}
                />
              </label>
              {filtered?.map((entry) => (
                <MemoryRow
                  entry={entry}
                  key={entry.id}
                  edit={() => m.open(entry)}
                />
              ))}
              {!filtered?.length && <p>No matching items.</p>}
            </>
          ) : (
            <p>
              Your memory is empty. Add a profile above or choose Add memory for
              any other detail.
            </p>
          )}
          <Link className="memoryAsk" href="/chat">
            <img src="/star.svg" alt="" width="24" />
            Ask about my memory
          </Link>
          <small>
            Only your signed-in account can retrieve these items. Keep passwords
            and secret keys out of memory.
          </small>
        </>
      ) : (
        !m.error && <LoadingRows label="Loading memories" />
      )}
      {!e && m.error && (
        <>
          <p role="alert">{m.error}</p>
          <Button onClick={m.refresh}>Reload</Button>
        </>
      )}
      {e && (
        <Sheet
          title={e.id ? "Edit memory" : "Add memory"}
          close={() => m.open()}
        >
          <form
            className="memoryForm"
            onSubmit={(ev) => {
              ev.preventDefault();
              const form = new FormData(ev.currentTarget);
              if (e.id) form.set("id", e.id);
              search("");
              void m.save(form);
            }}
          >
            <label>
              Label
              <input
                name="label"
                defaultValue={e.label}
                required
                maxLength={80}
                placeholder="e.g. Work email"
              />
            </label>
            <label>
              Type
              <select
                name="kind"
                value={e.kind}
                onChange={(ev) =>
                  m.open({
                    ...e,
                    kind: ev.target.value as MemoryKind,
                    value: "",
                  })
                }
              >
                <option value="link">Link</option>
                <option value="text">Text</option>
                <option value="pdf">PDF</option>
              </select>
            </label>
            {e.kind === "link" ? (
              <label>
                URL
                <input
                  type="url"
                  name="value"
                  defaultValue={e.value}
                  required
                  maxLength={4000}
                  placeholder="https://…"
                />
              </label>
            ) : e.kind === "text" ? (
              <label>
                Value
                <textarea
                  name="value"
                  defaultValue={e.value}
                  required
                  maxLength={4000}
                />
              </label>
            ) : (
              <label>
                {e.id ? "Replacement PDF" : "PDF file"}
                <input
                  type="file"
                  name="file"
                  accept="application/pdf,.pdf"
                  required
                />
                <small>
                  Up to 2 MB and 20 pages. Search covers the first 24,000
                  extracted characters.
                </small>
              </label>
            )}
            {m.error && <p role="alert">{m.error}</p>}
            <Button type="submit" className="action" disabled={m.busy}>
              {m.busy ? "Saving…" : "Save memory"}
            </Button>
            {e.id && (
              <Button
                disabled={m.busy}
                onClick={() => {
                  if (confirm("Delete this memory and any associated file?"))
                    void m.remove(e.id!);
                }}
              >
                Delete memory
              </Button>
            )}
          </form>
        </Sheet>
      )}
    </main>
  );
}
