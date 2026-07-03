import { Check, Mic, Square } from "lucide-react";
import { formatRecordingDuration } from "../lib/speech";
import type { useSpeechCapture } from "../hooks/useSpeechCapture";
import { LiveTranscript } from "./LiveTranscript";
import { cn } from "../utils/cn";

type Speech = ReturnType<typeof useSpeechCapture>;

export function VoiceCapturePanel({
  voiceText,
  onVoiceTextChange,
  speech,
  onToggleVoice,
  busy,
  hasRecording,
  fillHeight = false,
  intro,
  idleTitle = "Kaydı başlatmak için dokun",
  activeTitle = "Kaydı durdurmak için dokun",
}: {
  voiceText: string;
  onVoiceTextChange: (text: string) => void;
  speech: Speech;
  onToggleVoice: () => void | Promise<void>;
  busy: boolean;
  hasRecording: boolean;
  fillHeight?: boolean;
  intro?: string;
  idleTitle?: string;
  activeTitle?: string;
}) {
  const listening = speech.listening;

  return (
    <div className={cn("flex flex-col gap-4", fillHeight && "min-h-0 flex-1")}>
      {intro && (
        <p className="shrink-0 text-[13px] leading-relaxed text-muted sm:text-[14px]">{intro}</p>
      )}

      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-3xl border bg-gradient-to-b from-panel via-panel/95 to-canvas2/70 px-5 py-8 shadow-[0_24px_70px_-36px_rgba(239,68,68,.35)] sm:px-6 sm:py-9",
          listening ? "border-red-500/35" : "border-red-500/15"
        )}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-red-500/[0.07] to-transparent" />
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-rose-400/10 blur-2xl" />

        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={() => void onToggleVoice()}
            disabled={busy}
            aria-label={listening ? activeTitle : idleTitle}
            className={cn(
              "relative grid h-[76px] w-[76px] place-items-center rounded-full border transition-all duration-300 sm:h-[84px] sm:w-[84px]",
              listening
                ? "border-red-400/70 bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-[0_0_0_14px_rgba(239,68,68,.22),0_18px_40px_-12px_rgba(220,38,38,.55)]"
                : "border-red-500/35 bg-panel2/90 text-red-500 hover:border-red-400/60 hover:bg-red-500/10 hover:shadow-[0_0_0_10px_rgba(239,68,68,.14)]"
            )}
          >
            {listening && (
              <span className="absolute inset-0 animate-ping rounded-full bg-red-400/25" aria-hidden />
            )}
            {listening ? (
              <Square size={28} fill="currentColor" className="relative text-white" />
            ) : (
              <Mic size={32} strokeWidth={1.75} className="relative" />
            )}
          </button>

          <p className="relative mt-5 text-center text-[15px] font-medium tracking-tight text-ink sm:text-[16px]">
            {listening ? activeTitle : idleTitle}
          </p>
          {!listening && !hasRecording && (
            <p className="relative mt-1.5 max-w-[300px] text-center text-[12px] leading-relaxed text-faint">
              Aşağıdaki örnek fikirlere bak — hazır olunca dokun ve kendi projeni anlat.
            </p>
          )}
          {listening && (
            <p className="relative mt-2 flex items-center gap-2 text-[12px] font-medium text-red-400">
              <span className="inline-flex gap-0.5" aria-hidden>
                <span className="h-1.5 w-1 animate-pulse rounded-full bg-red-400 [animation-delay:0ms]" />
                <span className="h-1.5 w-1 animate-pulse rounded-full bg-rose-400 [animation-delay:150ms]" />
                <span className="h-1.5 w-1 animate-pulse rounded-full bg-red-300 [animation-delay:300ms]" />
              </span>
              Dinleniyor · {formatRecordingDuration(speech.durationMs)}
            </p>
          )}
          {hasRecording && !listening && (
            <p className="relative mt-2 flex items-center gap-1.5 text-[12px] text-red-400/90">
              <Check size={14} /> Kayıt hazır
            </p>
          )}
        </div>
      </div>

      <LiveTranscript
        className={cn(fillHeight && "min-h-0 flex-1")}
        fillHeight={fillHeight}
        premium
        value={voiceText}
        interim={speech.liveInterim}
        listening={listening}
        isTranscribingChunk={speech.isTranscribingChunk}
        onChange={(text) => {
          speech.markManualEdit();
          onVoiceTextChange(text);
        }}
        disabled={busy}
      />
    </div>
  );
}
