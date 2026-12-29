import { useEffect, useState, useRef } from "react";
import { Mic, Square, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { transcribe } from "@/lib/assistant/api";
type Props = {
  accept: (s: string) => void;
  cancel: () => void;
};
export function VoiceCapture({ accept, cancel }: Props) {
  const [stage, set] = useState<
    "idle" | "permission" | "recording" | "review" | "sending"
  >("idle");
  const [seconds, tick] = useState(0),
    [error, report] = useState(""),
    [clip, save] = useState<Blob>(),
    [src, url] = useState("");
  const recorder = useRef<MediaRecorder | null>(null),
    active = useRef(true),
    controller = useRef<AbortController | null>(null);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      controller.current?.abort();
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  useEffect(() => {
    if (!clip) return;
    const path = URL.createObjectURL(clip);
    url(path);
    return () => URL.revokeObjectURL(path);
  }, [clip]);
  useEffect(() => {
    if (stage !== "recording") return;
    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      tick(elapsed);
      if (elapsed >= 28) stop();
    }, 200);
    return () => clearInterval(timer);
  }, [stage]);
  function stop() {
    const r = recorder.current;
    if (r?.state === "recording") r.stop();
    r?.stream.getTracks().forEach((t) => t.stop());
  }
  async function begin() {
    report("");
    save(undefined);
    tick(0);
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      report(
        "Microphone recording needs a supported browser on HTTPS or localhost.",
      );
      return;
    }
    set("permission");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true },
      });
      if (!active.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((m) => MediaRecorder.isTypeSupported(m));
      const r = new MediaRecorder(stream, {
        ...(mimeType && { mimeType }),
        audioBitsPerSecond: 64000,
      });
      recorder.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        r.stream.getTracks().forEach((t) => t.stop());
        if (!active.current || r !== recorder.current) return;
        if (!chunks.length) {
          set("idle");
          report("Nothing recorded. Try again.");
          return;
        }
        save(
          new Blob(chunks, {
            type: (chunks[0].type || r.mimeType).split(";")[0],
          }),
        );
        set("review");
      };
      r.onerror = () => {
        stop();
        recorder.current = null;
        set("idle");
        report("Recording interrupted. Try again.");
      };
      r.start();
      set("recording");
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (active.current) {
        set("idle");
        report(
          "Couldn’t access your microphone. Check browser permissions or type instead.",
        );
      }
    }
  }
  async function send() {
    if (!clip) return;
    set("sending");
    report("");
    controller.current = new AbortController();
    try {
      const text = await transcribe(clip, "unknown", controller.current.signal);
      if (active.current) accept(text);
    } catch (e) {
      if (active.current) {
        set("review");
        report((e as Error).message);
      }
    }
  }
  const recording = stage === "recording";
  return (
    <div className="voiceStudio">
      <img src="/genie.webp" alt="" width="210" height="140" />
      <h3 aria-live="polite">
        {recording
          ? "I’m listening…"
          : stage === "permission"
            ? "Allow microphone access"
            : stage === "sending"
              ? "Transcribing…"
              : clip
                ? "Ready to transcribe?"
                : "What’s on your mind?"}
      </h3>
      {recording ? (
        <div className="pulse">
          {Array.from({ length: 17 }, (_, i) => (
            <i key={i} style={{ animationDelay: -i * 0.17 + "s" }} />
          ))}
          <time>0:{String(seconds).padStart(2, "0")} / 0:28</time>
        </div>
      ) : clip && src ? (
        <audio aria-label="Review recording" controls src={src} />
      ) : (
        <p>
          Record up to 28 seconds. Only send it to Sarvam when you’re ready.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {recording ? (
        <Button className="action" onClick={stop}>
          <Square size={16} />
          Stop recording
        </Button>
      ) : clip ? (
        <>
          <Button
            className="action"
            disabled={stage === "sending"}
            onClick={send}
          >
            Send to Sarvam
          </Button>
          <Button disabled={stage === "sending"} onClick={begin}>
            <RotateCcw size={16} />
            Record again
          </Button>
        </>
      ) : (
        <Button
          className="action"
          disabled={stage === "permission"}
          onClick={begin}
        >
          <Mic size={19} />
          Start recording
        </Button>
      )}
      <Button onClick={cancel}>
        {stage === "idle" ? "Type instead" : "Cancel"}
      </Button>
    </div>
  );
}
