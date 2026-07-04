import { Check, Mic, Square } from "lucide-react";
import { formatRecordingDuration } from "../lib/speech";
import type { useSpeechCapture } from "../hooks/useSpeechCapture";
import { LiveTranscript } from "./LiveTranscript";
import { cn } from "../utils/cn";

type Speech = ReturnType<typeof useSpeechCapture>;

type VoiceLayout = "create" | "update" | "default";

const LAYOUT_MIC: Record<
  VoiceLayout,
  { button: string; pad: string; micIcon: number; squareIcon: number; gridMin: number }
> = {
  create: {
    button: "h-[58px] w-[58px] sm:h-16 sm:w-16",
    pad: "px-4 py-3.5 sm:px-5 sm:py-4",
    micIcon: 26,
    squareIcon: 22,
    gridMin: 300,
  },
  update: {
    button: "h-12 w-12 sm:h-14 sm:w-14",
    pad: "px-4 py-2.5 sm:px-4 sm:py-3",
    micIcon: 22,
    squareIcon: 18,
    gridMin: 340,
  },
  default: {
    button: "h-[76px] w-[76px] sm:h-[84px] sm:w-[84px]",
    pad: "px-5 py-8 sm:px-6 sm:py-9",
    micIcon: 32,
    squareIcon: 28,
    gridMin: 220,
  },
};

export function VoiceCapturePanel({
  voiceText,
  onVoiceTextChange,
  speech,
  onToggleVoice,
  busy,
  hasRecording,
  fillHeight = false,
  hero = false,
  layout,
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
  /** create = yeni proje sesle giriş, update = sesle güncelle */
  layout?: VoiceLayout;
  intro?: string;
  idleTitle?: string;
  activeTitle?: string;
}) {
  const listening = speech.listening;
  const resolvedLayout: VoiceLayout = layout ?? (hero ? "create" : "default");
  const micStyle = LAYOUT_MIC[resolvedLayout];
  const useGrid = fillHeight && (resolvedLayout === "create" || resolvedLayout === "update");
  const isCompactMic = resolvedLayout === "create" || resolvedLayout === "update";

  const micBlock = (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden rounded-3xl border bg-gradient-to-b from-panel via-panel/95 to-canvas2/70 transition-colors duration-300",
          listening
            ? "border-red-500/30 shadow-[0_24px_70px_-36px_rgba(239,68,68,.28)]"
            : "border-blue-500/18 shadow-[0_24px_70px_-36px_rgba(59,130,246,.32)]",
          isCompactMic ? micStyle.pad : LAYOUT_MIC.default.pad
        )}
      >
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b to-transparent",
            isCompactMic ? "h-12" : "h-20",
            listening ? "from-red-500/[0.06]" : "from-blue-500/[0.07]"
          )}
        />
        <div
          className={cn(
            "pointer-events-none absolute -right-8 -top-8 rounded-full blur-2xl",
            isCompactMic ? "h-16 w-16" : "h-28 w-28",
            listening ? "bg-rose-400/10" : "bg-cyan-400/10"
          )}
        />

        <div className="relative flex flex-col items-center">
          <button
            type="button"
            onClick={() => void onToggleVoice()}
            disabled={busy}
            aria-label={listening ? activeTitle : idleTitle}
            className={cn(
              "relative grid place-items-center rounded-full border transition-all duration-300",
              isCompactMic ? micStyle.button : LAYOUT_MIC.default.button,
              listening
                ? "border-red-500/80 bg-gradient-to-br from-red-600 to-rose-700 text-white shadow-[0_0_0_14px_rgba(239,68,68,.24),0_18px_40px_-10px_rgba(185,28,28,.6)]"
                : "border-red-500/40 bg-gradient-to-br from-red-500/15 via-panel2/95 to-rose-500/10 text-red-400 hover:border-red-400/65 hover:from-red-500/25 hover:to-rose-500/15 hover:shadow-[0_0_0_10px_rgba(239,68,68,.14)]"
            )}
          >
            {listening && (
              <span className="absolute inset-0 animate-ping rounded-full bg-red-400/25" aria-hidden />
            )}
            {listening ? (
              <Square
                size={isCompactMic ? micStyle.squareIcon : LAYOUT_MIC.default.squareIcon}
                fill="currentColor"
                className="relative text-white"
              />
            ) : (
              <Mic
                size={isCompactMic ? micStyle.micIcon : LAYOUT_MIC.default.micIcon}
                strokeWidth={1.75}
                className="relative"
              />
            )}
          </button>

          <p
            className={cn(
              "relative text-center font-medium tracking-tight text-ink",
              isCompactMic ? "mt-2 text-[14px] sm:text-[15px]" : "mt-3 text-[15px] sm:text-[16px]"
            )}
          >
            {listening ? activeTitle : idleTitle}
          </p>
          {!listening && !hasRecording && resolvedLayout === "default" && (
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
      </div>
  );

  const transcriptBlock = (
      <LiveTranscript
        className={cn(fillHeight && "min-h-0 flex-1")}
        fillHeight={fillHeight}
        hero={resolvedLayout === "create"}
        transcriptLarge={resolvedLayout === "update"}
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
  );

  return (
    <div
      className={cn(
        fillHeight && useGrid ? "flex min-h-0 flex-1 flex-col gap-2" : "flex flex-col",
        !fillHeight && isCompactMic ? "gap-2" : !isCompactMic && resolvedLayout === "default" ? "gap-4" : "",
        fillHeight && resolvedLayout === "default" && "min-h-0 flex-1"
      )}
    >
      {intro && (
        <p className={cn("shrink-0 leading-relaxed text-muted", isCompactMic ? "text-[12px]" : "text-[13px] sm:text-[14px]")}>
          {intro}
        </p>
      )}

      {useGrid ? (
        <div
          className="grid min-h-0 flex-1 gap-2"
          style={{ gridTemplateRows: `auto minmax(${micStyle.gridMin}px, 1fr)` }}
        >
          {micBlock}
          {transcriptBlock}
        </div>
      ) : (
        <>
          {micBlock}
          {transcriptBlock}
        </>
      )}
    </div>
  );
}
