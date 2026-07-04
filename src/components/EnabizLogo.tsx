import { cn } from "../utils/cn";

/** Official e-Nabız app mark (T.C. Sağlık Bakanlığı). */
export function EnabizLogo({ className, size = 22 }: { className?: string; size?: number }) {
  return (
    <img
      src="/enabiz-logo.png"
      alt="e-Nabız"
      width={size}
      height={size}
      className={cn("inline-block shrink-0 rounded-md object-cover", className)}
      style={{ width: size, height: size }}
    />
  );
}
