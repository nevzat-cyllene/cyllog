import {
  Activity,
  BookOpen,
  FolderKanban,
  LayoutDashboard,
  Settings as SettingsIcon,
} from "lucide-react";
import type { View } from "../lib/types";
import { cn } from "../utils/cn";
import { Brand } from "./Brand";
import { CylleneTechLogo } from "./CylleneTechLogo";

export interface NavState {
  view: View;
  projectId?: string;
  date?: string;
}

const ITEMS: { view: View; label: string; icon: typeof Activity }[] = [
  { view: "dashboard", label: "Ana sayfa", icon: LayoutDashboard },
  { view: "projects", label: "Projeler", icon: FolderKanban },
  { view: "journal", label: "Günlük", icon: BookOpen },
  { view: "analytics", label: "İnceleme", icon: Activity },
  { view: "settings", label: "Ayarlar", icon: SettingsIcon },
];

export function Sidebar({
  nav,
  onNavigate,
}: {
  nav: NavState;
  onNavigate: (view: View) => void;
}) {
  const activeOf = (v: View) => nav.view === v || (v === "projects" && nav.view === "project");
  return (
    <aside className="sticky top-0 hidden h-screen w-[268px] shrink-0 flex-col border-r border-line bg-canvas/65 px-4 py-5 backdrop-blur-xl lg:flex">
      <button
        onClick={() => onNavigate("dashboard")}
        className="rounded-2xl border border-line/50 bg-panel/35 px-2 py-1 text-left transition-all hover:border-line2 hover:bg-panel2/50"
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
                  <div className={cn("transition-colors", active ? "text-ink" : "text-muted group-hover:text-ink")}>{it.label}</div>
                  <div className={cn("text-[11px] font-normal transition-colors", active ? "text-muted" : "text-faint group-hover:text-muted")}>
                  {it.view === "dashboard" && "bugün, odak, görünür çıktı"}
                  {it.view === "projects" && "ürün, ders, etkinlik, plan"}
                  {it.view === "journal" && "uyku, rutin, değerlendirme"}
                  {it.view === "analytics" && "örüntü, korelasyon, trend"}
                  {it.view === "settings" && "yedek, AI, tema, cloud"}
                </div>
              </div>
              {active && <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_14px_rgba(96,165,250,.8)]" />}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto pt-8 pb-2 flex flex-col items-center gap-3 text-center">
        <a href="https://cyllentech.com" target="_blank" rel="noopener noreferrer" className="w-44 opacity-90 transition-opacity hover:opacity-100">
          <CylleneTechLogo />
        </a>
        <div className="text-[10px] text-faint leading-tight">
          <p>Tüm hakları saklıdır.</p>
          <p>Bu bir <a href="https://cyllentech.com" target="_blank" rel="noopener noreferrer" className="hover:text-ink transition-colors">Cyllene Tech</a> ürünüdür.</p>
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
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-panel/96 shadow-[0_-10px_40px_-16px_rgba(2,8,23,.45)] backdrop-blur-xl pb-[env(safe-area-inset-bottom)] lg:hidden">
      {ITEMS.map((it) => {
        const active = nav.view === it.view || (it.view === "projects" && nav.view === "project");
        const Icon = it.icon;
        return (
          <button
            key={it.view}
            onClick={() => onNavigate(it.view)}
            className={cn(
              "relative flex min-h-[58px] flex-1 flex-col items-center justify-center gap-1 px-1 py-2 transition-all",
              active ? "text-accent" : "text-muted"
            )}
          >
            {active && (
              <span className="absolute inset-x-4 top-0 h-[2.5px] rounded-full bg-accent shadow-[0_0_14px_rgba(37,99,235,.55)]" />
            )}
            <span
              className={cn(
                "grid h-8 w-8 place-items-center rounded-xl transition-all",
                active
                  ? "bg-accent/12 text-accent shadow-[inset_0_0_0_1px_rgba(37,99,235,.18)]"
                  : "text-muted"
              )}
            >
              <Icon size={20} strokeWidth={active ? 2.25 : 2} />
            </span>
            <span
              className={cn(
                "text-[11px] font-semibold leading-none tracking-[-0.01em]",
                active ? "text-ink" : "text-muted"
              )}
            >
              {it.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
