import { useEffect, useRef, useState } from "react";
import { BookPlus, ChevronDown, FolderPlus, Moon, Plus, Settings, Sun } from "lucide-react";
import { Button } from "./ui";
import { formatLong, weekdayLong, dateKey } from "../lib/date";
import { cn } from "../utils/cn";
import { Brand, LogoMark } from "./Brand";

export function Topbar({
  title,
  onNewProject,
  onNewEntry,
  theme,
  onToggleTheme,
  onHome,
  onOpenSettings,
}: {
  title: string;
  onNewProject: () => void;
  onNewEntry: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onHome: () => void;
  onOpenSettings: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 -mx-4 mb-2 flex items-center justify-between gap-2 border-b border-line bg-canvas/80 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:gap-3 sm:px-6 sm:py-3">
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onHome}
          className="shrink-0 bg-transparent p-0 leading-none lg:hidden"
          aria-label="Ana sayfa"
        >
          <LogoMark compact />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight">{title}</h1>
          <p className="truncate text-[12px] text-faint">
            {weekdayLong(dateKey())} · {formatLong(dateKey())}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onOpenSettings}
          aria-label="Ayarlar"
          className="lg:hidden"
        >
          <Settings size={18} />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleTheme}
          aria-label="Tema değiştir"
          className="hidden sm:inline-flex"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </Button>

        <div className="relative" ref={ref}>
          <Button variant="primary" size="md" onClick={() => setMenu((m) => !m)}>
            <Plus size={16} />
            <span className="hidden sm:inline">Hızlı Ekle</span>
            <ChevronDown size={14} className={cn("transition-transform", menu && "rotate-180")} />
          </Button>
          {menu && (
            <div className="absolute right-0 top-12 z-50 w-56 animate-pop overflow-hidden rounded-xl border border-line bg-panel p-1.5 shadow-soft">
              <button
                type="button"
                onPointerUp={(e) => {
                  e.preventDefault();
                  setMenu(false);
                  window.setTimeout(() => onNewEntry(), 0);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-panel2"
              >
                <BookPlus size={17} className="text-accent" />
                <span className="text-left leading-tight">
                  Bugünün günlüğü
                  <span className="block text-[11px] text-faint">uyku · rutin · plan</span>
                </span>
              </button>
              <button
                type="button"
                onPointerUp={(e) => {
                  e.preventDefault();
                  setMenu(false);
                  window.setTimeout(() => onNewProject(), 0);
                }}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink hover:bg-panel2"
              >
                <FolderPlus size={17} className="text-accent2" />
                <span className="text-left leading-tight">
                  Yeni proje
                  <span className="block text-[11px] text-faint">fikir → plan → lansman</span>
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
