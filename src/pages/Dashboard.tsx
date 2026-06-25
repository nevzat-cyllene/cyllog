import { useMemo } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Flame,
  Moon,
  PenLine,
  Plus,
  Target,
  TrendingUp,
} from "lucide-react";
import type { View } from "../lib/types";
import { useData } from "../lib/storage";
import { Badge, Button, Card, EmptyState, ProgressBar, Stat } from "../components/ui";
import { addDaysKey, dateKey, formatMedium, greeting, relativeDay } from "../lib/date";
import { STATUS_META, scienceNoteOfDay } from "../lib/content";
import { computeStreak, periodStats, routineScore } from "../lib/insights";
import { ParticleField } from "../components/ParticleField";
import Strands from "../components/Strands";

export function Dashboard({
  onOpenProject,
  onNewProject,
  onOpenEntry,
  onNavigate,
}: {
  onOpenProject: (id: string) => void;
  onNewProject: () => void;
  onOpenEntry: (date: string) => void;
  onNavigate: (v: View) => void;
}) {
  const { journal, activeProjects, settings } = useData();
  const today = dateKey();
  const note = scienceNoteOfDay();

  const byDate = useMemo(() => new Map(journal.map((e) => [e.date, e])), [journal]);
  const todayEntry = byDate.get(today);
  const yesterday = byDate.get(addDaysKey(today, -1));
  const streak = useMemo(() => computeStreak(journal), [journal]);
  const last7 = useMemo(() => journal.filter((e) => e.date >= addDaysKey(today, -6) && e.date <= today), [journal, today]);
  const stats7 = useMemo(() => periodStats(last7, settings), [last7, settings]);
  const focus = todayEntry?.nextDay || yesterday?.nextDay || "";
  const recent = useMemo(() => [...journal].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4), [journal]);
  const topProjects = useMemo(() => [...activeProjects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3), [activeProjects]);
  const rawFirstName = settings.name.trim().split(" ")[0];
  const firstName = rawFirstName ? rawFirstName.charAt(0).toLocaleUpperCase("tr-TR") + rawFirstName.slice(1) : "";

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,var(--color-panel)_0%,var(--color-canvas2)_54%,rgba(96,165,250,.08)_100%)] shadow-[0_22px_76px_-64px_rgba(2,8,23,.72)] ring-1 ring-line/25">
        <div className="pointer-events-none absolute inset-0 overflow-hidden opacity-60">
          <Strands
            colors={["#1326c5","#0908e8","#0805e3"]}
            count={3}
            speed={0.5}
            amplitude={1}
            waviness={1}
            thickness={0.7}
            glow={2.6}
            taper={3}
            spread={1}
            intensity={0.6}
            saturation={1.5}
            opacity={1}
            scale={1.5}
            glass={false}
            refraction={1}
            dispersion={1}
            glassSize={1}
          />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.07),transparent_36%,rgba(96,165,250,.07))]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.08fr)_380px] lg:p-10">
          <div className="flex min-w-0 flex-col justify-between">
            <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line/60 bg-canvas/30 px-3.5 py-2 text-[14px] font-semibold text-muted backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-accent" />
                {greeting()}{firstName ? ` ${firstName}` : ""}
            </p>
            <h2 className="mt-5 max-w-4xl font-display text-3xl font-semibold leading-[1.06] tracking-normal sm:text-5xl lg:text-[56px]">
              Girdi, ritim ve çıktı izini
              <br className="hidden sm:block" />
              <span className="grad-text-hero">aynı çalışma yüzeyinde birleştir.</span>
            </h2>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-muted sm:text-[15px]">
              Cyllog; günlük kayıtlarını, rutinlerini ve projelerini aynı sakin yüzeyde tutar. Yeterli iz biriktikçe tekrar eden yapıların nerede sonuç verdiğini, neyin işe yaradığını ve hangi kararların ilerleme ürettiğini daha net gösterir.
            </p>

            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button variant="primary" size="md" onClick={() => onOpenEntry(today)}>
                <PenLine size={16} /> {todayEntry ? "Bugünü güncelle" : "Bugünün günlüğü"}
              </Button>
              <span className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line/70 bg-canvas/25 px-3 text-[12px] font-medium text-muted backdrop-blur-sm">
                <Flame size={14} className="text-accent" /> {streak} gün seri
              </span>
            </div>

          </div>
          <div className="rounded-[24px] border border-line/35 bg-canvas/24 p-4 backdrop-blur-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-faint">Bugünün yüzeyi</div>
                <div className="mt-1 text-sm font-semibold text-ink">{formatMedium(today)}</div>
              </div>
              <Badge dot={todayEntry ? STATUS_META.building.dot : "#94a3b8"}>{todayEntry ? "kayıtlı" : "açık"}</Badge>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              <HeroSignal label="Seri" value={`${streak}`} sub="gün" />
              <HeroSignal label="Çıktı" value={stats7.tangibleRate != null ? `%${stats7.tangibleRate}` : "—"} sub="7g" />
              <HeroSignal label="Proje" value={`${activeProjects.length}`} sub="aktif" />
            </div>

            <div className="mt-4 rounded-2xl border border-line/35 bg-panel/28 p-4">
              <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold text-ink">
                <Target size={14} className="text-accent" /> Sıradaki odak
              </div>
              <p className="line-clamp-3 text-[13px] leading-relaxed text-muted">
                {focus || "Bugün için açık bir odak yok. Bir sonraki kayda kısa ve ölçülebilir bir iş bırak."}
              </p>
            </div>

            <div className="mt-4 flex items-start gap-3 border-t border-line/35 pt-4">
              <span className="mt-1 h-2 w-2 rounded-full bg-accent" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">{note.title}</div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{note.text}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat interactive={false} label="Seri" value={`${streak}`} sub="üst üste kayıt" icon={<Flame size={16} />} accent="#60a5fa" />
        <Stat interactive={false} label="Uyku (7g)" value={stats7.sleep != null ? `${stats7.sleep}s` : "—"} sub={`eşik ${settings.goals.sleep}s`} icon={<Moon size={16} />} accent="#93c5fd" />
        <Stat interactive={false} label="Çıktı" value={stats7.tangibleRate != null ? `%${stats7.tangibleRate}` : "—"} sub="iz bırakan gün" icon={<CheckCircle2 size={16} />} accent="#818cf8" />
        <Stat interactive={false} label="Aktif proje" value={`${activeProjects.length}`} sub="açık dosya" icon={<Target size={16} />} accent="#f8fafc" />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card interactive={false} className="p-5">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Target size={16} className="text-accent" /> Bugünün odağı
              </h3>
              {todayEntry && <Badge dot={STATUS_META.building.dot} className="border-accent/20 text-accent">kayıtlı</Badge>}
            </div>
            {focus ? (
              <p className="mt-3 text-[15px] leading-relaxed text-ink/90">{focus}</p>
            ) : (
              <p className="mt-3 text-sm text-muted">Bugün için net bir odak kaydı yok. Bir sonraki kaydında tek somut öncelik bırakırsan burada görünür.</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="soft" onClick={() => onOpenEntry(today)}>
                <PenLine size={14} /> {todayEntry ? "Güncelle" : "Bugünü planla"}
              </Button>
              {yesterday && <Button size="sm" variant="ghost" onClick={() => onOpenEntry(yesterday.date)}>Dünü aç</Button>}
            </div>
          </Card>

          <Card interactive={false} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Target size={16} className="text-accent" /> Açık projeler
              </h3>
              <button onClick={() => onNavigate("projects")} className="inline-flex items-center gap-1 text-[12px] text-faint hover:text-ink">Tümü <ArrowRight size={13} /></button>
            </div>
            {topProjects.length ? (
              <div className="space-y-2.5">
                {topProjects.map((p) => {
                  const st = STATUS_META[p.status];
                  return (
                    <button
                      key={p.id}
                      onClick={() => onOpenProject(p.id)}
                      className="relative flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-line bg-canvas2/45 p-3.5 text-left"
                    >
                      <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-panel2/70 text-[13px] font-semibold" style={{ color: p.accent }}>
                        {(p.title || "?").slice(0, 1).toUpperCase()}
                      </span>
                      <div className="relative min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{p.title || "İsimsiz"}</span>
                          <Badge dot={st.dot}>{st.label}</Badge>
                        </div>
                        <div className="mt-1.5"><ProgressBar value={p.progress} accent={`linear-gradient(90deg, ${p.accent}, #e2e8f0)`} /></div>
                      </div>
                      <span className="relative w-9 text-right text-sm font-semibold">{p.progress}%</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={<Target size={22} />} title="Henüz proje yok" text="SaaS, ders planı, etkinlik akışı, aile planı veya kişisel bir yaşam düzeni dosyası açabilirsin." action={<Button variant="primary" size="sm" onClick={onNewProject}><Plus size={15} /> İlk projeyi aç</Button>} />
            )}
          </Card>

          <Card interactive={false} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <BookOpen size={16} className="text-accent" /> Son kayıtlar
              </h3>
              <button onClick={() => onNavigate("journal")} className="inline-flex items-center gap-1 text-[12px] text-faint hover:text-ink">Günlük <ArrowRight size={13} /></button>
            </div>
            {recent.length ? (
              <div className="space-y-2">
                {recent.map((e) => {
                  const rs = routineScore(e);
                  return (
                    <button
                      key={e.id}
                      onClick={() => onOpenEntry(e.date)}
                      className="flex w-full items-center gap-3 rounded-2xl border border-line/70 bg-canvas2/35 px-3 py-3 text-left"
                    >
                      <div className="w-16 shrink-0">
                        <div className="text-[13px] font-medium">{relativeDay(e.date)}</div>
                        <div className="text-[11px] text-faint">{formatMedium(e.date)}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] text-muted">{e.comment || e.nextDay || "—"}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-[12px]">
                        {e.sleepHours != null && <span className="text-faint">{e.sleepHours}s</span>}
                        {rs != null && <span className="hidden text-faint sm:inline">R{Math.round(rs)}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState icon={<BookOpen size={22} />} title="Günlük boş" text="Her gün 1 dakika: uyku, rutin, değerlendirme ve yarın planı. Birkaç haftada anlamlı örüntü çıkar." action={<Button variant="primary" size="sm" onClick={() => onOpenEntry(today)}><PenLine size={15} /> İlk kaydı ekle</Button>} />
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <WeekPulse stats={stats7} onNavigate={() => onNavigate("analytics")} />
        </div>
      </div>
    </div>
  );
}

function HeroSignal({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-line/30 bg-panel/28 px-3 py-3">
      <div className="text-[11px] font-medium text-faint">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="text-lg font-semibold leading-none text-ink">{value}</span>
        <span className="text-[11px] text-faint">{sub}</span>
      </div>
    </div>
  );
}

function WeekPulse({ stats, onNavigate }: { stats: ReturnType<typeof periodStats>; onNavigate: () => void }) {
  const rows: { label: string; value: number | null; max: number; suffix: string; color: string }[] = [
    { label: "Uyku", value: stats.sleep, max: 9, suffix: "s", color: "#93c5fd" },
    { label: "Ruh", value: stats.mood, max: 5, suffix: "", color: "#60a5fa" },
    { label: "Enerji", value: stats.energy, max: 5, suffix: "", color: "#818cf8" },
    { label: "Odak", value: stats.focus, max: 5, suffix: "", color: "#e2e8f0" },
    { label: "Rutin", value: stats.routine, max: 10, suffix: "", color: "#38bdf8" },
  ];
  return (
    <Card interactive={false} className="p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <TrendingUp size={16} className="text-accent" /> Haftanın nabzı
        </h3>
        <button onClick={onNavigate} className="text-[12px] text-faint hover:text-ink">Detay</button>
      </div>
      <div className="space-y-3">
        {rows.map((r) => {
          const v = r.value;
          const pct = v == null ? 0 : (v / r.max) * 100;
          return (
            <div key={r.label}>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="text-muted">{r.label}</span>
                <span className="font-medium text-ink">{v == null ? "—" : `${v}${r.suffix}`}</span>
              </div>
              <ProgressBar value={pct} accent={`linear-gradient(90deg, ${r.color}, #f8fafc)`} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}
