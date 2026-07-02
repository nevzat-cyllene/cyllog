import { useEffect, useRef, useState } from "react";
import { BookPlus, ChevronDown, FolderPlus, Moon, Plus, Sun } from "lucide-react";
import { Button } from "./ui";
import { formatLong, weekdayLong, dateKey } from "../lib/date";
import { cn } from "../utils/cn";
import { LogoMark } from "./Brand";

export function Topbar({
  title,
  onNewProject,
  onNewEntry,
  theme,
  onToggleTheme,
  onHome,
}: {
  title: string;
  onNewProject: () => void;
  onNewEntry: () => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onHome: () => void;
}) {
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

  const pickEntry = () => {
    setMenu(false);
    onNewEntry();
  };

  const pickProject = () => {
    setMenu(false);
    onNewProject();
  };

  return (
    <header className="sticky top-0 z-50 -mx-4 mb-2 flex items-center justify-between gap-2 border-b border-line bg-canvas/95 px-4 py-2.5 backdrop-blur-md sm:-mx-6 sm:gap-3 sm:px-6 sm:py-3">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onHome}
          className="shrink-0 bg-transparent p-0 leading-none lg:hidden"
          aria-label="Ana sayfa"
        >
          <LogoMark compact />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">{title}</h1>
          <p className="hidden truncate text-[12px] text-faint sm:block">
            {weekdayLong(dateKey())} · {formatLong(dateKey())}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleTheme}
          aria-label="Tema değiştir"
          className="hidden sm:inline-flex"
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </Button>

        <div ref={ref} className="relative">
          <Button
            type="button"
            variant="primary"
            size="sm"
            aria-expanded={menu}
            aria-haspopup="menu"
            aria-label="Hızlı ekle"
            onClick={() => setMenu((open) => !open)}
            className="shrink-0 gap-1 px-2.5 sm:h-10 sm:gap-1.5 sm:px-4"
          >
            <Plus size={16} className="shrink-0" />
            <span className="text-[12px] font-semibold text-slate-950 sm:hidden">Ekle</span>
            <span className="hidden text-sm font-semibold text-slate-950 sm:inline">Hızlı Ekle</span>
            <ChevronDown size={14} className={cn("shrink-0 transition-transform", menu && "rotate-180")} />
          </Button>

          {menu && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+6px)] z-[60] w-56 overflow-hidden rounded-xl border border-line bg-panel p-1.5 shadow-soft animate-pop"
            >
              <button
                type="button"
                role="menuitem"
                onClick={pickEntry}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink active:bg-panel2 sm:hover:bg-panel2"
              >
                <BookPlus size={17} className="shrink-0 text-accent" />
                <span className="text-left leading-tight">
                  Bugünün günlüğü
                  <span className="block text-[11px] text-faint">uyku · rutin · plan</span>
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={pickProject}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink active:bg-panel2 sm:hover:bg-panel2"
              >
                <FolderPlus size={17} className="shrink-0 text-accent2" />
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
