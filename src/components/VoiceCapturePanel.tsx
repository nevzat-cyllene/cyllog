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
  hero = false,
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
  hero?: boolean;
  intro?: string;
  idleTitle?: string;
  activeTitle?: string;
}) {
  const listening = speech.listening;
  const compact = hero;

  return (
    <div className={cn("flex flex-col", compact ? "min-h-0 flex-1 basis-0 gap-2" : "gap-4", fillHeight && "min-h-0 flex-1 basis-0")}>
      {intro && (
        <p className={cn("shrink-0 leading-relaxed text-muted", compact ? "text-[11px] sm:text-[12px]" : "text-[13px] sm:text-[14px]")}>
          {intro}
        </p>
      )}

      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-3xl border bg-gradient-to-b from-panel via-panel/95 to-canvas2/70 transition-colors duration-300",
          listening
            ? "border-red-500/30 shadow-[0_24px_70px_-36px_rgba(239,68,68,.28)]"
            : "border-blue-500/18 shadow-[0_24px_70px_-36px_rgba(59,130,246,.32)]",
          compact ? "px-3.5 py-3 sm:px-4 sm:py-3.5" : "px-5 py-8 sm:px-6 sm:py-9"
        )}
      >
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b to-transparent",
            compact ? "h-12" : "h-20",
            listening ? "from-red-500/[0.06]" : "from-blue-500/[0.07]"
          )}
        />
        <div
          className={cn(
            "pointer-events-none absolute -right-8 -top-8 rounded-full blur-2xl",
            compact ? "h-20 w-20" : "h-28 w-28",
            listening ? "bg-rose-400/10" : "bg-cyan-400/10"
          )}
        />

        {compact ? (
          <div className="relative flex items-center gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={() => void onToggleVoice()}
              disabled={busy}
              aria-label={listening ? activeTitle : idleTitle}
              className={cn(
                "relative grid shrink-0 place-items-center rounded-full border transition-all duration-300",
                "h-[52px] w-[52px] sm:h-[56px] sm:w-[56px]",
                listening
                  ? "border-red-500/80 bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-[0_0_0_12px_rgba(239,68,68,.24),0_16px_36px_-10px_rgba(185,28,28,.55)]"
                  : "border-red-500/40 bg-gradient-to-br from-red-500/15 via-panel2/95 to-rose-500/10 text-red-400 hover:border-red-400/65 hover:from-red-500/25 hover:to-rose-500/15 hover:shadow-[0_0_0_10px_rgba(239,68,68,.14)]"
              )}
            >
              {listening && (
                <span className="absolute inset-0 animate-ping rounded-full bg-red-400/25" aria-hidden />
              )}
              {listening ? (
                <Square size={20} fill="currentColor" className="relative text-white" />
              ) : (
                <Mic size={24} strokeWidth={1.75} className="relative" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium leading-snug tracking-tight text-ink sm:text-[15px]">
                {listening ? activeTitle : idleTitle}
              </p>
              {listening && (
                <p className="mt-1 flex items-center gap-2 text-[11px] font-medium text-red-400">
                  <span className="inline-flex gap-0.5" aria-hidden>
                    <span className="h-1.5 w-1 animate-pulse rounded-full bg-red-400 [animation-delay:0ms]" />
                    <span className="h-1.5 w-1 animate-pulse rounded-full bg-rose-400 [animation-delay:150ms]" />
                    <span className="h-1.5 w-1 animate-pulse rounded-full bg-red-300 [animation-delay:300ms]" />
                  </span>
                  Dinleniyor · {formatRecordingDuration(speech.durationMs)}
                </p>
              )}
              {hasRecording && !listening && (
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-red-400/85">
                  <Check size={13} /> Kayıt hazır
                </p>
              )}
            </div>
          </div>
        ) : (
        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={() => void onToggleVoice()}
            disabled={busy}
            aria-label={listening ? activeTitle : idleTitle}
            className={cn(
              "relative grid place-items-center rounded-full border transition-all duration-300",
              "h-[76px] w-[76px] sm:h-[84px] sm:w-[84px]",
              listening
                ? "border-red-500/80 bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-[0_0_0_16px_rgba(239,68,68,.28),0_20px_44px_-10px_rgba(185,28,28,.65)]"
                : "border-red-500/40 bg-gradient-to-br from-red-500/15 via-panel2/95 to-rose-500/10 text-red-400 hover:border-red-400/65 hover:from-red-500/25 hover:to-rose-500/15 hover:shadow-[0_0_0_12px_rgba(239,68,68,.16)]"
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

          <p className="relative mt-3 text-center text-[15px] font-medium tracking-tight text-ink sm:text-[16px]">
            {listening ? activeTitle : idleTitle}
          </p>
          {!listening && !hasRecording && (
            <p className="relative mt-1.5 max-w-[300px] text-center text-[12px] leading-relaxed text-faint">
              Aşağıdaki örnek fikirlere bak — hazır olunca dokun ve kendi projeni anlat.
            </p>
          )}
          {listening && (
            <p className="relative mt-1.5 flex items-center gap-2 text-[12px] font-medium text-red-400">
              <span className="inline-flex gap-0.5" aria-hidden>
                <span className="h-1.5 w-1 animate-pulse rounded-full bg-red-400 [animation-delay:0ms]" />
                <span className="h-1.5 w-1 animate-pulse rounded-full bg-rose-400 [animation-delay:150ms]" />
                <span className="h-1.5 w-1 animate-pulse rounded-full bg-red-300 [animation-delay:300ms]" />
              </span>
              Dinleniyor · {formatRecordingDuration(speech.durationMs)}
            </p>
          )}
          {hasRecording && !listening && (
            <p className="relative mt-1.5 flex items-center gap-1.5 text-[12px] text-red-400/85">
              <Check size={14} /> Kayıt hazır
            </p>
          )}
        </div>
        )}
      </div>

      <LiveTranscript
        className={cn(fillHeight && "min-h-0 flex-1 basis-0")}
        fillHeight={fillHeight}
        hero={hero}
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
