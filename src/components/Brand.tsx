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
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="shrink-0" aria-hidden="true">
      <defs>
        <linearGradient id="cyllog-mark-ring" x1="8" y1="9" x2="54" y2="55" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F0F9FF" />
          <stop offset="0.28" stopColor="#38BDF8" />
          <stop offset="0.62" stopColor="#0EA5E9" />
          <stop offset="1" stopColor="#1D4ED8" />
        </linearGradient>
        <linearGradient id="cyllog-mark-line" x1="20" y1="21" x2="45" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="0.4" stopColor="#E0F2FE" />
          <stop offset="1" stopColor="#7DD3FC" />
        </linearGradient>
        <radialGradient id="cyllog-mark-glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(31 31) rotate(90) scale(29)">
          <stop stopColor="#EFF6FF" stopOpacity="0.98" />
          <stop offset="0.46" stopColor="#38BDF8" stopOpacity="0.34" />
          <stop offset="1" stopColor="#0F172A" stopOpacity="0" />
        </radialGradient>
        <filter id="cyllog-mark-shadow" x="1" y="1" width="62" height="62" colorInterpolationFilters="sRGB">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#0284C7" floodOpacity="0.38" />
          <feDropShadow dx="0" dy="0" stdDeviation="1.2" floodColor="#E0F2FE" floodOpacity="0.42" />
        </filter>
      </defs>
      <rect x="5" y="5" width="54" height="54" rx="18" fill="#07182B" opacity="0.18" />
      <rect x="5" y="5" width="54" height="54" rx="18" fill="url(#cyllog-mark-glow)" />
      <g filter="url(#cyllog-mark-shadow)">
        <path
          d="M46.8 17.7C43.3 14.1 38.3 12 32.6 12C21.9 12 13.5 20.2 13.5 31.9C13.5 43.6 21.9 52 32.6 52C38.3 52 43.4 49.8 46.9 46.1"
          stroke="url(#cyllog-mark-ring)"
          strokeWidth="7.1"
          strokeLinecap="round"
        />
        <path
          d="M24.2 25.5H38.4M22.4 32H35.8M26.6 38.5H41.4"
          stroke="url(#cyllog-mark-line)"
          strokeWidth="4.1"
          strokeLinecap="round"
        />
        <path
          d="M43.7 20.4C47.4 23.6 49.4 27.7 49.4 32C49.4 36.4 47.2 40.5 43.4 43.7"
          stroke="#38BDF8"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="0.5 7"
          opacity="0.72"
        />
        <circle cx="48.2" cy="17.8" r="3.25" fill="#E0F2FE" opacity="0.98" />
        <circle cx="48.2" cy="17.8" r="1.55" fill="#0284C7" />
      </g>
    </svg>
  );
}
