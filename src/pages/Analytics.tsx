import { useMemo, useState } from "react";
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
  Info,
  Moon,
  TrendingUp,
} from "lucide-react";
import { useData } from "../lib/storage";
import { Card, Segmented, Select, Stat } from "../components/ui";
import { buildInsights, dailySeries, namedRoutineValue, periodStats } from "../lib/insights";
import { addDaysKey, dateKey } from "../lib/date";
import type { Insight } from "../lib/insights";
import { cn } from "../utils/cn";

type Range = 7 | 14 | 30;

const TONE: Record<Insight["tone"], { icon: typeof Info; cls: string; ring: string }> = {
  good: { icon: CheckCircle2, cls: "text-accent", ring: "border-accent/20 bg-accent/5" },
  warn: { icon: AlertTriangle, cls: "text-sky-300", ring: "border-sky-300/18 bg-sky-300/5" },
  info: { icon: Info, cls: "text-violet", ring: "border-violet/20 bg-violet/5" },
  neutral: { icon: Activity, cls: "text-muted", ring: "border-line" },
};

const CORE_METRICS = [
  { key: "sleepNorm", label: "Uyku", color: "#93c5fd", rawKey: "sleep" as const },
  { key: "moodNorm", label: "Ruh hali", color: "#60a5fa", rawKey: "mood" as const },
  { key: "energyNorm", label: "Enerji", color: "#818cf8", rawKey: "energy" as const },
  { key: "focusNorm", label: "Odak", color: "#e2e8f0", rawKey: "focus" as const },
];

export function Analytics() {
  const { journal, settings } = useData();
  const [range, setRange] = useState<Range>(14);
  const [extraA, setExtraA] = useState<string>("");
  const [extraB, setExtraB] = useState<string>("");
  const today = dateKey();
  const from = addDaysKey(today, -(range - 1));

  const inRange = useMemo(() => journal.filter((e) => e.date >= from && e.date <= today), [journal, from, today]);
  const stats = useMemo(() => periodStats(inRange, settings), [inRange, settings]);
  const series = useMemo(() => dailySeries(journal, range), [journal, range]);
  const insights = useMemo(() => buildInsights(inRange, settings, `Son ${range} gün`), [inRange, settings, range]);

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
      };
      for (const name of routineNames) {
        row[`routine:${name}`] = normalize(entry ? namedRoutineValue(entry, [name]) : null, 10);
      }
      return row;
    });
  }, [journal, routineNames, series]);

  const radar = useMemo(() => {
    const v = (n: number | null, max: number) => (n == null ? 0 : Math.round((n / max) * 100));
    return [
      { dim: "Uyku", value: v(stats.sleep, 9) },
      { dim: "Kalite", value: v(stats.quality, 10) },
      { dim: "Rutin", value: v(stats.routine, 10) },
      { dim: "Ruh", value: v(stats.mood, 5) },
      { dim: "Enerji", value: v(stats.energy, 5) },
      { dim: "Odak", value: v(stats.focus, 5) },
    ];
  }, [stats]);

  const extras = [extraA, extraB].filter(Boolean);

  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">Cyllog Pattern Review</div>
            <h2 className="mt-1 text-2xl font-semibold tracking-tight">Zaman içinde ilişki ve değişim</h2>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
              Amaç, tek tek günleri yorumlamak değil; birkaç hafta içinde tekrar eden eşlikleri ve kırılmaları görünür kılmak.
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
        <Stat label="Ruh" value={fmt(stats.mood)} sub="/5" icon={<TrendingUp size={16} />} accent="#60a5fa" />
        <Stat label="Enerji" value={fmt(stats.energy)} sub="/5" icon={<Activity size={16} />} accent="#818cf8" />
        <Stat label="Odak" value={fmt(stats.focus)} sub="/5" icon={<Activity size={16} />} accent="#f8fafc" />
        <Stat label="Rutin" value={stats.routine != null ? `${stats.routine}` : "—"} sub="/10" icon={<Activity size={16} />} accent="#38bdf8" />
        <Stat label="Çıktı" value={stats.tangibleRate != null ? `%${stats.tangibleRate}` : "—"} sub="iz bırakan gün" icon={<CheckCircle2 size={16} />} accent="#60a5fa" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {insights.map((ins) => {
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
            <p className="text-[12px] text-faint">Varsayılan 4 temel seri açık. Ekstra iki rutin daha ekleyebilirsin. Tüm çizgiler 0–100 bandına normalize edilir.</p>
          </div>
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
        <div className="mt-4 h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={lineData} margin={{ top: 5, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-line)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "var(--color-faint)", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis domain={[0, 100]} tick={{ fill: "var(--color-faint)", fontSize: 11 }} axisLine={false} tickLine={false} width={34} />
              <Tooltip content={<ChartTooltip />} />
              {CORE_METRICS.map((metric) => (
                <Line key={metric.key} type="monotone" dataKey={metric.key} name={metric.label} stroke={metric.color} strokeWidth={2.1} connectNulls dot={false} />
              ))}
              {extras.map((name, index) => (
                <Line key={name} type="monotone" dataKey={`routine:${name}`} name={name} stroke={["#22d3ee", "#c084fc"][index % 2]} strokeWidth={1.8} strokeDasharray={index === 0 ? "6 4" : "3 4"} connectNulls dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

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
            <MetricRow label="Toplam rutin" value={stats.routine} max={10} />
            <MetricRow label="Hareket" value={stats.movement} max={10} />
            <MetricRow label="Beslenme" value={stats.nutrition} max={10} />
            <MetricRow label="Okuma" value={stats.reading} max={10} />
          </div>
        </Card>
      </div>

      <AnalysisSummary sampleSize={inRange.length} stats={stats} insights={insights} />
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
  const routine = stats.routine != null ? `${stats.routine}/10` : "belirsiz";

  return (
    <Card className="p-5">
      <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
        <Info size={16} className="text-accent" /> Sistem yorumu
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

function MetricRow({ label, value, max }: { label: string; value: number | null; max: number }) {
  const pct = value == null ? 0 : (value / max) * 100;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[12px]">
        <span className="text-muted">{label}</span>
        <span className="font-medium text-ink">{value == null ? "—" : value}</span>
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
