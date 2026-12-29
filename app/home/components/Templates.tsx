"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Mail,
  ShoppingBag,
  Timer,
  GraduationCap,
  Sunset,
  NotebookPen,
  BookMarked,
  TrainFront,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { templates } from "@/constants/templates";
const icons = [
  BookOpen,
  Mail,
  ShoppingBag,
  Timer,
  GraduationCap,
  Sunset,
  NotebookPen,
  BookMarked,
  TrainFront,
];
const samples: Record<string, string[]> = {
  study: [
    "19:00  Practice questions",
    "20:00  Short break",
    "20:10  Review mistakes",
  ],
  meeting: ["10:00  Draft a note to Priya", "Friday 15:00  Check for feedback"],
  errands: ["09:00  Bank", "10:00  Groceries", "11:00  Courier pickup"],
  focus: ["09:00  Outline the proposal", "09:20  Write", "10:15  Final read"],
  application: [
    "15:00  Open the application",
    "15:05  Outline the essay",
    "15:40  Request a recommendation",
  ],
  home: [
    "19:00  Walk pe jaana",
    "19:40  Dinner banana",
    "21:00  Kal ka bag pack karna",
  ],
  update: ["Friday 14:00  Draft the team update", "14:15  Review and send"],
  reading: [
    "13:00  Read",
    "13:25  Write three takeaways",
    "13:35  Make flashcards",
  ],
  trip: [
    "15:00  Check train ticket",
    "15:10  Pack a bag",
    "15:40  Download map",
  ],
};
export function Templates() {
  const [selected, select] = useState("");
  const [filter, change] = useState("All");
  return (
    <div id="templates" className="library">
      <h2>Start with a template</h2>
      <p>Pick a template to preview a sample plan.</p>
      <div role="group" aria-label="Filter templates" className="filters">
        {["All", "Work", "Study", "Personal"].map((label) => (
          <Button
            key={label}
            aria-pressed={filter === label}
            onClick={() => {
              select("");
              change(label);
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className="catalog" key={filter}>
        {templates.map(({ key, title, group, prompt }, i) => {
          if (filter !== "All" && group !== filter) return null;
          const Icon = icons[i];
          return (
            <Button
              key={key}
              aria-pressed={selected === key}
              onClick={() => {
                select(key);
                requestAnimationFrame(() =>
                  document
                    .getElementById("sample-plan")
                    ?.scrollIntoView({ block: "nearest" }),
                );
              }}
              className="template"
              data-group={group}
            >
              <Icon size={23} />
              <span>
                <strong>{title}</strong>
                <span>{prompt}</span>
              </span>
              <ArrowUpRight size={18} />
            </Button>
          );
        })}
      </div>
      {selected && (
        <div role="status" id="sample-plan" key={selected}>
          <strong>
            {templates.find((t) => t.key === selected)?.title} · Sample plan
          </strong>
          {samples[selected].map((line) => (
            <p key={line}>{line}</p>
          ))}
          <Link href={"/today?template=" + selected}>Open in Karo</Link> ·{" "}
          <Link href="/sign-in">Sign in</Link>
        </div>
      )}
    </div>
  );
}
