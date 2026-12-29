import { useEffect, useState, useRef } from "react";
import { narrate } from "@/lib/assistant/api";
import { time, type Task } from "@/app/today/models/task";
export function useBrief(day: string) {
  const [state, status] = useState(""),
    [warning, warn] = useState("");
  const dispose = useRef(() => {});
  useEffect(() => {
    status("");
    warn("");
    return () => dispose.current();
  }, [day]);
  function stop() {
    dispose.current();
    status("");
  }
  async function play(tasks: Task[], preview = false) {
    if (state) {
      stop();
      return;
    }
    warn("");
    const titles = tasks.map((t) => t.title).join(" ");
    const language = /आहे|माझ|उद्या|करा|करणे|वाजता|साठी|मिनिटे/.test(titles)
      ? "mr-IN"
      : /[ऀ-ॿ]|\b(kal|aaj|hai|baje|karna)\b/i.test(titles)
        ? "hi-IN"
        : "en-IN";
    const lang = language === "hi-IN" ? 1 : language === "mr-IN" ? 2 : 0;
    const n = tasks.length,
      d = tasks.filter((t) => t.draft).length;
    const intro = preview
      ? [
          "Here’s your proposed plan.",
          "यह आपकी सुझाई गई योजना है।",
          "हा तुमचा सुचवलेला आराखडा आहे.",
        ][lang]
      : "";
    const summary = [
      `${n} tasks. ${d} drafts ready to review.`,
      `${n} काम बाकी हैं। ${d} ड्राफ्ट तैयार हैं।`,
      `${n} कामे बाकी आहेत. ${d} मसुदे तयार आहेत.`,
    ][lang];
    const text = [
      intro,
      summary,
      ...tasks
        .slice(0, 8)
        .map((t) => time(t.start) + " " + t.title.slice(0, 110) + "."),
    ].join(" ");
    const c = new AbortController();
    const player = new Audio();
    let url = "";
    dispose.current = () => {
      c.abort();
      player.pause();
      if (url) URL.revokeObjectURL(url);
    };
    const done = () => {
      if (!c.signal.aborted) stop();
    };
    status("Preparing audio…");
    try {
      const clip = await narrate(text, language, c.signal);
      if (c.signal.aborted) return;
      url = URL.createObjectURL(clip);
      player.src = url;
      player.onended = done;
      await player.play();
      if (!c.signal.aborted) status("Stop");
    } catch {
      if (c.signal.aborted) return;
      warn("Audio service unavailable. Try again later.");
      done();
    }
  }
  return { state, warning, stop, play };
}
