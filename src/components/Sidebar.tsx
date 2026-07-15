import { useRef } from "react";
import {
  Activity,
  BookOpen,
  FolderKanban,
  LayoutDashboard,
} from "lucide-react";
import type { View } from "../lib/types";
import { cn } from "../utils/cn";
import { Brand } from "./Brand";
import { BrandSignature } from "./AppSplash";
import { CylleneTechLogo } from "./CylleneTechLogo";
import { useI18n } from "../lib/i18n/I18nContext";
import type { MessageKey } from "../lib/i18n/messages";

export interface NavState {
  view: View;
  projectId?: string;
  date?: string;
}

const ITEMS: { view: View; labelKey: MessageKey; hintKey: MessageKey; icon: typeof Activity }[] = [
  { view: "dashboard", labelKey: "nav.home", hintKey: "nav.homeHint", icon: LayoutDashboard },
  { view: "projects", labelKey: "nav.projects", hintKey: "nav.projectsHint", icon: FolderKanban },
  { view: "journal", labelKey: "nav.journal", hintKey: "nav.journalHint", icon: BookOpen },
  { view: "analytics", labelKey: "nav.analytics", hintKey: "nav.analyticsHint", icon: Activity },
];

export function Sidebar({
  nav,
  onNavigate,
}: {
  nav: NavState;
  onNavigate: (view: View) => void;
}) {
  const { t } = useI18n();
  const activeOf = (v: View) => nav.view === v || (v === "projects" && nav.view === "project");
  return (
    <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 flex-col border-r border-line bg-canvas/65 px-4 py-5 backdrop-blur-xl lg:flex">
      <button
        onClick={() => onNavigate("dashboard")}
        className="px-0.5 py-1 text-left transition-opacity hover:opacity-85"
      >
        <Brand />
      </button>

      <nav className="mt-7 flex flex-col gap-1.5">
        {ITEMS.map((it) => {
          const active = activeOf(it.view);
          const Icon = it.icon;
          return (
            <button
              key={it.view}
              onClick={() => onNavigate(it.view)}
              className={cn(
                "group flex items-center gap-3 rounded-2xl border px-3.5 py-3 text-sm font-medium transition-all",
                active
                  ? "border-accent/18 bg-panel2/90 text-white shadow-glow"
                  : "border-transparent text-muted hover:border-line2 hover:bg-panel2/65 hover:text-ink"
              )}
            >
              <span
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-xl border transition-colors",
                  active
                    ? "border-accent/20 bg-accent/10 text-accent"
                    : "border-line bg-canvas2 text-faint group-hover:border-accent/25 group-hover:bg-panel2 group-hover:text-ink"
                )}
              >
                <Icon size={18} />
              </span>
              <div className="flex-1 text-left">
                <div className={cn("transition-colors", active ? "text-ink" : "text-muted group-hover:text-ink")}>
                  {t(it.labelKey)}
                </div>
                <div
                  className={cn(
                    "text-[11px] font-normal transition-colors",
                    active ? "text-muted" : "text-faint group-hover:text-muted"
                  )}
                >
                  {t(it.hintKey)}
                </div>
              </div>
              {active && <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_14px_rgba(96,165,250,.8)]" />}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col items-center gap-4 pb-2 pt-8 text-center">
        <BrandSignature />
        <a href="https://cyllentech.com" target="_blank" rel="noopener noreferrer" className="w-44 opacity-90 transition-opacity hover:opacity-100">
          <CylleneTechLogo />
        </a>
        <div className="text-[10px] leading-tight text-faint">
          <p>{t("footer.rights")}</p>
          <p>
            <a href="https://cyllentech.com" target="_blank" rel="noopener noreferrer" className="transition-colors hover:text-ink">
              {t("footer.productOf", { brand: "Cyllene Tech" })}
            </a>
          </p>
        </div>
      </div>
    </aside>
  );
}

export function MobileNav({
  nav,
  onNavigate,
}: {
  nav: NavState;
  onNavigate: (view: View) => void;
}) {
  const { t } = useI18n();
  const pointerNavRef = useRef(false);
  const activeOf = (v: View) => nav.view === v || (v === "projects" && nav.view === "project");
  const navigateIfNeeded = (view: View, active: boolean) => {
    if (!active) onNavigate(view);
  };

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="pointer-events-auto mx-auto grid max-w-[460px] grid-cols-4 gap-1.5 rounded-[26px] border border-line/75 bg-panel/88 p-1.5 shadow-[0_22px_80px_-34px_rgba(2,8,23,.95),0_0_0_1px_rgba(255,255,255,.035)] backdrop-blur-xl">
        {ITEMS.map((it) => {
          const active = activeOf(it.view);
          const Icon = it.icon;
          return (
            <button
              key={it.view}
              onPointerDown={(event) => {
                if (event.pointerType === "mouse" && event.button !== 0) return;
                pointerNavRef.current = true;
                window.setTimeout(() => {
                  pointerNavRef.current = false;
                }, 350);
                navigateIfNeeded(it.view, active);
              }}
              onClick={() => {
                if (pointerNavRef.current) {
                  pointerNavRef.current = false;
                  return;
                }
                navigateIfNeeded(it.view, active);
              }}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group relative flex h-[58px] min-w-0 touch-manipulation flex-col items-center justify-center gap-1 overflow-hidden rounded-[20px] px-1.5 text-center transition-all duration-150 ease-out will-change-transform active:scale-[0.985]",
                active
                  ? "text-ink shadow-[inset_0_1px_0_rgba(255,255,255,.08),0_14px_38px_-24px_rgba(96,165,250,.8)]"
                  : "text-muted hover:bg-panel2/60 hover:text-ink"
              )}
            >
              <span
                className={cn(
                  "absolute inset-0 rounded-[20px] bg-[linear-gradient(135deg,rgba(96,165,250,.20),rgba(129,140,248,.10)_52%,rgba(226,232,240,.08))] opacity-0 transition-opacity duration-150",
                  active && "opacity-100"
                )}
              />
              <span
                className={cn(
                  "absolute inset-x-5 top-0 h-px rounded-full bg-accent/0 transition-colors duration-150",
                  active && "bg-accent/70"
                )}
              />
              <span
                className={cn(
                  "relative grid h-7 w-7 place-items-center rounded-2xl border transition-all duration-150 ease-out",
                  active
                    ? "-translate-y-0.5 border-accent/25 bg-accent/14 text-accent shadow-[0_0_22px_rgba(96,165,250,.28)]"
                    : "border-transparent bg-transparent text-faint group-hover:border-line2 group-hover:bg-panel2 group-hover:text-ink"
                )}
              >
                <Icon size={18} strokeWidth={active ? 2.45 : 2} />
              </span>
              <span
                className={cn(
                  "relative max-w-full truncate text-[10px] font-semibold leading-none transition-colors duration-150 sm:text-[11px]",
                  active ? "text-ink" : "text-muted group-hover:text-ink"
                )}
              >
                {t(it.labelKey)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
