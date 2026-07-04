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
  return (
    <nav
      style={{ backgroundColor: "var(--color-panel)" }}
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {ITEMS.map((it) => {
        const active = nav.view === it.view || (it.view === "projects" && nav.view === "project");
        const Icon = it.icon;
        return (
          <button
            key={it.view}
            onClick={() => onNavigate(it.view)}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-0.5 px-0.5 py-2 transition-colors sm:gap-1 sm:py-2.5",
              active ? "text-accent" : "text-muted"
            )}
          >
            <Icon size={18} strokeWidth={active ? 2.25 : 2} className="sm:hidden" />
            <Icon size={20} strokeWidth={active ? 2.25 : 2} className="hidden sm:block" />
            <span
              className={cn(
                "max-w-full truncate text-[10px] font-semibold sm:text-[11px]",
                active ? "text-accent" : "text-muted"
              )}
            >
              {t(it.labelKey)}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
