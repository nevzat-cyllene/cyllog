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
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const showLive = listening && !disabled;
  const displayValue = [value, showLive ? interim : ""].filter(Boolean).join(" ").trim();
  const statusLabel = isTranscribingChunk ? "İşleniyor…" : "Dinliyor";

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
          "overflow-hidden rounded-2xl border border-accent/25 bg-canvas2/40 shadow-[inset_0_1px_0_rgba(255,255,255,.04)]",
          fillHeight && "flex min-h-[220px] flex-1 flex-col",
          className
        )}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line/70 bg-panel/50 px-3.5 py-2.5 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-500/12">
              <Mic size={14} className="text-red-500" />
              <span className="absolute inset-0 animate-ping rounded-full bg-red-500/25" />
            </span>
            <div className="min-w-0">
              <p className="text-[12px] font-semibold text-ink">{statusLabel}</p>
              <p className="truncate text-[11px] text-faint">Kayıt açıkken söylediklerin burada birikir</p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-accent/20 bg-accent/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-accent">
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
            <p className="whitespace-pre-wrap text-[16px] leading-[1.7] tracking-[0.01em] text-ink sm:text-[17px] sm:leading-[1.75]">
              {displayValue}
              {isTranscribingChunk && (
                <span
                  className="ml-0.5 inline-block h-[1.1em] w-0.5 translate-y-[2px] animate-pulse bg-accent align-middle"
                  aria-hidden
                />
              )}
            </p>
          ) : (
            <p className="text-[15px] leading-relaxed text-faint sm:text-[16px]">
              {isTranscribingChunk ? "İlk kelimeler hazırlanıyor…" : "Kayıt başladığında anlattıkların burada görünür."}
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
          "w-full resize-y rounded-2xl border border-line bg-canvas2/50 px-4 py-4 text-[15px] leading-[1.65] text-ink sm:text-[16px] sm:leading-[1.7]",
          fillHeight ? "min-h-[220px] flex-1" : "min-h-[180px]",
          "placeholder:text-faint focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15",
          disabled && "opacity-60"
        )}
      />
    </div>
  );
}
