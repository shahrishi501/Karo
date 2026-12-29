import { useEffect, useRef, useState } from "react";
import { voiceTicket } from "@/lib/chat/api";

export function useLiveVoice(chat: {
  busy: boolean;
  input: string;
  type: (s: string) => void;
  send: (s?: string, spoken?: string) => Promise<void>;
}) {
  const [status, set] = useState(""),
    [error, report] = useState(""),
    [translate, mode] = useState(false);
  const session = useRef<{
    finish: (send: boolean) => void;
    cancel: () => void;
  } | null>(null);
  const launch = useRef(false);
  useEffect(() => {
    launch.current =
      new URLSearchParams(location.search).has("voice") &&
      Date.now() - Number(sessionStorage.getItem("karigar-voice-launch")) <
        30000;
    const cleanup = () => session.current?.cancel();
    const hidden = () => {
      if (document.hidden) cleanup();
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", cleanup);
    return () => {
      cleanup();
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", cleanup);
    };
  }, []);
  useEffect(() => {
    if (!chat.busy && launch.current) {
      launch.current = false;
      sessionStorage.removeItem("karigar-voice-launch");
      void start();
    }
  }, [chat.busy]);
  async function start() {
    if (session.current || chat.busy) return;
    report("");
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) {
      report("Voice requires a supported browser on HTTPS or localhost.");
      return;
    }
    let stream: MediaStream | undefined,
      ctx: AudioContext | undefined,
      socket: WebSocket | undefined,
      node: AudioWorkletNode | undefined,
      timer: number | undefined;
    let closed = false,
      finishing = false,
      send = false,
      transcript = "",
      spoken: string | undefined,
      ready = false;
    const buffer: ArrayBuffer[] = [];
    const value = () =>
      [chat.input.trim(), transcript].filter(Boolean).join(" ").slice(0, 3000);
    function release() {
      stream?.getTracks().forEach((t) => t.stop());
      void ctx?.close().catch(() => {});
      ctx = undefined;
    }
    function close(message = "") {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      release();
      socket?.close();
      session.current = null;
      set("");
      report(message);
    }
    function finish(submit: boolean) {
      if (closed || finishing) return;
      if (!node) {
        close();
        return;
      }
      finishing = true;
      send = submit;
      set("Finishing…");
      node.port.postMessage("flush");
      clearTimeout(timer);
      timer = window.setTimeout(
        () => close("Voice timed out. Check your draft."),
        10000,
      );
    }
    session.current = { finish, cancel: () => close() };
    set("Starting microphone…");
    try {
      ctx = new AudioContext();
      const wake = ctx.resume();
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          noiseSuppression: true,
          echoCancellation: true,
        },
      });
      if (closed) {
        release();
        return;
      }
      await Promise.race([
        wake,
        new Promise((resolve) => window.setTimeout(resolve, 800)),
      ]);
      if (closed) return;
      if (ctx.state !== "running") {
        close("Tap the microphone to start.");
        return;
      }
      await ctx.audioWorklet.addModule("/live-pcm.js");
      if (closed) return;
      node = new AudioWorkletNode(ctx, "live-pcm");
      node.port.onmessage = ({ data }) => {
        if (closed) return;
        if (data === null) {
          release();
          if (ready) socket?.send("finish");
          return;
        }
        if (ready) socket?.send(data);
        else buffer.push(data);
      };
      ctx
        .createMediaStreamSource(stream)
        .connect(node)
        .connect(ctx.destination);
      set("Listening…");
      timer = window.setTimeout(() => finish(false), 28000);
      mode(false);
      const ticket = await voiceTicket(translate);
      if (closed) return;
      const local =
        ["localhost", "127.0.0.1"].includes(location.hostname) &&
        location.protocol === "http:";
      const endpoint =
        process.env.NEXT_PUBLIC_VOICE_SOCKET ||
        (local
          ? "ws://" + location.hostname + ":8000/live-voice"
          : "wss://" + location.host + "/live-voice");
      const ws = (socket = new WebSocket(endpoint));
      ws.onopen = () => ws.send(ticket);
      ws.onmessage = (e) => {
        if (closed) return;
        const msg = JSON.parse(e.data);
        if (msg.ready) {
          ready = true;
          for (const packet of buffer) ws.send(packet);
          buffer.length = 0;
          if (finishing && !ctx) ws.send("finish");
        }
        if (msg.text) {
          if (!translate && ["en-IN", "hi-IN", "mr-IN"].includes(msg.language))
            spoken = msg.language;
          transcript = (transcript + " " + msg.text).trim();
          chat.type(value());
        }
        if (msg.done) {
          close(transcript ? "" : "No speech detected. Try again.");
          if (send && transcript) void chat.send(value(), spoken);
        }
      };
      ws.onclose = (e) =>
        close(
          e.code === 4429
            ? "Voice limit reached. Try again later."
            : e.code === 1008
              ? "Voice session expired. Tap the mic again."
              : !ready
                ? "Couldn’t connect to voice. Tap the mic to retry."
                : transcript
                  ? "Voice interrupted. You can edit or send your draft."
                  : "Voice interrupted before any speech was recognized. Try again.",
        );
    } catch (e) {
      close(
        e instanceof DOMException
          ? "Allow microphone access and tap the mic again."
          : e instanceof Error
            ? e.message
            : "Couldn’t start voice.",
      );
    }
  }
  return {
    status,
    error,
    translate,
    toggle: () => {
      mode(!translate);
    },
    start,
    finish: (send = false) => session.current?.finish(send),
  };
}
