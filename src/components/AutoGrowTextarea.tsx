import { useLayoutEffect, useRef, type TextareaHTMLAttributes } from "react";
import { cn } from "../utils/cn";
import { resizeTextareaPreservingScroll } from "../utils/resizeTextarea";

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "rows"> & {
  minRows?: number;
};

/** Controlled auto-growing textarea; preserves scroll while typing on long pages. */
export function AutoGrowTextarea({
  className,
  value,
  onChange,
  minRows = 1,
  ...props
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const strValue = typeof value === "string" ? value : value == null ? "" : String(value);

  useLayoutEffect(() => {
    if (ref.current) resizeTextareaPreservingScroll(ref.current);
  }, [strValue]);

  return (
    <textarea
      {...props}
      ref={ref}
      rows={minRows}
      value={value}
      onChange={(e) => {
        resizeTextareaPreservingScroll(e.target);
        onChange?.(e);
      }}
      className={cn(
        "w-full resize-none overflow-hidden bg-transparent border-none p-0 focus:outline-none focus:ring-0",
        className
      )}
    />
  );
}
