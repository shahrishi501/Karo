import { useEffect, useState } from "react";
import { appFetch } from "@/lib/request";
import { spaces, type Space, totals } from "@/lib/templates/model";

// Read current totals on demand. Do not put balances into chat history.
export function BudgetSummary() {
  const [data, set] = useState<Space[]>();
  const [failed, fail] = useState(false);
  const [version, retry] = useState(0);
  useEffect(() => {
    const c = new AbortController();
    fail(false);
    appFetch("/api/templates", { cache: "no-store", signal: c.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const list = spaces.parse((await r.json()).entries);
        if (!c.signal.aborted)
          set(
            list.filter((s) =>
              s.blocks.some((b) => b.kind === "Transaction Tracker"),
            ),
          );
      })
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [version]);
  if (failed)
    return (
      <button onClick={() => retry(version + 1)}>
        Couldn’t load balances. Retry
      </button>
    );
  if (!data) return <p role="status">Checking your budget…</p>;
  if (!data.length)
    return (
      <p>Choose Budget tracker under Quick templates on Today to start.</p>
    );
  return (
    <>
      {data.map((space) =>
        space.blocks
          .filter((b) => b.kind === "Transaction Tracker")
          .map((b) => {
            const { income, expenses, balance } = totals(b.items);
            return (
              <section className="planCard" key={b.id}>
                <strong>{space.name} · All entries</strong>
                <p>
                  Income {income.toLocaleString("en-IN")} · Expenses{" "}
                  {expenses.toLocaleString("en-IN")}
                </p>
                <b>Balance {balance.toLocaleString("en-IN")}</b>
                <div>
                  <a
                    href={
                      b.pins.every(Boolean)
                        ? "/today?widget=" + b.id
                        : "/today?space=" + space.id + "#spaces"
                    }
                  >
                    Open tracker
                  </a>
                </div>
              </section>
            );
          }),
      )}
    </>
  );
}
