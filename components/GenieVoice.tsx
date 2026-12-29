"use client";
import { Mic, Square } from "lucide-react";
import { useRouter } from "next/navigation";

export function useOpenVoice() {
  const router = useRouter();
  return (prefix = "") => {
    sessionStorage.setItem("karigar-voice-launch", String(Date.now()));
    sessionStorage.setItem("karigar-voice-prefix", prefix);
    router.push("/chat?voice=1");
  };
}

export function GenieVoice({
  onPress,
  listening = false,
  disabled = false,
}: {
  onPress: () => void;
  listening?: boolean;
  disabled?: boolean;
}) {
  const label = listening ? "Stop Genie voice input" : "Talk to Genie";
  return (
    <button
      type="button"
      className="genieVoice"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onPress}
      data-listening={listening}
    >
      {listening ? (
        <Square size={20} fill="currentColor" />
      ) : (
        <>
          <img src="/star.svg" width={30} height={30} alt="" />
          <span className="genieMic" aria-hidden="true">
            <Mic size={13} strokeWidth={2.5} />
          </span>
        </>
      )}
    </button>
  );
}
