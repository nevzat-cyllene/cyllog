import { cn } from "../utils/cn";

/** Official e-Nabız mark for login CTAs. */
export function EnabizLogo({ className, size = 18 }: { className?: string; size?: number }) {
  return (
    <img
      src="/enabiz-logo.png"
      alt="e-Nabız"
      width={size * 2.4}
      height={size}
      className={cn("inline-block shrink-0 object-contain", className)}
      style={{ height: size, width: "auto" }}
    />
  );
}
