import { useState } from "react";
import { Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyWidget, spaces, type Space } from "@/lib/templates/model";
import { appFetch } from "@/lib/request";

export function SpaceCard({ draft }: { draft: Space }) {
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  const [choices, choose] = useState<Space[]>([]);
  const [target, pick] = useState("");
  const first = draft.blocks[0];
  const entry = first.items[0];
  async function save() {
    setBusy(true);
    report("");
    try {
      const current = await appFetch("/api/templates", { cache: "no-store" });
      if (!current.ok)
        throw Error(
          "Couldn’t open your dashboard. Check your sign-in and retry.",
        );
      const { owner, revision, entries } = await current.json();
      const list = spaces.parse(entries);
      const matches = list.filter(
        (s) =>
          s.id === draft.id ||
          ((s.name === draft.name ||
            entry ||
            first.kind === "Transaction Tracker") &&
            s.blocks.some((b) => b.kind === first.kind)),
      );
      const existing =
        matches.find(
          (s) =>
            s.id === draft.id ||
            s.blocks.some(
              (b) => entry && b.items.some((i) => i.id === entry.id),
            ),
        ) ??
        (target
          ? matches.find((s) => s.id === target)
          : matches.length === 1
            ? matches[0]
            : undefined);
      if (!existing && (matches.length > 1 || target)) {
        choose(matches);
        pick("");
        throw Error("Choose which tracker to update.");
      }
      if (!existing && list.length >= 100)
        throw Error("Your Spaces list is full.");
      const update = applyWidget(list, draft, existing?.id);
      const res = await appFetch("/api/templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ owner, revision, entries: update.entries }),
      });
      if (!res.ok)
        throw Error(
          res.status === 409
            ? "Your dashboard changed. Retry to use the latest version."
            : "Couldn’t save this update. Please retry.",
        );
      location.assign("/today?widget=" + update.widget);
    } catch (e) {
      report((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <section className="planCard">
      <strong>
        <Layers size={18} />
        {draft.name}
      </strong>
      {draft.blocks.map((b) => (
        <div className="slot" key={b.id}>
          <div>
            <b>{b.kind}</b>
            {b.items.map((i) => (
              <p key={i.id}>
                {i.title}{" "}
                {b.kind === "Transaction Tracker" &&
                  (i.value < 0 ? "−" : "+") +
                    Math.abs(i.value).toLocaleString("en-IN")}{" "}
                · {i.day}
              </p>
            ))}
            {b.kind === "Transaction Tracker" && !entry && (
              <small>Log income and expenses to see your balance.</small>
            )}
            {b.kind === "Timer" && <small>{b.focus} minutes</small>}
          </div>
        </div>
      ))}
      <small>Visible on Today every day. Existing entries are kept.</small>
      {!!choices.length && (
        <select
          aria-label="Tracker"
          value={target}
          onChange={(e) => pick(e.target.value)}
        >
          <option value="">Choose a tracker</option>
          {choices.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      {error && <p role="alert">{error}</p>}
      <Button
        type="button"
        className="action"
        disabled={busy || (!!choices.length && !target)}
        onClick={save}
      >
        {busy ? "Saving…" : entry ? "Save entry to Today" : "Add to Today"}
      </Button>
    </section>
  );
}
