import { useEffect, useRef } from "react";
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
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const showLive = listening && !disabled;
  const displayValue = [value, showLive ? interim : ""].filter(Boolean).join(" ").trim();

  useEffect(() => {
    if (!showLive || !ref.current) return;
    const el = ref.current;
    el.scrollTop = el.scrollHeight;
  }, [displayValue, showLive]);

  return (
    <div className={cn("relative", className)}>
      <textarea
        ref={ref}
        value={displayValue}
        onChange={onChange && !showLive ? (e) => onChange(e.target.value) : undefined}
        readOnly={showLive || !onChange}
        rows={rows}
        placeholder={
          showLive && isTranscribingChunk && !displayValue
            ? "Dinleniyor…"
            : placeholder
        }
        disabled={disabled}
        className={cn(
          "w-full min-h-[160px] resize-y rounded-xl border border-line bg-canvas2/50 px-3.5 py-3 text-[13px] leading-relaxed text-ink",
          "placeholder:text-faint focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15",
          showLive && interim && "text-ink",
          disabled && "opacity-60"
        )}
      />
      {showLive && (
        <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-panel/90 px-2 py-1 text-[10px] font-medium text-accent2">
          <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
          {isTranscribingChunk && !interim ? "İşleniyor" : "Canlı"}
        </div>
      )}
      {showLive && interim && (
        <span className="pointer-events-none absolute bottom-3 right-3 inline-block h-4 w-0.5 animate-pulse bg-accent" />
      )}
    </div>
  );
}
