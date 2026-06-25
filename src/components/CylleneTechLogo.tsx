import { cn } from "../utils/cn";

export function CylleneTechLogo({ className }: { className?: string }) {
  return (
    <img 
      src="/cyllenetech.webp" 
      alt="Cyllene Tech"
      className={cn("w-auto h-auto object-contain", className)}
    />
  );
}
