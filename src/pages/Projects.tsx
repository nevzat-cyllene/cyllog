import { useMemo, useState } from "react";
import {
  CalendarClock,
  Coins,
  FileUp,
  FolderKanban,
  ListChecks,
  Plus,
  Search,
} from "lucide-react";
import type { Project, ProjectStatus } from "../lib/types";
import type { WizardMode } from "../components/NewProjectWizard";
import { useData } from "../lib/storage";
import {
  Badge,
  Button,
  Chip,
  EmptyState,
  Input,
  ProgressBar,
  Segmented,
} from "../components/ui";
import { STATUS_META, STATUS_ORDER, TYPE_META } from "../lib/content";
import { relativeDay } from "../lib/date";
import { cn } from "../utils/cn";

type Sort = "recent" | "progress" | "deadline";

export function Projects({
  onOpenProject,
  onNewProject,
}: {
  onOpenProject: (id: string) => void;
  onNewProject: (mode?: WizardMode) => void;
}) {
  const { activeProjects } = useData();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<ProjectStatus | "all">("all");
  const [sort, setSort] = useState<Sort>("recent");

  const filtered = useMemo(() => {
    let list = activeProjects.filter((p) => {
      const matchesQ =
        !q ||
        `${p.title} ${p.pitch} ${p.description} ${p.tags.join(" ")}`
          .toLowerCase()
          .includes(q.toLowerCase());
      const matchesS = status === "all" || p.status === status;
      return matchesQ && matchesS;
    });
    list = [...list].sort((a, b) => {
      if (sort === "recent") return b.updatedAt.localeCompare(a.updatedAt);
      if (sort === "progress") return b.progress - a.progress;
      // deadline: soonest first, nulls last
      const ad = a.deadline ?? "9999";
      const bd = b.deadline ?? "9999";
      return ad.localeCompare(bd);
    });
    return list;
  }, [activeProjects, q, status, sort]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: activeProjects.length };
    for (const s of STATUS_ORDER) c[s] = activeProjects.filter((p) => p.status === s).length;
    return c;
  }, [activeProjects]);

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Proje ara… (isim, fikir, etiket)"
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Segmented<Sort>
            value={sort}
            onChange={setSort}
            options={[
              { value: "recent", label: "Yeni" },
              { value: "progress", label: "İlerleme" },
              { value: "deadline", label: "Tarih" },
            ]}
          />
          <Button variant="outline" size="md" onClick={() => onNewProject("file")} className="shrink-0">
            <FileUp size={16} /> <span className="hidden sm:inline">Dosya</span>
          </Button>
          <Button variant="primary" size="md" onClick={() => onNewProject("voice")} className="shrink-0">
            <Plus size={16} /> <span className="hidden sm:inline">Yeni</span>
          </Button>
        </div>
      </div>

      {/* Status filter */}
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        <Chip active={status === "all"} onClick={() => setStatus("all")}>
          Tümü ({counts.all})
        </Chip>
        {STATUS_ORDER.map((s) => (
          <Chip key={s} active={status === s} onClick={() => setStatus(s)}>
            {STATUS_META[s].label} ({counts[s] ?? 0})
          </Chip>
        ))}
      </div>

      {/* Grid */}
      {filtered.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => (
            <ProjectCard key={p.id} project={p} onOpen={() => onOpenProject(p.id)} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<FolderKanban size={22} />}
          title={q || status !== "all" ? "Eşleşen proje yok" : "Henüz proje yok"}
          text={
            q || status !== "all"
              ? "Filtreleri temizlemeyi dene."
              : "Tek tıkla yeni proje aç: SaaS, ders planı, çocuk etkinliği, içerik serisi, aile planı, kariyer dosyası veya kişisel yaşam sistemi."
          }
          action={
            <Button variant="primary" size="md" onClick={() => onNewProject("voice")}>
              <Plus size={16} /> Yeni proje aç
            </Button>
          }
        />
      )}
    </div>
  );
}

function ProjectCard({ project: p, onOpen }: { project: Project; onOpen: () => void }) {
  const st = STATUS_META[p.status];
  const doneM = p.milestones.filter((m) => m.done).length;
  return (
    <button
      onClick={onOpen}
      className="group relative flex h-full flex-col overflow-hidden rounded-[24px] border border-line bg-panel p-4 text-left transition-all duration-300 ease-[cubic-bezier(.2,.8,.2,1)] hover:-translate-y-[1px] hover:border-accent/22 hover:shadow-[0_24px_80px_-38px_rgba(96,165,250,.42)]"
    >
      <span
        className="absolute inset-x-0 top-0 h-1 opacity-80"
        style={{ background: p.accent }}
      />
      <div className="pointer-events-none absolute inset-0 opacity-100" style={{ background: `radial-gradient(520px 140px at 0% 0%, ${p.accent}10, transparent 52%)` }} />
      <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ background: `radial-gradient(420px 220px at 100% 100%, ${p.accent}14, transparent 60%)` }} />
      <div className="relative flex items-start gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-[15px] font-bold"
          style={{ background: `${p.accent}22`, color: p.accent }}
        >
          {(p.title || "?").slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold leading-tight">{p.title || "İsimsiz Proje"}</h3>
          <p className="mt-0.5 text-[12px] text-faint">{TYPE_META[p.type]}</p>
        </div>
        <Badge dot={st.dot}>{st.label}</Badge>
      </div>

      <p className="mt-3 line-clamp-2 min-h-[40px] text-[13px] leading-relaxed text-muted">
        {p.pitch || p.description || "Henüz bir pitch yazılmadı."}
      </p>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[12px]">
          <span className="text-faint">İlerleme</span>
          <span className="font-semibold">%{p.progress}</span>
        </div>
        <ProgressBar value={p.progress} accent={`linear-gradient(90deg, ${p.accent}, ${p.accent}99)`} />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted">
        {p.deadline && (
          <span className={cn("inline-flex items-center gap-1", nearDeadline(p.deadline) && "text-accent2")}>
            <CalendarClock size={13} /> {relativeDay(p.deadline)}
          </span>
        )}
        {p.budget != null && (
          <span className="inline-flex items-center gap-1">
            <Coins size={13} /> {p.budget.toLocaleString("tr-TR")} {p.currency}
          </span>
        )}
        {p.milestones.length > 0 && (
          <span className="inline-flex items-center gap-1">
            <ListChecks size={13} /> {doneM}/{p.milestones.length}
          </span>
        )}
      </div>

      {p.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {p.tags.slice(0, 4).map((t) => (
            <span key={t} className="rounded-md bg-panel2 px-1.5 py-0.5 text-[11px] text-faint">
              #{t}
            </span>
          ))}
        </div>
      )}
    </button>
  );
}

function nearDeadline(dateStr: string): boolean {
  const d = new Date(dateStr + "T00:00:00").getTime();
  const days = (d - Date.now()) / 86400000;
  return days >= 0 && days <= 7;
}
