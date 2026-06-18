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
  const size = compact ? 34 : 40;
  return (
    <div 
      className="shrink-0 rounded-xl overflow-hidden shadow-soft border border-line flex items-center justify-center bg-canvas"
      style={{ width: size, height: size }}
    >
      <img 
        src="/logo.png" 
        alt="Cyllog Logo" 
        className="w-full h-full object-cover"
        style={{ width: '100%', height: '100%' }}
      />
    </div>
  );
}
