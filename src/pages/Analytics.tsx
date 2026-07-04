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
import { LabImport } from "../components/LabImport";
import type { JournalEntry, LabReport, LabValue, Settings } from "../lib/types";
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
  const insights = useMemo(() => buildInsights(inRange, settings, `Son ${range} gün`), [inRange, settings, range]);
  const healthInsights = useMemo(
    () => buildHealthInsights(inRange, settings, `Son ${range} gün`),
    [inRange, settings, range]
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
    () => (settings.experiments ?? []).map((e) => `${e.id}:${e.status}`).join("|"),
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
    journal.forEach((entry) => entry.routines.forEach((r) => r.label && set.add(r.label)));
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
    if (seriesMode === "morning") return [{ key: "sleepNorm", label: "Uyku", color: "#93c5fd", rawKey: "sleep" as const }, ...MORNING_METRICS];
    if (seriesMode === "evening") return CORE_METRICS;
    return [{ key: "sleepNorm", label: "Uyku", color: "#93c5fd", rawKey: "sleep" as const }, ...MORNING_METRICS, ...EVENING_METRICS];
  }, [seriesMode]);

  const driftData = useMemo(
    () => series.filter((s) => s.dayDrift != null).map((s) => ({ label: s.label, dayDrift: s.dayDrift, energyDrift: s.energyDrift })),
    [series]
  );

  const radar = useMemo(() => {
    const v = (n: number | null, max: number) => (n == null ? 0 : Math.round((n / max) * 100));
    return [
      { dim: "Uyku", value: v(stats.sleep, 9) },
      { dim: "Kalite", value: v(stats.quality, 10) },
      { dim: "Sabah E", value: v(stats.morningEnergy, 5) },
      { dim: "Akşam Ruh", value: v(stats.eveningMood, 5) },
      { dim: "Akşam E", value: v(stats.eveningEnergy, 5) },
      { dim: "Rutin", value: v(stats.routine, 1) },
    ];
  }, [stats]);

  const extras = [extraA, extraB].filter(Boolean);

  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">Cyllog inceleme</div>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Zaman içindeki değişim</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
              Tek tek günleri değil; birkaç haftalık kayıtlarındaki tekrarları ve kırılmaları gör.
            </p>
          </div>
          <Segmented<Range>
            value={range}
            onChange={setRange}
            options={[{ value: 7, label: "7 gün" }, { value: 14, label: "14 gün" }, { value: 30, label: "30 gün" }]}
          />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Uyku" value={stats.sleep != null ? `${stats.sleep}s` : "—"} sub={`eşik ${settings.goals.sleep}`} icon={<Moon size={16} />} accent="#93c5fd" />
        <Stat label="Sabah E" value={fmt(stats.morningEnergy)} sub="/5" icon={<TrendingUp size={16} />} accent="#38bdf8" />
        <Stat label="Akşam Ruh" value={fmt(stats.eveningMood)} sub="/5" icon={<TrendingUp size={16} />} accent="#60a5fa" />
        <Stat label="Akşam E" value={fmt(stats.eveningEnergy)} sub="/5" icon={<Activity size={16} />} accent="#818cf8" />
        <Stat label="Drift" value={stats.avgDayDrift != null ? `${stats.avgDayDrift > 0 ? "+" : ""}${stats.avgDayDrift}` : "—"} sub="sabah→akşam" icon={<Activity size={16} />} accent="#c084fc" />
        <Stat label="Çıktı" value={stats.tangibleRate != null ? `%${stats.tangibleRate}` : "—"} sub="iz bırakan gün" icon={<CheckCircle2 size={16} />} accent="#60a5fa" />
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
          const t = TONE[ins.tone];
          const Icon = t.icon;
          return (
            <Card key={ins.id} className={cn("border p-4", t.ring)}>
              <div className="flex items-start gap-2.5">
                <span className={t.cls}><Icon size={17} /></span>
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
              <Moon size={16} className="text-accent" /> Normalize edilmiş çoklu çizelge
            </h3>
            <p className="text-[12px] text-faint">Sabah ve akşam kotaları ayrı seriler. Uyku → sabah; rutin → akşam ilişkisi için bu ayrım gerekli.</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Segmented<SeriesMode>
              value={seriesMode}
              onChange={setSeriesMode}
              options={[
                { value: "both", label: "İkisi" },
                { value: "morning", label: "Sabah" },
                { value: "evening", label: "Akşam" },
              ]}
            />
            <div className="grid gap-2 sm:grid-cols-2">
            <Select value={extraA} onChange={(e) => setExtraA(e.target.value)}>
              <option value="">Ek rutin 1</option>
              {routineNames.map((name) => <option key={name} value={name}>{name}</option>)}
            </Select>
            <Select value={extraB} onChange={(e) => setExtraB(e.target.value)}>
              <option value="">Ek rutin 2</option>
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
            <Activity size={16} className="text-accent" /> Profil
          </h3>
          <p className="mb-2 text-[12px] text-faint">Ortalama (0–100)</p>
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
            <TrendingUp size={16} className="text-violet" /> Rutin yoğunluğu
          </h3>
          <p className="mb-3 text-[12px] text-faint">Seçtiğin rutinlerin ortalama yürütme skoru.</p>
          <div className="space-y-3">
            <MetricRow label="Toplam rutin" value={stats.routine} max={1} normalized />
            <MetricRow label="Hareket" value={stats.movement} max={1} normalized />
            <MetricRow label="Beslenme" value={stats.nutrition} max={1} normalized />
            <MetricRow label="Okuma" value={stats.reading} max={1} normalized />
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
  if (!report?.values.length) {
    return (
      <Card className="border-violet/20 bg-violet/5 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <HeartPulse size={16} className="text-violet" /> Sağlık paneli
            </h3>
            <p className="mt-1 text-[12px] text-muted">
              e-Nabız&apos;dan son kan tahlilini yükle; Cyllog değerleri enerji, odak ve uyku metriklerinle ilişkilendirir.
            </p>
          </div>
          <Button variant="primary" size="sm" onClick={onUpload}>
            <Upload size={15} /> Tahlil yükle
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <HeartPulse size={16} className="text-violet" /> Sağlık paneli
        </h3>
        <span className="text-[12px] text-faint">Tahlil: {report.date}</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {report.values.slice(0, 9).map((v) => (
          <LabValueBar key={String(v.code)} value={v} />
        ))}
      </div>
      <Button variant="soft" size="sm" className="mt-4" onClick={onUpload}>
        <Upload size={15} /> Yeni tahlil yükle
      </Button>
    </Card>
  );
}

function LabValueBar({ value }: { value: LabValue }) {
  const band = evaluateBand(value);
  const { refLow, refHigh } = value;
  let pct = 50;
  if (refLow != null && refHigh != null && refHigh > refLow) {
    pct = Math.min(100, Math.max(0, ((value.value - refLow) / (refHigh - refLow)) * 100));
  }
  const barColor =
    band === "low" || band === "high"
      ? "from-red-400 to-red-300"
      : band === "lowNormal" || band === "highNormal"
        ? "from-amber-300 to-amber-200"
        : "from-accent to-violet";

  return (
    <div className="rounded-xl border border-line/60 bg-canvas2/35 p-3">
      <div className="mb-1 flex items-center justify-between gap-2 text-[12px]">
        <span className="truncate font-medium text-ink">{value.name}</span>
        <span className="shrink-0 text-muted">
          {value.value} {value.unit}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className={cn("h-full rounded-full bg-gradient-to-r transition-all", barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1 text-[10px] text-faint">
        {refLow != null && refHigh != null ? `${refLow}–${refHigh} ${value.unit}` : "ref yok"}
        {band ? ` · ${bandLabel(band)}` : ""}
      </p>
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
  const enoughData = sampleSize >= 7;
  const primary = insights[0];
  const secondary = insights[1];
  const tangible = stats.tangibleRate != null ? `%${stats.tangibleRate}` : "belirsiz";
  const routine = displayNormalizedScore(stats.routine);

  return (
    <Card className="p-5">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <Info size={16} className="text-accent" /> Özet
      </h3>
      <p className="text-[12px] text-faint">
        {enoughData ? `${sampleSize} günlük kayıttan otomatik özet.` : `${sampleSize} kayıt var; sağlıklı özet için en az 7 kayıt gerekir.`}
      </p>
      <div className="mt-4 rounded-2xl border border-line bg-canvas2/45 p-4 text-[13px] leading-relaxed text-muted">
        {enoughData ? (
          <>
            <p>
              {primary
                ? primary.text
                : "Belirgin bir kırılma görünmüyor; kayıt akışı devam ettikçe sistem daha net örüntü çıkarır."}
            </p>
            {secondary && <p className="mt-2">{secondary.text}</p>}
            <p className="mt-2 text-ink/80">
              Kısa sonuç: somut çıktı oranı {tangible}, rutin ortalaması {routine}. Yorum, kayıtlar değiştikçe kendiliğinden yenilenir.
            </p>
          </>
        ) : (
          <p>
            Şimdilik kesin sonuç vermek yerine veri biriktirmek daha doğru. En az bir haftalık kayıt oluştuğunda ritim, çıktı ve rutin ilişkisi burada otomatik özetlenir.
          </p>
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
