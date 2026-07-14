import { useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  HeartPulse,
  Info,
  Keyboard,
  Moon,
  TrendingUp,
  Upload,
} from "lucide-react";
import { useData } from "../lib/storage";
import { Card, Segmented, Select, Stat, Button } from "../components/ui";
import { AIPanel } from "../components/AIPanel";
import { analyzeWeek } from "../lib/ai";
import { buildInsights, dailySeries, namedRoutineNormalizedValue, periodStats } from "../lib/insights";
import { displayNormalizedScore } from "../lib/routineUnits";
import { addDaysKey, dateKey, weekKey } from "../lib/date";
import type { Insight } from "../lib/insights";
import { cn } from "../utils/cn";
import { runExperimentLifecycle } from "../lib/experimentLifecycle";
import {
  activeExperiment,
  completedExperiments,
  dropCompletedExperiment,
  experimentProgress,
  keepCompletedExperiment,
} from "../lib/experiments";
import {
  ExperimentProgressRow,
  ExperimentResultCard,
} from "../components/ExperimentCards";
import { buildHealthInsights } from "../lib/healthInsights";
import { bandLabel, evaluateBand, latestLabReport } from "../lib/labParse";
import { labEvidenceText, problemLabValues } from "../lib/labEvidence";
import { LabImport } from "../components/LabImport";
import type { AppLanguage, JournalEntry, LabReport, LabValue, Settings } from "../lib/types";
import { useI18n } from "../lib/i18n/I18nContext";

type Range = 7 | 14 | 30;
type SeriesMode = "evening" | "morning" | "both";

const TONE: Record<Insight["tone"], { icon: typeof Info; cls: string; ring: string }> = {
  good: { icon: CheckCircle2, cls: "text-accent", ring: "border-accent/20 bg-accent/5" },
  warn: { icon: AlertTriangle, cls: "text-sky-300", ring: "border-sky-300/18 bg-sky-300/5" },
  info: { icon: Info, cls: "text-violet", ring: "border-violet/20 bg-violet/5" },
  neutral: { icon: Activity, cls: "text-muted", ring: "border-line" },
};

const EVENING_METRICS = [
  { key: "eveningMoodNorm", label: "Akşam ruh", color: "#60a5fa", rawKey: "eveningMood" as const },
  { key: "eveningEnergyNorm", label: "Akşam enerji", color: "#818cf8", rawKey: "eveningEnergy" as const },
  { key: "eveningFocusNorm", label: "Akşam odak", color: "#e2e8f0", rawKey: "eveningFocus" as const },
];

const MORNING_METRICS = [
  { key: "morningMoodNorm", label: "Sabah ruh", color: "#38bdf8", rawKey: "morningMood" as const },
  { key: "morningEnergyNorm", label: "Sabah enerji", color: "#22d3ee", rawKey: "morningEnergy" as const },
];

const CORE_METRICS = [
  { key: "sleepNorm", label: "Uyku", color: "#93c5fd", rawKey: "sleep" as const },
  ...EVENING_METRICS,
];

export function Analytics() {
  const { journal, settings, updateSettings } = useData();
  const { t } = useI18n();
  const [labImportOpen, setLabImportOpen] = useState(false);
  const [range, setRange] = useState<Range>(14);
  const [seriesMode, setSeriesMode] = useState<SeriesMode>("both");
  const [extraA, setExtraA] = useState<string>("");
  const [extraB, setExtraB] = useState<string>("");
  const today = dateKey();
  const from = addDaysKey(today, -(range - 1));

  const inRange = useMemo(() => journal.filter((e) => e.date >= from && e.date <= today), [journal, from, today]);
  const stats = useMemo(() => periodStats(inRange, settings), [inRange, settings]);
  const series = useMemo(() => dailySeries(journal, range), [journal, range]);
  const rangeLabel = t("analytics.daysN", { n: range });
  const insights = useMemo(() => buildInsights(inRange, settings, rangeLabel), [inRange, settings, rangeLabel]);
  const healthInsights = useMemo(
    () => buildHealthInsights(inRange, settings, rangeLabel),
    [inRange, settings, rangeLabel]
  );
  const allInsights = useMemo(() => [...healthInsights, ...insights], [healthInsights, insights]);
  const latestLab = useMemo(() => latestLabReport(settings), [settings]);

  const saveLabReport = (report: LabReport) => {
    const reports = settings.labReports ?? [];
    updateSettings({ labReports: [...reports.filter((r) => r.id !== report.id), report] });
  };

  const runningExperiment = useMemo(() => activeExperiment(settings), [settings]);
  const experimentProgressInfo = useMemo(
    () => (runningExperiment ? experimentProgress(runningExperiment, journal) : null),
    [runningExperiment, journal]
  );
  const finishedExperiments = useMemo(() => completedExperiments(settings), [settings]);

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
  }, [journal, experimentKey, settings, updateSettings]);

  const routineNames = useMemo(() => {
    const set = new Set<string>();
    journal.forEach((entry) => entry.routines.forEach((r) => r.value != null && r.label && set.add(r.label)));
    return Array.from(set);
  }, [journal]);

  const lineData = useMemo(() => {
    const byDate = new Map(journal.map((e) => [e.date, e]));
    return series.map((s) => {
      const entry = byDate.get(s.date);
      const normalize = (value: number | null, max: number) => (value == null ? null : Math.round((value / max) * 100));
      const row: Record<string, string | number | null> = {
        label: s.label,
        date: s.date,
        sleepNorm: normalize(s.sleep, 10),
        moodNorm: normalize(s.mood, 5),
        energyNorm: normalize(s.energy, 5),
        focusNorm: normalize(s.focus, 5),
        morningMoodNorm: normalize(s.morningMood, 5),
        morningEnergyNorm: normalize(s.morningEnergy, 5),
        eveningMoodNorm: normalize(s.eveningMood, 5),
        eveningEnergyNorm: normalize(s.eveningEnergy, 5),
        eveningFocusNorm: normalize(s.eveningFocus, 5),
        dayDrift: s.dayDrift,
        energyDrift: s.energyDrift,
      };
      for (const name of routineNames) {
        const norm = entry ? namedRoutineNormalizedValue(entry, [name]) : null;
        row[`routine:${name}`] = norm == null ? null : Math.round(norm * 100);
      }
      return row;
    });
  }, [journal, routineNames, series]);

  const activeMetrics = useMemo(() => {
    const sleep = { key: "sleepNorm", label: t("dash.sleep"), color: "#93c5fd", rawKey: "sleep" as const };
    const morning = MORNING_METRICS.map((m) => ({
      ...m,
      label: m.key === "morningEnergyNorm" ? t("dash.morningE") : m.label,
    }));
    const evening = EVENING_METRICS.map((m) => ({
      ...m,
      label:
        m.key === "eveningMoodNorm"
          ? t("dash.eveningMood")
          : m.key === "eveningEnergyNorm"
            ? t("dash.eveningE")
            : m.label,
    }));
    if (seriesMode === "morning") return [sleep, ...morning];
    if (seriesMode === "evening") return [sleep, ...evening];
    return [sleep, ...morning, ...evening];
  }, [seriesMode, t]);

  const driftData = useMemo(
    () => series.filter((s) => s.dayDrift != null).map((s) => ({ label: s.label, dayDrift: s.dayDrift, energyDrift: s.energyDrift })),
    [series]
  );

  const radar = useMemo(() => {
    const v = (n: number | null, max: number) => (n == null ? 0 : Math.round((n / max) * 100));
    return [
      { dim: t("dash.sleep"), value: v(stats.sleep, 9) },
      { dim: t("analytics.quality"), value: v(stats.quality, 10) },
      { dim: t("dash.morningE"), value: v(stats.morningEnergy, 5) },
      { dim: t("dash.eveningMood"), value: v(stats.eveningMood, 5) },
      { dim: t("dash.eveningE"), value: v(stats.eveningEnergy, 5) },
      { dim: t("dash.routine"), value: v(stats.routine, 1) },
    ];
  }, [stats, t]);

  const extras = [extraA, extraB].filter(Boolean);

  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">{t("analytics.title")}</div>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">{t("analytics.subtitle")}</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">{t("analytics.desc")}</p>
          </div>
          <Segmented<Range>
            value={range}
            onChange={setRange}
            options={[
              { value: 7, label: t("analytics.daysN", { n: 7 }) },
              { value: 14, label: t("analytics.daysN", { n: 14 }) },
              { value: 30, label: t("analytics.daysN", { n: 30 }) },
            ]}
          />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label={t("dash.sleep")} value={stats.sleep != null ? `${stats.sleep} ${t("unit.hour")}` : "—"} sub={t("analytics.thresholdShort", { n: settings.goals.sleep })} icon={<Moon size={16} />} accent="#93c5fd" />
        <Stat label={t("dash.morningE")} value={fmt(stats.morningEnergy)} sub="/5" icon={<TrendingUp size={16} />} accent="#38bdf8" />
        <Stat label={t("dash.eveningMood")} value={fmt(stats.eveningMood)} sub="/5" icon={<TrendingUp size={16} />} accent="#60a5fa" />
        <Stat label={t("dash.eveningE")} value={fmt(stats.eveningEnergy)} sub="/5" icon={<Activity size={16} />} accent="#818cf8" />
        <Stat label={t("dash.drift")} value={stats.avgDayDrift != null ? `${stats.avgDayDrift > 0 ? "+" : ""}${stats.avgDayDrift}` : "—"} sub={t("analytics.driftSub")} icon={<Activity size={16} />} accent="#c084fc" />
        {stats.typingWpm != null && (
          <Stat label={t("analytics.typingWpm")} value={`${stats.typingWpm}`} sub={t("analytics.typingWpmSub")} icon={<Keyboard size={16} />} accent="#22d3ee" />
        )}
        <Stat label={t("dash.output")} value={stats.tangibleRate != null ? `%${stats.tangibleRate}` : "—"} sub={t("analytics.outputSub")} icon={<CheckCircle2 size={16} />} accent="#60a5fa" />
      </div>

      <HealthPanel
        report={latestLab}
        onUpload={() => setLabImportOpen(true)}
      />

      {runningExperiment && experimentProgressInfo && (
        <ExperimentProgressRow
          experiment={runningExperiment}
          day={experimentProgressInfo.day}
          dataPoints={experimentProgressInfo.dataPoints}
        />
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {finishedExperiments.map((exp) => (
          <ExperimentResultCard
            key={exp.id}
            experiment={exp}
            onKeep={() => updateSettings(keepCompletedExperiment(settings, exp.id))}
            onDrop={() => updateSettings(dropCompletedExperiment(settings, exp.id))}
          />
        ))}
        {allInsights.map((ins) => {
          const tone = TONE[ins.tone];
          const Icon = tone.icon;
          return (
            <Card key={ins.id} className={cn("border p-4", tone.ring)}>
              <div className="flex items-start gap-2.5">
                <span className={tone.cls}><Icon size={17} /></span>
                <div>
                  <h4 className="text-[13px] font-semibold text-ink">{ins.title}</h4>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{ins.text}</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-5 lg:col-span-2">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
              <Moon size={16} className="text-accent" /> {t("analytics.chartTitle")}
            </h3>
            <p className="text-[12px] text-faint">{t("analytics.chartHint")}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Segmented<SeriesMode>
              value={seriesMode}
              onChange={setSeriesMode}
              options={[
                { value: "both", label: t("analytics.both") },
                { value: "morning", label: t("analytics.morning") },
                { value: "evening", label: t("analytics.evening") },
              ]}
            />
            <div className="grid gap-2 sm:grid-cols-2">
            <Select value={extraA} onChange={(e) => setExtraA(e.target.value)}>
              <option value="">{t("analytics.extraRoutine1")}</option>
              {routineNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </Select>
            <Select value={extraB} onChange={(e) => setExtraB(e.target.value)}>
              <option value="">{t("analytics.extraRoutine2")}</option>
              {routineNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </Select>
            </div>
          </div>
        </div>
        <div className="mt-4 h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={lineData} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--color-faint)", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis domain={[0, 100]} tick={{ fill: "var(--color-faint)", fontSize: 11 }} axisLine={false} tickLine={false} width={34} />
              <Tooltip content={<ChartTooltip />} />
              {activeMetrics.map((metric) => (
                <Line key={metric.key} type="monotone" dataKey={metric.key} name={metric.label} stroke={metric.color} strokeWidth={2.1} connectNulls dot={false} />
              ))}
              {extras.map((name, index) => (
                <Line key={name} type="monotone" dataKey={`routine:${name}`} name={name} stroke={["#22d3ee", "#c084fc"][index % 2]} strokeWidth={1.8} strokeDasharray={index === 0 ? "6 4" : "3 4"} connectNulls dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {driftData.length >= 3 && (
        <Card className="p-5">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <TrendingUp size={16} className="text-violet" /> Gün içi drift (sabah → akşam)
          </h3>
          <p className="mb-3 text-[12px] text-faint">Pozitif: gün içi toparlanma. Negatif: gün içi düşüş.</p>
          <div className="h-[200px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={driftData} margin={{ top: 5, right: 12, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "var(--color-faint)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis domain={[-4, 4]} tick={{ fill: "var(--color-faint)", fontSize: 11 }} axisLine={false} tickLine={false} width={28} />
                <Tooltip content={<ChartTooltip />} />
                <Line type="monotone" dataKey="dayDrift" name="Ruh drift" stroke="#c084fc" strokeWidth={2.2} connectNulls dot={false} />
                <Line type="monotone" dataKey="energyDrift" name="Enerji drift" stroke="#818cf8" strokeWidth={1.8} strokeDasharray="5 4" connectNulls dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <WeeklyReviewPanel
        inRange={inRange}
        settings={settings}
        today={today}
        updateSettings={updateSettings}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <Activity size={16} className="text-accent" /> {t("analytics.profile")}
          </h3>
          <p className="mb-2 text-[12px] text-faint">{t("analytics.avg0100")}</p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke="var(--color-line)" />
                <PolarAngleAxis dataKey="dim" tick={{ fill: "var(--color-muted)", fontSize: 11 }} />
                <Radar dataKey="value" stroke="#60a5fa" fill="#60a5fa" fillOpacity={0.22} strokeWidth={2} />
                <Tooltip content={<ChartTooltip />} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
            <TrendingUp size={16} className="text-violet" /> {t("analytics.routineDensity")}
          </h3>
          <p className="mb-3 text-[12px] text-faint">{t("analytics.routineDensityHint")}</p>
          <div className="space-y-3">
            <MetricRow label={t("analytics.totalRoutine")} value={stats.routine} max={1} normalized />
            <MetricRow label={t("analytics.movement")} value={stats.movement} max={1} normalized />
            <MetricRow label={t("analytics.nutrition")} value={stats.nutrition} max={1} normalized />
            <MetricRow label={t("analytics.reading")} value={stats.reading} max={1} normalized />
          </div>
        </Card>
      </div>

      <AnalysisSummary sampleSize={inRange.length} stats={stats} insights={allInsights} />

      <LabImport
        open={labImportOpen}
        onClose={() => setLabImportOpen(false)}
        settings={settings}
        onSave={saveLabReport}
      />
    </div>
  );
}

function HealthPanel({
  report,
  onUpload,
}: {
  report: ReturnType<typeof latestLabReport>;
  onUpload: () => void;
}) {
  const { t, language } = useI18n();
  if (!report?.values.length) {
    return (
      <Card className="border-violet/20 bg-violet/5 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <HeartPulse size={16} className="text-violet" /> {t("analytics.healthPanel")}
            </h3>
            <p className="mt-1 text-[12px] text-muted">{t("analytics.healthEmpty")}</p>
          </div>
          <Button variant="primary" size="sm" onClick={onUpload}>
            <Upload size={15} /> {t("analytics.uploadLab")}
          </Button>
        </div>
      </Card>
    );
  }

  const problems = problemLabValues(report.values);

  return (
    <Card className="p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <HeartPulse size={16} className="text-violet" /> {t("analytics.healthPanel")}
        </h3>
        <span className="text-[12px] text-faint">{t("analytics.labDate", { date: report.date })}</span>
      </div>
      <p className="mb-3 text-[12px] leading-relaxed text-muted">{t("health.panel.disclaimer")}</p>

      {problems.length === 0 ? (
        <div className="rounded-xl border border-line2 bg-panel2 px-3.5 py-3 text-[13px] text-muted">
          {t("health.panel.allOk")}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-faint">
            {t("health.panel.onlyFlags", { n: problems.length })}
          </p>
          {problems.map((v) => (
            <ProblemLabCard key={String(v.code) + v.name} value={v} language={language} />
          ))}
        </div>
      )}

      <Button variant="soft" size="sm" className="mt-4" onClick={onUpload}>
        <Upload size={15} /> {t("analytics.newLab")}
      </Button>
    </Card>
  );
}

function ProblemLabCard({ value, language }: { value: LabValue; language: AppLanguage }) {
  const { t } = useI18n();
  const band = evaluateBand(value);
  const evidence = labEvidenceText(value, language);
  const { refLow, refHigh } = value;

  return (
    <div className="rounded-xl border border-line2 bg-canvas2/50 p-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-[13px] font-semibold text-ink">{value.name}</span>
        <span className="text-[13px] font-medium text-accent2">
          {value.value} {value.unit}
          {band ? ` · ${bandLabel(band)}` : ""}
        </span>
      </div>
      <p className="mt-0.5 text-[11px] text-faint">
        {refLow != null && refHigh != null
          ? t("health.panel.refRange", { low: refLow, high: refHigh, unit: value.unit })
          : t("analytics.noRef")}
      </p>
      {evidence && (
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{evidence}</p>
      )}
    </div>
  );
}

function AnalysisSummary({
  sampleSize,
  stats,
  insights,
}: {
  sampleSize: number;
  stats: ReturnType<typeof periodStats>;
  insights: Insight[];
}) {
  const { t } = useI18n();
  const enoughData = sampleSize >= 7;
  const primary = insights[0];
  const secondary = insights[1];
  const tangible = stats.tangibleRate != null ? `%${stats.tangibleRate}` : "—";
  const routine = displayNormalizedScore(stats.routine);

  return (
    <Card className="p-5">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <Info size={16} className="text-accent" /> {t("analytics.summary")}
      </h3>
      <p className="text-[12px] text-faint">
        {enoughData
          ? t("analytics.summaryEnough", { n: sampleSize })
          : t("analytics.summaryNeed", { n: sampleSize })}
      </p>
      <div className="mt-4 rounded-2xl border border-line bg-canvas2/45 p-4 text-[13px] leading-relaxed text-muted">
        {enoughData ? (
          <>
            <p>{primary ? primary.text : t("analytics.summaryNoBreak")}</p>
            {secondary && <p className="mt-2">{secondary.text}</p>}
            <p className="mt-2 text-ink/80">
              {t("analytics.summaryShort", { tangible, routine })}
            </p>
          </>
        ) : (
          <p>{t("analytics.summaryWait")}</p>
        )}
      </div>
    </Card>
  );
}

function MetricRow({
  label,
  value,
  max,
  normalized = false,
}: {
  label: string;
  value: number | null;
  max: number;
  normalized?: boolean;
}) {
  const pct = value == null ? 0 : (value / max) * 100;
  const display =
    value == null ? "—" : normalized ? `${Math.round(value * 100)}%` : String(value);
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[12px]">
        <span className="text-muted">{label}</span>
        <span className="font-medium text-ink">{display}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-gradient-to-r from-accent to-violet transition-all duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function fmt(n: number | null): string {
  return n == null ? "—" : `${n}`;
}

interface TipPayload {
  name?: string;
  value?: number | string | null;
  color?: string;
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: TipPayload[]; label?: string | number }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl border border-line bg-panel px-3 py-2 text-[12px] shadow-soft">
      <div className="mb-1 font-medium text-ink">{label}</div>
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-medium text-ink">{p.value ?? "—"}</span>
        </div>
      ))}
    </div>
  );
}

function WeeklyReviewPanel({
  inRange,
  settings,
  today,
  updateSettings,
}: {
  inRange: JournalEntry[];
  settings: Settings;
  today: string;
  updateSettings: (patch: Partial<Settings> | ((prev: Settings) => Partial<Settings>)) => void;
}) {
  const { t } = useI18n();
  const wk = weekKey(today);
  return (
    <AIPanel
      title={t("analytics.weeklyReview")}
      description={inRange.length >= 7 ? t("analytics.weeklyAuto") : t("analytics.need7")}
      autoRun={inRange.length >= 7 && settings.weeklyReview?.weekKey !== wk}
      runKey={wk}
      initialResult={
        settings.weeklyReview?.weekKey === wk
          ? {
              ok: true,
              text: settings.weeklyReview.text,
              source: settings.weeklyReview.source,
            }
          : null
      }
      idleMessage={t("analytics.need7idle")}
      onResult={(r) =>
        updateSettings({
          weeklyReview: {
            weekKey: wk,
            text: r.text,
            source: r.source,
            createdAt: new Date().toISOString(),
          },
        })
      }
      run={() => analyzeWeek(settings, inRange)}
    />
  );
}
