import { useEffect, useRef } from "react";
import { Mic } from "lucide-react";
import { cn } from "../utils/cn";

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
  premium?: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const showLive = listening && !disabled;
  const displayValue = [value, showLive ? interim : ""].filter(Boolean).join(" ").trim();
  const statusLabel = isTranscribingChunk ? "İşleniyor…" : "Canlı";

  useEffect(() => {
    if (!showLive) return;
    const scrollToEnd = () => {
      sentinelRef.current?.scrollIntoView({ block: "end", behavior: "auto" });
      const el = scrollRef.current;
      if (el) el.scrollTop = el.scrollHeight;
    };
    requestAnimationFrame(() => requestAnimationFrame(scrollToEnd));
  }, [displayValue, showLive, isTranscribingChunk]);

  if (showLive) {
    return (
      <div
        className={cn(
          "overflow-hidden rounded-2xl border shadow-[inset_0_1px_0_rgba(255,255,255,.05)]",
          premium
            ? "border-blue-500/20 bg-gradient-to-b from-canvas2/80 via-panel/60 to-canvas2/40"
            : "border-accent/25 bg-canvas2/40",
          fillHeight && "flex min-h-[220px] flex-1 flex-col",
          className
        )}
      >
        <div
          className={cn(
            "flex items-center justify-between gap-3 border-b px-3.5 py-2.5 sm:px-4",
            premium ? "border-blue-500/15 bg-blue-500/[0.06]" : "border-line/70 bg-panel/50"
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                "relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                premium ? "bg-blue-500/15 text-blue-400" : "bg-red-500/12 text-red-500"
              )}
            >
              <Mic size={14} />
              {premium && <span className="absolute inset-0 animate-ping rounded-full bg-blue-400/20" />}
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-ink">{statusLabel}</p>
              <p className="truncate text-[11px] text-faint">Söylediklerin burada birikir</p>
            </div>
          </div>
          <span
            className={cn(
              "shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide",
              premium
                ? "border-blue-400/25 bg-blue-500/10 text-blue-300"
                : "border-accent/20 bg-accent/10 text-accent"
            )}
          >
            Canlı
          </span>
        </div>

        <div
          ref={scrollRef}
          className={cn(
            "overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5",
            fillHeight ? "min-h-0 flex-1" : "max-h-[min(32dvh,260px)] sm:max-h-[min(36dvh,300px)]"
          )}
        >
          {displayValue ? (
            <p
              className={cn(
                "whitespace-pre-wrap text-[16px] leading-[1.75] tracking-[0.01em] sm:text-[17px] sm:leading-[1.8]",
                premium ? "voice-live-text font-medium" : "text-ink"
              )}
            >
              {displayValue}
              {isTranscribingChunk && (
                <span
                  className={cn(
                    "ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[2px] animate-pulse align-middle",
                    premium ? "bg-blue-400" : "bg-accent"
                  )}
                  aria-hidden
                />
              )}
            </p>
          ) : (
            <p className="text-[15px] leading-relaxed text-faint sm:text-[16px]">
              {isTranscribingChunk ? "İlk kelimeler hazırlanıyor…" : "Konuşmaya başladığında metin burada akar."}
            </p>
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
          "w-full resize-y rounded-2xl border px-4 py-4 text-[15px] leading-[1.65] sm:text-[16px] sm:leading-[1.7]",
          fillHeight ? "min-h-[220px] flex-1" : "min-h-[180px]",
          premium
            ? "border-blue-500/15 bg-canvas2/50 text-ink placeholder:text-faint focus:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            : "border-line bg-canvas2/50 text-ink placeholder:text-faint focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15",
          disabled && "opacity-60"
        )}
      />
    </div>
  );
}
