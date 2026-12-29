"use client";
import { CalendarDays, ChevronRight } from "lucide-react";
import { LoadingRows } from "@/components/LoadingRows";
import { Hills } from "./Hills";

export function AgendaLoading({
  spaces = false,
  notice,
}: {
  spaces?: boolean;
  notice?: string;
}) {
  return (
    <main className="dashboard agendaLoading">
      {!spaces && (
        <>
          <header className="top" aria-hidden="true">
            <div className="crumb">
              <img src="/star.svg" width="24" alt="" />
              Karo <ChevronRight size={14} />
              <span>Today</span>
            </div>
          </header>
          <div className="cover">
            <Hills />
          </div>
        </>
      )}
      <div className="document">
        {!spaces && (
          <CalendarDays className="pageIcon" size={54} strokeWidth={1.65} />
        )}
        {notice ? (
          <div className="loadFailure sp" role="alert">
            <h1>Couldn’t load {spaces ? "Spaces" : "your agenda"}</h1>
            <p>{notice}</p>
            <button type="button" onClick={() => location.reload()}>
              Retry
            </button>
          </div>
        ) : spaces ? (
          <div className="sp spPage">
            <h1>My Spaces</h1>
            <LoadingRows label="Loading Spaces" />
          </div>
        ) : (
          <>
            <div aria-hidden="true" className="agendaPlaceholder">
              <span className="shimmer" />
              <span className="shimmer" />
              <div className="shimmer" />
              <div className="shimmer" />
              <h2>Quick templates</h2>
              <div className="templatePlaceholders">
                <span className="shimmer" />
                <span className="shimmer" />
                <span className="shimmer" />
              </div>
              <h2>Today’s plan</h2>
            </div>
            <LoadingRows label="Loading your agenda" count={4} />
            <noscript>Enable JavaScript to open your tasks.</noscript>
          </>
        )}
      </div>
    </main>
  );
}
