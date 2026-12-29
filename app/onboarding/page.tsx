"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, CalendarDays, Mail, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/Brand";
import { starters } from "@/constants/setup";
export default function Setup() {
  const [starter, pick] = useState(0);
  function advance() {
    location.replace("/today?starter=" + starter);
  }
  return (
    <main className="entry setup">
      <header>
        <Brand />
        <Link href="/today">Skip setup</Link>
      </header>
      <div className="entryBody">
        <div className="flow">
          <h1>Where should we start?</h1>
          <p>Pick an example. You can edit it before Genie makes a plan.</p>
          {starters.map(({ label }, i) => {
            const Icon = [CalendarDays, Mail, Timer][i];
            return (
              <Button
                className="option"
                key={label}
                aria-pressed={starter === i}
                onClick={() => pick(i)}
              >
                <Icon size={19} />
                <span>{label}</span>
                {starter === i && <Check size={20} />}
              </Button>
            );
          })}
          <Button className="primary" onClick={advance}>
            Open in Karo
          </Button>
        </div>
        <img
          className="scene"
          alt=""
          width="1200"
          height="800"
          src="/genie.webp"
        />
      </div>
    </main>
  );
}
