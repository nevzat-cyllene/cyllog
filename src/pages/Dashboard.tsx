import { useEffect, useMemo } from "react";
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
import type { ProjectStatus, View } from "../lib/types";
import { useData } from "../lib/storage";
import { Badge, Button, Card, EmptyState, ProgressBar, Stat } from "../components/ui";
import { addDaysKey, dateKey, formatMedium, relativeDay } from "../lib/date";
import { STATUS_META, scienceNoteIndex } from "../lib/content";
import { computeStreak, periodStats, routineScore } from "../lib/insights";
import {
  isSlotComplete,
  suggestedNextSlot,
  type CheckInSlot,
} from "../lib/journalCheckIns";
import { cn } from "../utils/cn";
import { ParticleField } from "../components/ParticleField";
import { ExperimentSuggestionCard } from "../components/ExperimentCards";
import { HealthSetupPrompt } from "../components/HealthSetupPrompt";
import { isHealthProfileComplete } from "../lib/labParse";
import {
  acceptSuggestedExperiment,
  dismissSuggestedExperiment,
  suggestedExperiment,
} from "../lib/experiments";
import { runExperimentLifecycle } from "../lib/experimentLifecycle";
import { useI18n } from "../lib/i18n/I18nContext";
import type { MessageKey } from "../lib/i18n/messages";

function greetingKey(): MessageKey {
  const h = new Date().getHours();
  if (h < 6) return "greeting.night";
  if (h < 12) return "greeting.morning";
  if (h < 18) return "greeting.day";
  return "greeting.evening";
}

function statusKey(status: ProjectStatus): MessageKey {
  return `status.${status}` as MessageKey;
}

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
  const { journal, activeProjects, settings, updateSettings } = useData();
  const { t, language } = useI18n();
  const today = dateKey();
  const noteI = scienceNoteIndex();
  const noteTitle = t(`science.${noteI}.title` as MessageKey);
  const noteText = t(`science.${noteI}.text` as MessageKey);

  const byDate = useMemo(() => new Map(journal.map((e) => [e.date, e])), [journal]);
  const todayEntry = byDate.get(today);
  const yesterday = byDate.get(addDaysKey(today, -1));
  const streak = useMemo(() => computeStreak(journal), [journal]);
  const last7 = useMemo(
    () => journal.filter((e) => e.date >= addDaysKey(today, -6) && e.date <= today),
    [journal, today]
  );
  const stats7 = useMemo(() => periodStats(last7, settings), [last7, settings]);
  const focus = todayEntry?.nextDay || yesterday?.nextDay || "";
  const recent = useMemo(
    () => [...journal].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4),
    [journal]
  );
  const topProjects = useMemo(
    () => [...activeProjects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3),
    [activeProjects]
  );
  const rawFirstName = settings.name.trim().split(" ")[0];
  const locale = language === "en" ? "en-US" : language === "ku" ? "ku" : "tr-TR";
  const firstName = rawFirstName
    ? rawFirstName.charAt(0).toLocaleUpperCase(locale) + rawFirstName.slice(1)
    : "";
  const nextSlot = suggestedNextSlot(todayEntry);

  const slotQuota = (slot: CheckInSlot) =>
    slot === "morning" ? t("slot.morningQuota") : slot === "evening" ? t("slot.eveningQuota") : t("slot.midday");

  const journalCta = !todayEntry
    ? nextSlot === "evening"
      ? t("slot.eveningQuota")
      : t("slot.morningQuota")
    : nextSlot
      ? slotQuota(nextSlot)
      : t("dash.updateToday");

  const pendingExperiment = useMemo(() => suggestedExperiment(settings), [settings]);
  const healthProfileComplete = useMemo(() => isHealthProfileComplete(settings), [settings]);

  const experimentKey = useMemo(
    () => (settings.experiments ?? []).map((e) => `${e.id}:${e.status}:${e.language ?? ""}`).join("|"),
    [settings.experiments]
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const patch = await runExperimentLifecycle(settings, journal);
      if (!cancelled && patch) updateSettings(patch);
    })();
    return () => {
      cancelled = true;
    };
  }, [journal, experimentKey, settings.language, settings, updateSettings]);

  const relDay = (key: string) => {
    const todayKey = dateKey();
    const d = (() => {
      const a = new Date(key + "T12:00:00").getTime();
      const b = new Date(todayKey + "T12:00:00").getTime();
      return Math.round((b - a) / 86400000);
    })();
    if (d === 0) return t("relative.today");
    if (d === 1) return t("relative.yesterday");
    if (d === -1) return t("relative.tomorrow");
    if (d > 0 && d <= 7) return t("relative.daysAgo", { n: d });
    return relativeDay(key, language);
  };

  return (
    <div className="min-w-0 space-y-4 sm:space-y-5">
      <section className="relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,var(--color-panel)_0%,var(--color-canvas2)_54%,rgba(96,165,250,.08)_100%)] shadow-[0_22px_76px_-64px_rgba(2,8,23,.72)] ring-1 ring-line/25 sm:rounded-[28px]">
        <ParticleField className="opacity-90" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(255,255,255,.07),transparent_36%,rgba(96,165,250,.07))]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

        <div className="relative grid gap-5 p-4 sm:gap-8 sm:p-6 lg:grid-cols-[minmax(0,1.08fr)_380px] lg:p-10">
          <div className="flex min-w-0 flex-col justify-between">
            <div className="min-w-0">
              <p className="inline-flex max-w-full items-center gap-2 rounded-full border border-line/60 bg-canvas/30 px-3 py-1.5 text-[13px] font-semibold text-muted backdrop-blur-sm sm:px-3.5 sm:py-2 sm:text-[14px]">
                <span className="h-2 w-2 shrink-0 rounded-full bg-accent" />
                <span className="truncate">
                  {t(greetingKey())}
                  {firstName ? ` ${firstName}` : ""}
                </span>
              </p>
              <h2 className="mt-4 font-display text-[1.65rem] font-semibold leading-[1.12] tracking-normal sm:mt-5 sm:text-4xl lg:text-[56px] lg:leading-[1.06]">
                {t("dash.hero1")}{" "}
                <span className="grad-text-hero">{t("dash.hero2")}</span>
              </h2>
              <p className="mt-4 text-[13px] leading-6 text-muted sm:mt-5 sm:max-w-2xl sm:text-sm sm:leading-7">
                {t("dash.heroSub")}
              </p>
            </div>

            <div className="mt-5 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <Button variant="primary" size="md" className="w-full sm:w-auto" onClick={() => onOpenEntry(today)}>
                <PenLine size={16} /> {journalCta}
              </Button>
              <span className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-line/70 bg-canvas/25 px-3 text-[12px] font-medium text-muted backdrop-blur-sm sm:w-auto sm:justify-start">
                <Flame size={14} className="text-accent" /> {t("dash.daysStreak", { n: streak })}
              </span>
            </div>
          </div>
          <div className="min-w-0 rounded-2xl border border-line/35 bg-canvas/24 p-3.5 backdrop-blur-md sm:rounded-[24px] sm:p-4">
            <div className="flex items-start justify-between gap-2 sm:gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-faint sm:text-[11px] sm:tracking-[0.16em]">
                  {t("dash.todaySurface")}
                </div>
                <div className="mt-1 truncate text-sm font-semibold text-ink">{formatMedium(today, language)}</div>
              </div>
              <Badge dot={todayEntry ? STATUS_META.building.dot : "#94a3b8"} className="shrink-0">
                {todayEntry ? t("dash.recorded") : t("dash.open")}
              </Badge>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              <CheckInBadge label={t("slot.morning")} done={todayEntry ? isSlotComplete(todayEntry, "morning") : false} />
              <CheckInBadge label={t("slot.evening")} done={todayEntry ? isSlotComplete(todayEntry, "evening") : false} />
            </div>

            <div className="mt-4 grid grid-cols-3 gap-1.5 sm:mt-5 sm:gap-2">
              <HeroSignal label={t("dash.streak")} value={`${streak}`} sub={t("dash.days")} />
              <HeroSignal
                label={t("dash.output")}
                value={stats7.tangibleRate != null ? `%${stats7.tangibleRate}` : "—"}
                sub={t("dash.period7d")}
              />
              <HeroSignal
                label={t("dash.project")}
                value={`${activeProjects.length}`}
                sub={t("dash.active")}
                onClick={() => onNavigate("projects")}
              />
            </div>

            <div className="mt-3 rounded-xl border border-line/35 bg-panel/28 p-3 sm:mt-4 sm:rounded-2xl sm:p-4">
              <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold text-ink">
                <Target size={14} className="shrink-0 text-accent" /> {t("dash.nextFocus")}
              </div>
              <p className="text-[13px] leading-relaxed text-muted sm:line-clamp-3">
                {focus || t("dash.noFocus")}
              </p>
            </div>

            <div className="mt-3 flex items-start gap-2.5 border-t border-line/35 pt-3 sm:mt-4 sm:gap-3 sm:pt-4">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-accent" />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-faint sm:text-[11px] sm:tracking-[0.14em]">
                  {noteTitle}
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-muted sm:text-[12.5px]">{noteText}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <HealthSetupPrompt
        hasHealthProfile={healthProfileComplete}
        onOpenSettings={() => onNavigate("settings")}
      />

      {pendingExperiment && (
        <ExperimentSuggestionCard
          experiment={pendingExperiment}
          onAccept={() => updateSettings(acceptSuggestedExperiment(settings, pendingExperiment.id))}
          onDismiss={() => updateSettings(dismissSuggestedExperiment(settings, pendingExperiment.id))}
        />
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        <Stat interactive={false} label={t("dash.series")} value={`${streak}`} sub={t("dash.seriesSub")} icon={<Flame size={16} />} accent="#60a5fa" />
        <Stat
          interactive={false}
          label={t("dash.sleep7d")}
          value={stats7.sleep != null ? `${stats7.sleep} ${t("unit.hour")}` : "—"}
          sub={t("dash.threshold", { n: settings.goals.sleep })}
          icon={<Moon size={16} />}
          accent="#93c5fd"
        />
        <Stat
          interactive={false}
          label={t("dash.output")}
          value={stats7.tangibleRate != null ? `%${stats7.tangibleRate}` : "—"}
          sub={t("dash.outputSub")}
          icon={<CheckCircle2 size={16} />}
          accent="#818cf8"
        />
        <Stat
          label={t("dash.activeProjects")}
          value={`${activeProjects.length}`}
          sub={t("dash.tapOpen")}
          icon={<Target size={16} />}
          accent="#f8fafc"
          onClick={() => onNavigate("projects")}
        />
      </div>

      <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 sm:space-y-5 lg:col-span-2">
          <Card interactive={false} className="min-w-0 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Target size={16} className="text-accent" /> {t("dash.todayFocus")}
              </h3>
              {todayEntry && (
                <Badge dot={STATUS_META.building.dot} className="border-accent/20 text-accent">
                  {t("dash.recorded")}
                </Badge>
              )}
            </div>
            {focus ? (
              <p className="mt-3 break-words text-[14px] leading-relaxed text-ink/90 sm:text-[15px]">{focus}</p>
            ) : (
              <p className="mt-3 text-[13px] leading-relaxed text-muted sm:text-sm">{t("dash.noFocusDetail")}</p>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button size="sm" variant="soft" className="w-full sm:w-auto" onClick={() => onOpenEntry(today)}>
                <PenLine size={14} />{" "}
                {todayEntry && nextSlot ? slotQuota(nextSlot) : todayEntry ? t("dash.update") : t("dash.planToday")}
              </Button>
              {yesterday && (
                <Button size="sm" variant="ghost" className="w-full sm:w-auto" onClick={() => onOpenEntry(yesterday.date)}>
                  {t("dash.openYesterday")}
                </Button>
              )}
            </div>
          </Card>

          <Card interactive={false} className="min-w-0 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <Target size={16} className="text-accent" /> {t("dash.openProjects")}
              </h3>
              <button
                onClick={() => onNavigate("projects")}
                className="inline-flex shrink-0 items-center gap-1 text-[12px] text-faint hover:text-ink"
              >
                {t("dash.all")} <ArrowRight size={13} />
              </button>
            </div>
            {topProjects.length ? (
              <div className="space-y-2.5">
                {topProjects.map((p) => {
                  const st = STATUS_META[p.status];
                  return (
                    <button
                      key={p.id}
                      onClick={() => onOpenProject(p.id)}
                      className="relative flex w-full items-center gap-2.5 overflow-hidden rounded-2xl border border-line bg-canvas2/45 p-3 text-left sm:gap-3 sm:p-3.5"
                    >
                      <span
                        className="relative grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-panel2/70 text-[12px] font-semibold sm:h-10 sm:w-10 sm:text-[13px]"
                        style={{ color: p.accent }}
                      >
                        {(p.title || "?").slice(0, 1).toUpperCase()}
                      </span>
                      <div className="relative min-w-0 flex-1">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                          <span className="truncate text-[13px] font-medium sm:text-sm">
                            {p.title || t("projects.untitled")}
                          </span>
                          <Badge dot={st.dot} className="w-fit shrink-0">
                            {t(statusKey(p.status))}
                          </Badge>
                        </div>
                        <div className="mt-1.5">
                          <ProgressBar value={p.progress} accent={`linear-gradient(90deg, ${p.accent}, #e2e8f0)`} />
                        </div>
                      </div>
                      <span className="relative shrink-0 text-[12px] font-semibold sm:w-9 sm:text-right sm:text-sm">
                        {p.progress}%
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<Target size={22} />}
                title={t("dash.noProjects")}
                text={t("dash.noProjectsHint")}
                action={
                  <Button variant="primary" size="sm" onClick={onNewProject}>
                    <Plus size={15} /> {t("dash.firstProject")}
                  </Button>
                }
              />
            )}
          </Card>

          <Card interactive={false} className="min-w-0 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <BookOpen size={16} className="text-accent" /> {t("dash.recentEntries")}
              </h3>
              <button
                onClick={() => onNavigate("journal")}
                className="inline-flex shrink-0 items-center gap-1 text-[12px] text-faint hover:text-ink"
              >
                {t("dash.journal")} <ArrowRight size={13} />
              </button>
            </div>
            {recent.length ? (
              <div className="space-y-2">
                {recent.map((e) => {
                  const rs = routineScore(e);
                  return (
                    <button
                      key={e.id}
                      onClick={() => onOpenEntry(e.date)}
                      className="flex w-full flex-col gap-2 rounded-2xl border border-line/70 bg-canvas2/35 px-3 py-3 text-left sm:flex-row sm:items-center sm:gap-3"
                    >
                      <div className="flex w-full shrink-0 items-center justify-between sm:block sm:w-16">
                        <div className="text-[13px] font-medium">{relDay(e.date)}</div>
                        <div className="text-[11px] text-faint">{formatMedium(e.date, language)}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[13px] leading-relaxed text-muted sm:truncate sm:leading-normal">
                          {e.comment || e.nextDay || "—"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2 text-[12px]">
                        {e.sleepHours != null && (
                          <span className="text-faint">{t("dash.sleepHours", { n: e.sleepHours })}</span>
                        )}
                        {rs != null && <span className="text-faint">R{Math.round(rs * 10)}</span>}
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                icon={<BookOpen size={22} />}
                title={t("dash.journalEmpty")}
                text={t("dash.journalEmptyHint")}
                action={
                  <Button variant="primary" size="sm" onClick={() => onOpenEntry(today)}>
                    <PenLine size={15} /> {t("dash.firstEntry")}
                  </Button>
                }
              />
            )}
          </Card>
        </div>

        <div className="min-w-0 space-y-4 sm:space-y-5">
          <WeekPulse stats={stats7} onNavigate={() => onNavigate("analytics")} />
        </div>
      </div>
    </div>
  );
}

function CheckInBadge({ label, done }: { label: string; done: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium sm:text-[11px]",
        done ? "border-good/30 bg-good/10 text-good" : "border-line/60 bg-canvas2/40 text-faint"
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", done ? "bg-good" : "bg-faint")} />
      {label}
    </span>
  );
}

function HeroSignal({
  label,
  value,
  sub,
  onClick,
}: {
  label: string;
  value: string;
  sub: string;
  onClick?: () => void;
}) {
  const clickable = Boolean(onClick);
  const className = cn(
    "min-w-0 rounded-xl border border-line/30 bg-panel/28 px-2 py-2.5 sm:rounded-2xl sm:px-3 sm:py-3",
    clickable && "cursor-pointer transition-colors hover:border-accent/40 hover:bg-panel/45"
  );
  if (clickable) {
    return (
      <button type="button" onClick={onClick} className={cn(className, "text-left")}>
        <div className="truncate text-[10px] font-medium text-faint sm:text-[11px]">{label}</div>
        <div className="mt-1 flex items-baseline gap-1">
          <span className="truncate text-base font-semibold leading-none text-ink sm:text-lg">{value}</span>
          <span className="shrink-0 text-[10px] text-faint sm:text-[11px]">{sub}</span>
        </div>
      </button>
    );
  }
  return (
    <div className={className}>
      <div className="truncate text-[10px] font-medium text-faint sm:text-[11px]">{label}</div>
      <div className="mt-1 flex items-baseline gap-1">
        <span className="truncate text-base font-semibold leading-none text-ink sm:text-lg">{value}</span>
        <span className="shrink-0 text-[10px] text-faint sm:text-[11px]">{sub}</span>
      </div>
    </div>
  );
}

function WeekPulse({ stats, onNavigate }: { stats: ReturnType<typeof periodStats>; onNavigate: () => void }) {
  const { t } = useI18n();
  const rows: { label: string; value: number | null; max: number; suffix: string; color: string }[] = [
    { label: t("dash.sleep"), value: stats.sleep, max: 9, suffix: t("unit.hour"), color: "#93c5fd" },
    { label: t("dash.morningE"), value: stats.morningEnergy, max: 5, suffix: "", color: "#38bdf8" },
    { label: t("dash.eveningMood"), value: stats.eveningMood, max: 5, suffix: "", color: "#60a5fa" },
    { label: t("dash.eveningE"), value: stats.eveningEnergy, max: 5, suffix: "", color: "#818cf8" },
    { label: t("dash.drift"), value: stats.avgDayDrift, max: 4, suffix: "", color: "#c084fc" },
    { label: t("dash.routine"), value: stats.routine, max: 10, suffix: "", color: "#38bdf8" },
  ];
  return (
    <Card interactive={false} className="min-w-0 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <TrendingUp size={16} className="text-accent" /> {t("dash.weekPulse")}
        </h3>
        <button onClick={onNavigate} className="text-[12px] text-faint hover:text-ink">
          {t("dash.detail")}
        </button>
      </div>
      <div className="space-y-3">
        {rows.map((r) => {
          const v = r.value;
          const isDrift = r.label === t("dash.drift");
          const pct = v == null ? 0 : isDrift ? ((v + 4) / 8) * 100 : (v / r.max) * 100;
          const display = v == null ? "—" : isDrift ? `${v > 0 ? "+" : ""}${v}` : `${v}${r.suffix}`;
          return (
            <div key={r.label}>
              <div className="mb-1 flex items-center justify-between text-[12px]">
                <span className="text-muted">{r.label}</span>
                <span className="font-medium text-ink">{display}</span>
              </div>
              <ProgressBar value={pct} accent={`linear-gradient(90deg, ${r.color}, #f8fafc)`} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}
