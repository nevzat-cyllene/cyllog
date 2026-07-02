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
  const showInterim = listening && (interim || isTranscribingChunk);
  const displayInterim = interim || (isTranscribingChunk ? "dinleniyor" : "");

  return (
    <div className={cn("relative", className)}>
      <textarea
        value={value}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        readOnly={!onChange}
        rows={rows}
        placeholder={placeholder}
        disabled={disabled}
        className={cn(
          "w-full min-h-[160px] resize-y rounded-xl border border-line bg-canvas2/50 px-3.5 py-3 text-[13px] leading-relaxed text-ink",
          "placeholder:text-faint focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15",
          disabled && "opacity-60"
        )}
      />
      {showInterim && (
        <p className="pointer-events-none absolute bottom-3 left-3.5 right-3.5 truncate text-[12px] italic text-muted/80">
          {displayInterim}
          <span className="ml-0.5 inline-block h-3.5 w-0.5 animate-pulse bg-accent align-middle" />
        </p>
      )}
    </div>
  );
}
