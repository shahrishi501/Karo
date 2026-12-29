"use client";
import { useState, useEffect, useRef } from "react";
import { Mic, CalendarDays, Mail, Clock3, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
const items = [
  ["Gym", 7],
  ["Office", 9],
  ["Work on LOR", 20],
] as const;
export function Demo() {
  const [draft, show] = useState(false),
    [late, shift] = useState(false);
  const section = useRef<HTMLDivElement>(null);
  const [playing, play] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches) play(true);
      }
    });
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => play(false), 4600);
    return () => clearTimeout(timer);
  }, [playing]);
  return (
    <div className="demo" id="features" ref={section}>
      <h2>From a thought to a plan</h2>
      <div className="switch" role="group" aria-label="Examples">
        <Button
          aria-pressed={!draft}
          onClick={() => {
            show(false);
            play(true);
          }}
        >
          <CalendarDays size={17} />
          Plan my day
        </Button>
        <Button
          aria-pressed={draft}
          onClick={() => {
            show(true);
            play(true);
          }}
        >
          <Mail size={17} />
          Draft a follow-up
        </Button>
      </div>
      <div
        className={playing ? "example running" : "example"}
        key={String(draft)}
      >
        <div>
          <Button
            className="voiceDemo"
            onClick={() => play(!playing)}
            aria-label={playing ? "Skip voice demo" : "Replay voice demo"}
          >
            <Mic size={17} />
            {playing ? "Voice demo · Skip" : "Replay voice demo"}
            <span aria-hidden="true">
              {[8, 15, 11, 22, 17, 24, 10, 16, 7].map((h, i) => (
                <i
                  key={i}
                  style={{ height: h, animationDelay: i * 80 + "ms" }}
                />
              ))}
            </span>
          </Button>
          <p>
            {draft
              ? "“Ask Samkit if he’s had a chance to review my application.”"
              : "“Kal gym jaana hai at 7, then office at 9. Save an hour for my LOR after dinner.”"}
          </p>
        </div>
        <div>
          <img src="/star.svg" width="36" height="36" alt="Genie" />
          <div>
            {draft ? (
              <>
                <p>
                  Hi Samkit, have you had a chance to review my application? I’d
                  love to hear your feedback before I submit it. Thanks!
                </p>
                <span className="hint">
                  Review and edit before opening your mail app.
                </span>
              </>
            ) : (
              <>
                <div aria-live="polite" aria-atomic="true" key={String(late)}>
                  {items.map(([title, hour]) => (
                    <div className="line" key={title}>
                      <time>
                        {String(hour + Number(late)).padStart(2, "0")}:00
                      </time>
                      {title}
                    </div>
                  ))}
                </div>
                <Button className="shift" onClick={() => shift(!late)}>
                  {late ? <Undo2 size={17} /> : <Clock3 size={17} />}
                  {late ? "Restore times" : "Shift by one hour"}
                </Button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
