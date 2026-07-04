import { useEffect, useRef, type ReactNode } from "react";
import { Mic, Pencil } from "lucide-react";
import { VoiceIdeaCarousel } from "./VoiceIdeaCarousel";
import { cn } from "../utils/cn";

type PremiumMode = "idle" | "live" | "review";

function VoiceWaveBars({ active = false }: { active?: boolean }) {
  return (
    <div className="flex h-9 items-end justify-center gap-1.5" aria-hidden>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <span
          key={i}
          className={cn("voice-wave-bar w-1 rounded-full", active ? "voice-wave-bar--active" : "voice-wave-bar--idle")}
          style={{ animationDelay: `${i * 110}ms` }}
        />
      ))}
    </div>
  );
}

function PremiumTranscriptShell({
  mode,
  fillHeight,
  hero,
  transcriptLarge,
  className,
  bodyClassName,
  children,
}: {
  mode: PremiumMode;
  fillHeight?: boolean;
  hero?: boolean;
  transcriptLarge?: boolean;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  const isLive = mode === "live";
  const isReview = mode === "review";

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-blue-500/20 bg-gradient-to-b from-canvas2/80 via-panel/60 to-canvas2/40 shadow-[inset_0_1px_0_rgba(255,255,255,.05)]",
        fillHeight && "min-h-0 flex-1",
        hero && fillHeight && "min-h-[300px] sm:min-h-[340px]",
        transcriptLarge && fillHeight && "min-h-[320px] sm:min-h-[380px]",
        !hero && !transcriptLarge && fillHeight && "min-h-[220px]",
        className
      )}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-blue-500/15 bg-blue-500/[0.06] px-3.5 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-blue-400">
            {isReview ? <Pencil size={13} /> : <Mic size={14} />}
            {isLive && <span className="absolute inset-0 animate-ping rounded-full bg-red-400/25" />}
          </span>
          <div className="min-w-0">
            <p className="text-[12px] font-semibold text-ink">
              {isLive ? "Canlı" : isReview ? "Kayıt metni" : "Canlı metin"}
            </p>
            <p className="truncate text-[11px] text-faint">
              {isLive ? "Söylediklerin burada birikir" : isReview ? "İstersen düzenleyebilirsin" : "Örnek fikirler dönüyor — sen de anlat"}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
            isLive
              ? "border-red-400/30 bg-red-500/10 text-red-300"
              : "border-line/80 bg-panel/60 text-faint"
          )}
        >
          {isLive ? "Dinleniyor" : isReview ? "Düzenle" : "Hazır"}
        </span>
      </div>
      <div className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain", bodyClassName)}>{children}</div>
    </div>
  );
}

export function LiveTranscript({
  value,
  interim = "",
  listening = false,
  isTranscribingChunk = false,
  placeholder,
  onChange,
  disabled,
  className,
  rows = 8,
  fillHeight = false,
  hero = false,
  transcriptLarge = false,
  premium = false,
}: {
  value: string;
  interim?: string;
  listening?: boolean;
  isTranscribingChunk?: boolean;
  placeholder?: string;
  onChange?: (text: string) => void;
  disabled?: boolean;
  className?: string;
  rows?: number;
  fillHeight?: boolean;
  hero?: boolean;
  transcriptLarge?: boolean;
  premium?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const showLive = listening && !disabled;
  const displayValue = [value, showLive ? interim : ""].filter(Boolean).join(" ").trim();
  const hasContent = Boolean(value.trim());
  const bodyHeight = fillHeight
    ? cn("flex min-h-0 flex-1 flex-col px-4 py-4 sm:px-5 sm:py-5")
    : cn(
        "px-4 py-4 sm:px-5 sm:py-5",
        hero ? "min-h-[min(40dvh,360px)]" : "max-h-[min(32dvh,260px)] sm:max-h-[min(36dvh,300px)]"
      );

  useEffect(() => {
    if (!showLive) return;
    const scrollToEnd = () => {
      sentinelRef.current?.scrollIntoView({ block: "end", behavior: "auto" });
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    };
    requestAnimationFrame(() => requestAnimationFrame(scrollToEnd));
  }, [displayValue, showLive, isTranscribingChunk]);

  if (premium && showLive) {
    return (
      <PremiumTranscriptShell
        mode="live"
        fillHeight={fillHeight}
        hero={hero}
        transcriptLarge={transcriptLarge}
        className={className}
        bodyClassName={bodyHeight}
      >
        <div ref={scrollRef} className="h-full">
          {displayValue ? (
            <p className="voice-live-text whitespace-pre-wrap text-[16px] font-medium leading-[1.75] tracking-[0.01em] sm:text-[17px] sm:leading-[1.8]">
              {displayValue}
              {isTranscribingChunk && (
                <span className="ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[2px] animate-pulse bg-blue-400 align-middle" aria-hidden />
              )}
            </p>
          ) : (
            <div className="flex min-h-[120px] flex-col items-center justify-center gap-4 py-6">
              <VoiceWaveBars active />
              <p className="text-center text-[13px] text-faint">
                {isTranscribingChunk ? "İlk kelimeler hazırlanıyor…" : "Dinleniyor…"}
              </p>
            </div>
          )}
          <div ref={sentinelRef} className="h-px w-full shrink-0" aria-hidden />
        </div>
      </PremiumTranscriptShell>
    );
  }

  if (premium && !hasContent) {
    return (
      <PremiumTranscriptShell
        mode="idle"
        fillHeight={fillHeight}
        hero={hero}
        transcriptLarge={transcriptLarge}
        className={className}
        bodyClassName={bodyHeight}
      >
        <div
          className={cn(
            "flex min-h-0 flex-1 flex-col items-center justify-center py-4 sm:py-5",
            hero && "min-h-[300px] sm:min-h-[340px]",
            transcriptLarge && "min-h-[280px] sm:min-h-[320px]",
            !hero && !transcriptLarge && "min-h-[160px]"
          )}
        >
          <VoiceIdeaCarousel paused={showLive} hero={hero || transcriptLarge} />
        </div>
      </PremiumTranscriptShell>
    );
  }

  if (premium && hasContent) {
    return (
      <PremiumTranscriptShell
        mode="review"
        fillHeight={fillHeight}
        hero={hero}
        transcriptLarge={transcriptLarge}
        className={className}
        bodyClassName={cn(bodyHeight, "p-0")}
      >
        <textarea
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          readOnly={!onChange}
          rows={rows}
          disabled={disabled}
          aria-label="Kayıt metni"
          className={cn(
            "min-h-[140px] w-full resize-none border-0 bg-transparent px-4 py-4 text-[15px] leading-[1.7] text-ink focus:outline-none focus:ring-0 sm:px-5 sm:py-5 sm:text-[16px]",
            fillHeight && transcriptLarge && "min-h-[280px] flex-1",
            fillHeight && !transcriptLarge && "min-h-[180px] flex-1",
            disabled && "opacity-60"
          )}
        />
      </PremiumTranscriptShell>
    );
  }

  if (showLive) {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-2xl border border-accent/25 bg-canvas2/40 shadow-[inset_0_1px_0_rgba(255,255,255,.05)]",
          fillHeight && "flex min-h-[220px] flex-1 flex-col",
          className
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line/70 bg-panel/50 px-3.5 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-500/12 text-red-500">
              <Mic size={14} />
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-ink">{isTranscribingChunk ? "İşleniyor…" : "Canlı"}</p>
              <p className="truncate text-[11px] text-faint">Söylediklerin burada birikir</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-accent/20 bg-accent/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-accent">
            Canlı
          </span>
        </div>
        <div ref={scrollRef} className={bodyHeight}>
          {displayValue ? (
            <p className="whitespace-pre-wrap text-[16px] leading-[1.75] tracking-[0.01em] text-ink sm:text-[17px] sm:leading-[1.8]">
              {displayValue}
              {isTranscribingChunk && (
                <span className="ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[2px] animate-pulse bg-accent align-middle" aria-hidden />
              )}
            </p>
          ) : (
            <div className="flex min-h-[100px] flex-col items-center justify-center gap-3 py-4">
              <VoiceWaveBars active />
              <p className="text-[13px] text-faint">{isTranscribingChunk ? "İlk kelimeler hazırlanıyor…" : "Dinleniyor…"}</p>
            </div>
          )}
          <div ref={sentinelRef} className="h-px w-full shrink-0" aria-hidden />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("relative", fillHeight && "flex min-h-0 flex-1 flex-col", className)}>
      <textarea
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        readOnly={!onChange}
        rows={rows}
        placeholder={placeholder}
        disabled={disabled}
        className={cn(
          "w-full resize-y rounded-2xl border border-line bg-canvas2/50 px-4 py-4 text-[15px] leading-[1.65] text-ink placeholder:text-faint focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15 sm:text-[16px] sm:leading-[1.7]",
          fillHeight ? "min-h-[220px] flex-1" : "min-h-[180px]",
          disabled && "opacity-60"
        )}
      />
    </div>
  );
}
