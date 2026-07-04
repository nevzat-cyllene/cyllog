import { useEffect, useMemo, useState } from "react";
import { APP_NAME, APP_TAGLINE } from "../lib/content";
import type { AppLanguage } from "../lib/types";
import { translate, type MessageKey } from "../lib/i18n/messages";
import { useI18n } from "../lib/i18n/I18nContext";
import { LogoMark } from "./Brand";
import { cn } from "../utils/cn";

const MOTTO_KEYS: MessageKey[] = ["splash.motto1", "splash.motto2", "splash.motto3"];

function readStoredLanguage(): AppLanguage {
  try {
    const stored = localStorage.getItem("cyllog.language");
    if (stored === "en" || stored === "ku" || stored === "tr") return stored;
  } catch {
    /* ignore */
  }
  return "tr";
}

/** Apply last known theme so splash matches the app (no white flash). */
function applyStoredTheme() {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith("cyllog.v2.")) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { settings?: { theme?: string } };
      const light = parsed.settings?.theme === "light";
      document.documentElement.classList.toggle("light", light);
      document.documentElement.classList.toggle("dark", !light);
      return;
    }
  } catch {
    /* ignore */
  }
}

export function AppSplash({
  language,
  className,
}: {
  language?: AppLanguage;
  className?: string;
}) {
  const lang = language ?? readStoredLanguage();
  const mottos = useMemo(() => MOTTO_KEYS.map((k) => translate(lang, k)), [lang]);
  const [mottoIndex, setMottoIndex] = useState(0);

  useEffect(() => {
    applyStoredTheme();
  }, []);

  useEffect(() => {
    if (mottos.length < 2) return;
    const id = window.setInterval(() => {
      setMottoIndex((i) => (i + 1) % mottos.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [mottos.length]);

  return (
    <div
      className={cn(
        "relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-6",
        className
      )}
      role="status"
      aria-live="polite"
      aria-label={APP_NAME}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(720px_420px_at_50%_28%,rgba(96,165,250,0.16),transparent_62%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(520px_320px_at_50%_78%,rgba(129,140,248,0.1),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

      <div className="relative flex flex-col items-center text-center animate-splash-in">
        <div className="relative mb-7">
          <div className="absolute inset-[-28%] rounded-full bg-accent/15 blur-2xl animate-splash-glow" />
          <div className="relative grid h-[4.5rem] w-[4.5rem] place-items-center rounded-[1.35rem] border border-line/70 bg-panel/80 shadow-[0_18px_48px_-28px_rgba(96,165,250,0.55)] backdrop-blur-md animate-splash-breathe">
            <LogoMark />
          </div>
        </div>

        <div className="font-display text-[1.75rem] font-semibold tracking-[-0.03em] text-ink sm:text-[2rem]">
          {APP_NAME}
        </div>
        <div className="mt-1.5 text-[12px] font-semibold uppercase tracking-[0.22em] text-faint">
          {APP_TAGLINE}
        </div>
        <div className="mt-3 h-px w-12 rounded-full bg-gradient-to-r from-transparent via-accent/50 to-transparent animate-brand-line" />

        <div className="relative mt-5 min-h-[2.75rem] w-[min(100%,20rem)]">
          {mottos.map((line, i) => (
            <p
              key={MOTTO_KEYS[i]}
              className={cn(
                "absolute inset-x-0 text-[14px] leading-relaxed text-muted transition-all duration-700 ease-out",
                i === mottoIndex
                  ? "translate-y-0 opacity-100"
                  : "pointer-events-none translate-y-1.5 opacity-0"
              )}
            >
              {line}
            </p>
          ))}
        </div>

        <div className="mt-8 h-[2px] w-36 overflow-hidden rounded-full bg-line/80">
          <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-accent/30 via-accent to-violet animate-splash-bar" />
        </div>
      </div>
    </div>
  );
}

/** Brand block for footers — wordmark, tagline, rotating motto. */
export function BrandSignature({ className }: { className?: string }) {
  const { t, language } = useI18n();
  const mottos = useMemo(() => MOTTO_KEYS.map((k) => t(k)), [t, language]);
  const [mottoIndex, setMottoIndex] = useState(0);

  useEffect(() => {
    if (mottos.length < 2) return;
    const id = window.setInterval(() => {
      setMottoIndex((i) => (i + 1) % mottos.length);
    }, 4200);
    return () => window.clearInterval(id);
  }, [mottos.length]);

  return (
    <div
      className={cn(
        "relative flex w-full max-w-[20rem] flex-col items-center rounded-2xl border border-line/50",
        "bg-panel2/35 px-5 py-4 text-center shadow-soft backdrop-blur-sm animate-splash-in",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-accent/35 to-transparent" />
      <div className="font-display text-[1.05rem] font-semibold tracking-[-0.03em] text-ink sm:text-[1.15rem]">
        {APP_NAME}
      </div>
      <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-faint">
        {APP_TAGLINE}
      </div>
      <div className="mt-2.5 h-px w-10 rounded-full bg-gradient-to-r from-transparent via-accent/50 to-transparent animate-brand-line" />
      <div className="relative mt-3 min-h-[2.75rem] w-full">
        {mottos.map((line, i) => (
          <p
            key={MOTTO_KEYS[i]}
            className={cn(
              "absolute inset-x-0 text-[13px] leading-relaxed text-muted transition-all duration-700 ease-out",
              i === mottoIndex
                ? "translate-y-0 opacity-100"
                : "pointer-events-none translate-y-1.5 opacity-0"
            )}
          >
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}
