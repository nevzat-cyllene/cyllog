import { cn } from "../utils/cn";

export function CylleneTechLogo({ className }: { className?: string }) {
  return (
    <svg 
      className={cn("w-auto h-auto", className)}
      viewBox="0 0 240 70" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="cylleneGradient" x1="0" y1="0" x2="100%" y2="0">
          <stop offset="0%" stopColor="#6C7A8C" />
          <stop offset="50%" stopColor="#A8B2C1" />
          <stop offset="100%" stopColor="#5A6675" />
        </linearGradient>
      </defs>
      <text 
        x="0" 
        y="50" 
        fontFamily="system-ui, -apple-system, sans-serif" 
        fontWeight="800" 
        fontSize="52" 
        fill="url(#cylleneGradient)"
        letterSpacing="-2"
      >
        cyllene
      </text>
      <text 
        x="170" 
        y="65" 
        fontFamily="Georgia, serif" 
        fontWeight="normal" 
        fontSize="24" 
        fill="#94A3B8"
      >
        tech
      </text>
    </svg>
  );
}
