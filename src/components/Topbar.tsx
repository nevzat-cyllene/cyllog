import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Check,
  Globe,
  LogOut,
  Moon,
  Settings as SettingsIcon,
  Shield,
  Sun,
  User,
  X,
} from "lucide-react";
import type { AppLanguage } from "../lib/types";
import { Button } from "./ui";
import { formatLong, weekdayLong, dateKey } from "../lib/date";
import { cn } from "../utils/cn";
import { LogoMark } from "./Brand";
import { useI18n } from "../lib/i18n/I18nContext";

export function Topbar({
  title,
  theme,
  language = "tr",
  userName,
  avatarUrl,
  onToggleTheme,
  onLanguageChange,
  onHome,
  onProfile,
  onSettings,
  onAccount,
  onSignOut,
}: {
  title: string;
  theme: "dark" | "light";
  language?: AppLanguage;
  userName?: string;
  avatarUrl?: string;
  onToggleTheme: () => void;
  onLanguageChange: (lang: AppLanguage) => void;
  onHome: () => void;
  onProfile: () => void;
  onSettings: () => void;
  onAccount: () => void;
  onSignOut: () => void;
}) {
  const { t } = useI18n();
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;

    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setMenu(false);
      }
    };

    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close, { passive: true });
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [menu]);

  const go = (fn: () => void) => {
    setMenu(false);
    fn();
  };

  const displayName = userName?.trim() || t("menu.myAccount");
  const initial = displayName.trim().charAt(0).toLocaleUpperCase(language === "tr" ? "tr-TR" : "en-US") || "C";
  const avatar = avatarUrl?.trim();

  return (
    <header className="sticky top-0 z-50 -mx-4 mb-2 flex items-center justify-between gap-2 border-b border-line bg-canvas/95 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:gap-3 sm:px-6 sm:py-3">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onHome}
          className="shrink-0 bg-transparent p-0 leading-none lg:hidden"
          aria-label={t("nav.home")}
        >
          <LogoMark compact />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">{title}</h1>
          <p className="hidden truncate text-[12px] text-faint sm:block">
            {weekdayLong(dateKey(), language)} · {formatLong(dateKey(), language)}
          </p>
        </div>
      </div>

      <div ref={ref} className="relative shrink-0">
        <Button
          type="button"
          aria-expanded={menu}
          aria-haspopup="menu"
          aria-label={t("menu.accountMenu")}
          onClick={() => setMenu((open) => !open)}
          className={cn(
            "h-10 w-10 rounded-xl border border-line/80 bg-panel2 p-0 text-ink shadow-soft hover:border-accent/30 hover:bg-panel2/90 sm:h-12 sm:w-auto sm:min-w-[190px] sm:max-w-[260px] sm:justify-start sm:gap-2.5 sm:rounded-2xl sm:px-2.5",
            menu && "border-accent/35 bg-accent/10 text-accent"
          )}
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-canvas2 text-[12px] font-semibold text-accent sm:h-9 sm:w-9">
            {avatar ? (
              <img src={avatar} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : menu ? (
              <X size={17} strokeWidth={2} />
            ) : (
              <span>{initial}</span>
            )}
          </span>
          <span className="hidden min-w-0 flex-1 text-left sm:block">
            <span className="block truncate text-[12px] font-semibold leading-4 text-ink">{displayName}</span>
            <span className="block truncate text-[10px] font-medium leading-4 text-faint">{t("menu.activeAccount")}</span>
          </span>
          <span className="hidden shrink-0 text-faint sm:block">
            {menu ? <X size={15} strokeWidth={2} /> : <ChevronDown size={15} strokeWidth={2} />}
          </span>
        </Button>

        {menu && (
          <div
            role="menu"
            className="absolute right-0 top-[calc(100%+8px)] z-[60] w-[min(100vw-2rem,288px)] overflow-hidden rounded-2xl border border-line bg-panel p-1.5 shadow-[0_24px_80px_-28px_rgba(2,8,23,.75)] animate-pop"
          >
            <div className="mb-1 flex items-center gap-3 rounded-xl bg-canvas2/50 px-3 py-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-panel2">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <User size={18} className="text-faint" />
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-semibold text-ink">{displayName}</p>
                <p className="text-[11px] text-faint">{t("menu.accountMenu")}</p>
              </div>
            </div>

            <MenuItem icon={<User size={16} />} label={t("menu.profile")} hint={t("menu.profileHint")} onClick={() => go(onProfile)} />
            <MenuItem icon={<Shield size={16} />} label={t("menu.account")} hint={t("menu.accountHint")} onClick={() => go(onAccount)} />
            <MenuItem icon={<SettingsIcon size={16} />} label={t("menu.settings")} hint={t("menu.settingsHint")} onClick={() => go(onSettings)} />

            <div className="my-1.5 border-t border-line/70" />

            <div className="px-3 py-2">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                <Globe size={12} /> {t("menu.language")}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <LangChip active={language === "tr"} label={t("lang.tr")} onClick={() => onLanguageChange("tr")} />
                <LangChip active={language === "en"} label={t("lang.en")} onClick={() => onLanguageChange("en")} />
                <LangChip active={language === "ku"} label={t("lang.ku")} onClick={() => onLanguageChange("ku")} />
              </div>
            </div>

            <div className="px-3 py-2">
              <div className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                {theme === "dark" ? <Moon size={12} /> : <Sun size={12} />} {t("menu.theme")}
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={() => onToggleTheme()}
                className="flex w-full items-center justify-between rounded-xl border border-line bg-canvas2/40 px-3 py-2.5 text-[13px] text-ink transition-colors hover:border-accent/25 hover:bg-panel2"
              >
                <span>{theme === "dark" ? t("menu.themeDark") : t("menu.themeLight")}</span>
                <span className="text-faint">{theme === "dark" ? t("menu.themeToLight") : t("menu.themeToDark")}</span>
              </button>
            </div>

            <div className="my-1.5 border-t border-line/70" />

            <button
              type="button"
              role="menuitem"
              onClick={() => go(onSignOut)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium text-accent2 transition-colors hover:bg-accent2/10"
            >
              <LogOut size={16} />
              {t("menu.signOut")}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

function MenuItem({
  icon,
  label,
  hint,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-panel2"
    >
      <span className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-canvas2/60 text-accent">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-ink">{label}</span>
        <span className="block text-[11px] text-faint">{hint}</span>
      </span>
    </button>
  );
}

function LangChip({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center justify-center gap-0.5 rounded-lg border px-1.5 py-2 text-[11px] font-medium transition-colors sm:text-[12px]",
        active
          ? "border-accent/30 bg-accent/12 text-accent"
          : "border-line bg-canvas2/40 text-muted hover:border-accent/20 hover:text-ink"
      )}
    >
      {active && <Check size={12} />}
      {label}
    </button>
  );
}
