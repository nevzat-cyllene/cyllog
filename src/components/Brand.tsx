import { cn } from "../utils/cn";
import { APP_NAME, APP_TAGLINE } from "../lib/content";

export function Brand({
  compact,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <LogoMark compact={compact} />
      {!compact && (
        <div className="leading-tight">
          <div className="text-[20px] font-semibold tracking-[-0.03em] text-ink">{APP_NAME}</div>
          <div className="text-[11px] text-faint">{APP_TAGLINE}</div>
        </div>
      )}
    </div>
  );
}

export function LogoMark({ compact }: { compact?: boolean }) {
  const height = compact ? 48 : 44;
  return (
    <img
      src="/logo.png"
      alt="Cyllog Logo"
      className="block shrink-0 bg-transparent object-contain"
      style={{ height, width: "auto", maxWidth: compact ? 56 : 52 }}
    />
  );
}
