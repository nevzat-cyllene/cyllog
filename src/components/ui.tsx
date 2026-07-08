import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useEffect,
  useLayoutEffect,
  useRef,
} from "react";
import { debugLog } from "../lib/debugLog";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "../utils/cn";
import { resizeTextareaPreservingScroll } from "../utils/resizeTextarea";

/* --------------------------------- Card ---------------------------------- */
export function Card({
  className,
  children,
  interactive = true,
  ...rest
}: { className?: string; children: ReactNode; interactive?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-line bg-panel inset-hi shadow-soft",
        interactive && "panel-hover will-change-transform",
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

/* -------------------------------- Button --------------------------------- */
type Variant = "primary" | "ghost" | "outline" | "soft" | "danger";
type Size = "sm" | "md" | "lg" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary:
    "grad-accent text-slate-950 shadow-glow hover:brightness-105 hover:-translate-y-[1px] active:brightness-95",
  ghost: "text-muted hover:text-ink hover:bg-panel2/80",
  outline: "border border-line2 text-ink hover:border-accent/40 hover:bg-panel2/80 hover:-translate-y-[1px]",
  soft: "bg-panel2 text-ink hover:bg-panel2/90 hover:-translate-y-[1px]",
  danger:
    "border border-accent2/30 text-accent2 hover:bg-accent2/10 hover:-translate-y-[1px]",
};
const SIZES: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2 rounded-xl",
  icon: "h-9 w-9 rounded-lg",
};

export function Button({
  variant = "soft",
  size = "md",
  className,
  children,
  ...rest
}: {
  variant?: Variant;
  size?: Size;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center font-medium transition-all duration-150 select-none",
        "disabled:opacity-50 disabled:pointer-events-none whitespace-nowrap",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* ------------------------------- Inputs ---------------------------------- */
const inputBase =
  "w-full rounded-xl border border-line bg-canvas2 px-3.5 py-2.5 text-sm text-ink placeholder:text-faint transition-colors focus:border-accent/60 focus:ring-2 focus:ring-accent/15";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputBase, props.className)} />;
}

export function Textarea({
  autoGrow,
  className,
  onChange,
  value,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { autoGrow?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const strValue = typeof value === "string" ? value : value == null ? "" : String(value);

  useLayoutEffect(() => {
    if (!autoGrow || !ref.current) return;
    resizeTextareaPreservingScroll(ref.current);
  }, [autoGrow, strValue]);

  return (
    <textarea
      {...props}
      ref={ref}
      value={value}
      onChange={(e) => {
        if (autoGrow) resizeTextareaPreservingScroll(e.target);
        onChange?.(e);
      }}
      className={cn(
        inputBase,
        autoGrow ? "min-h-[56px] resize-none overflow-hidden leading-relaxed" : "min-h-[88px] leading-relaxed",
        className
      )}
    />
  );
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cn(
        inputBase,
        "appearance-none bg-[length:14px] bg-[right_0.75rem_center] bg-no-repeat pr-9",
        "[&>option]:bg-canvas2 [&>option]:text-ink",
        props.className
      )}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%239b9ba8' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
        ...props.style,
      }}
    />
  );
}

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      {label && (
        <span className="flex items-center justify-between text-[13px] font-medium text-muted">
          <span>{label}</span>
          {hint && <span className="text-faint font-normal">{hint}</span>}
        </span>
      )}
      {children}
    </label>
  );
}

/* -------------------------------- Slider --------------------------------- */
export function Slider({
  value,
  onChange,
  min = 0,
  max = 10,
  step = 1,
  accent = "var(--color-accent)",
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  accent?: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="slider-input h-2 w-full cursor-pointer appearance-none rounded-full"
      style={{
        background: `linear-gradient(90deg, ${accent} ${pct}%, var(--color-line2) ${pct}%)`,
      }}
    />
  );
}

/* ------------------------------ Segmented -------------------------------- */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  className,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex rounded-xl border border-line bg-canvas2 p-1",
        className
      )}
    >
      {options.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
            value === o.value
              ? "bg-panel2 text-ink shadow-soft"
              : "text-muted hover:text-ink"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Badge ---------------------------------- */
export function Badge({
  children,
  className,
  dot,
}: {
  children: ReactNode;
  className?: string;
  dot?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-panel2 px-2.5 py-0.5 text-[11px] font-medium text-muted",
        className
      )}
    >
      {dot && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ background: dot }}
        />
      )}
      {children}
    </span>
  );
}

/* ------------------------------- Progress -------------------------------- */
export function ProgressBar({
  value,
  accent = "linear-gradient(90deg, var(--color-accent), var(--color-accent2))",
  className,
}: {
  value: number;
  accent?: string;
  className?: string;
}) {
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-line", className)}>
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: accent }}
      />
    </div>
  );
}

export function Ring({
  value,
  size = 92,
  stroke = 8,
  accent = "var(--color-accent)",
  track = "var(--color-line2)",
  children,
}: {
  value: number;
  size?: number;
  stroke?: number;
  accent?: string;
  track?: string;
  children?: ReactNode;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const off = c - (Math.max(0, Math.min(100, value)) / 100) * c;
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={off}
          style={{ transition: "stroke-dashoffset 0.7s cubic-bezier(.2,.7,.2,1)" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  );
}

/* ------------------------------- Stat card ------------------------------- */
export function Stat({
  label,
  value,
  sub,
  icon,
  accent = "var(--color-accent)",
  interactive = true,
  onClick,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  accent?: string;
  interactive?: boolean;
  onClick?: () => void;
}) {
  const clickable = Boolean(onClick);
  return (
    <Card
      interactive={clickable || interactive}
      className={cn(
        "relative overflow-hidden p-3.5 sm:p-4",
        clickable && "cursor-pointer"
      )}
      onClick={onClick}
      role={clickable ? "button" : undefined}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
    >
      <div
        className="pointer-events-none absolute -right-6 -top-8 h-20 w-20 rounded-full opacity-[0.12] blur-xl"
        style={{ background: accent }}
      />
      <div className="flex items-center justify-between gap-1">
        <span className="truncate text-[10px] font-medium uppercase tracking-wide text-faint sm:text-[12px]">
          {label}
        </span>
        {icon && (
          <span style={{ color: accent }} className="shrink-0 opacity-80">
            {icon}
          </span>
        )}
      </div>
      <div className="mt-1.5 font-display text-2xl leading-none sm:mt-2 sm:text-3xl">{value}</div>
      {sub && <div className="mt-1 truncate text-[11px] text-muted sm:mt-1.5 sm:text-[12px]">{sub}</div>}
    </Card>
  );
}

/* -------------------------------- Modal ---------------------------------- */
export function Modal({
  open,
  onClose,
  children,
  className,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const openedAtRef = useRef(0);
  const scrollYRef = useRef(0);

  useEffect(() => {
    if (!open) return;

    openedAtRef.current = Date.now();
    scrollYRef.current = window.scrollY;
    const body = document.body.style;
    const prev = {
      overflow: body.overflow,
      position: body.position,
      top: body.top,
      width: body.width,
    };
    body.overflow = "hidden";
    body.position = "fixed";
    body.top = `-${scrollYRef.current}px`;
    body.width = "100%";

    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);

    // #region agent log
    debugLog({
      location: "ui.tsx:Modal",
      message: "modal open",
      hypothesisId: "H1",
      data: { size, innerWidth: window.innerWidth, innerHeight: window.innerHeight },
    });
    const measure = () => {
      const rect = panelRef.current?.getBoundingClientRect();
      const height = rect?.height ?? 0;
      debugLog({
        location: "ui.tsx:Modal",
        message: "modal panel measure",
        hypothesisId: "H2",
        data: {
          height,
          width: rect?.width ?? 0,
          top: rect?.top ?? 0,
          bottom: rect?.bottom ?? 0,
          visible: height > 80,
        },
      });
      if (panelRef.current && height < 80 && !panelRef.current.className.includes("min-h-0")) {
        panelRef.current.style.minHeight = "min(72dvh, 560px)";
        debugLog({
          location: "ui.tsx:Modal",
          message: "modal panel minHeight forced",
          hypothesisId: "H2",
          data: { height },
        });
      }
    };
    requestAnimationFrame(() => requestAnimationFrame(measure));
    // #endregion

    return () => {
      window.removeEventListener("keydown", onKey);
      body.overflow = prev.overflow;
      body.position = prev.position;
      body.top = prev.top;
      body.width = prev.width;
      window.scrollTo(0, scrollYRef.current);
    };
  }, [open, onClose, size]);

  if (!open) return null;

  const widths = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" };

  const handleBackdropClose = () => {
    if (Date.now() - openedAtRef.current < 400) return;
    onClose();
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999]">
      <div className="absolute inset-0 bg-black/60" onClick={handleBackdropClose} aria-hidden />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "var(--color-panel)",
          WebkitOverflowScrolling: "touch",
        }}
        className={cn(
          "absolute left-3 right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex max-h-[92dvh] min-h-0 flex-col overflow-hidden rounded-[22px] border border-line shadow-[0_-18px_60px_rgba(0,0,0,.55)]",
          "sm:left-1/2 sm:right-auto sm:bottom-auto sm:top-1/2 sm:max-h-[88vh] sm:w-[calc(100%-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:shadow-soft",
          widths[size],
          className
        )}
      >
        <button
          onClick={onClose}
          className="absolute right-3 top-3 z-20 grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-panel2 hover:text-ink"
          aria-label="Kapat"
        >
          <X size={18} />
        </button>
        {children}
      </div>
    </div>,
    document.body
  );
}

/* ----------------------------- Empty state ------------------------------- */
export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line2 bg-panel/40 px-6 py-14 text-center">
      {icon && (
        <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-panel2 text-accent">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {text && <p className="mt-1.5 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/* ------------------------------- Spinner --------------------------------- */
export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-4 w-4 animate-spin rounded-full border-2 border-line2 border-t-accent",
        className
      )}
    />
  );
}

/* -------------------------------- Chip ----------------------------------- */
export function Chip({
  active,
  children,
  onClick,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-[12px] font-medium transition-colors",
        active
          ? "border-accent/50 bg-accent/15 text-accent"
          : "border-line bg-panel2 text-muted hover:text-ink"
      )}
    >
      {children}
    </button>
  );
}
