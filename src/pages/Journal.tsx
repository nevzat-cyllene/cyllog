import { useMemo, useState } from "react";
import { Activity, BarChart3, ChevronLeft, ChevronRight, Moon, PenLine, Plus, Target, Zap } from "lucide-react";
import { useData } from "../lib/storage";
import { Button, Card, EmptyState } from "../components/ui";
import {
  addDaysKey,
  dateKey,
  formatLong,
  formatMonthYear,
  keyToDate,
  weekdayLabelsMonFirst,
} from "../lib/date";
import { routineScore } from "../lib/insights";
import { displayNormalizedScore } from "../lib/routineUnits";
import { getEveningMetrics, getMorningMetrics } from "../lib/journalCheckIns";
import { cn } from "../utils/cn";
import { useI18n } from "../lib/i18n/I18nContext";

function moodColor(m: number | null): string {
  if (m == null) return "var(--color-line2)";
  const map = ["#64646f", "#f43f5e", "#fb923c", "#facc15", "#a3e635", "#34d399"];
  return map[Math.max(1, Math.min(5, m))];
}
export function Journal({
  onOpenEntry,
}: {
  onOpenEntry: (date: string) => void;
}) {
  const { journal } = useData();
  const { t, language } = useI18n();
  const today = dateKey();
  const WD = weekdayLabelsMonFirst(language);
  const byDate = useMemo(() => new Map(journal.map((e) => [e.date, e])), [journal]);

  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const last10Series = useMemo(() => {
    const keys = Array.from({ length: 10 }, (_, index) => addDaysKey(today, index - 9));
    return keys.map((key) => {
      const entry = byDate.get(key);
      return {
        date: key,
        entry,
        sleep: entry?.sleepHours ?? null,
        routine: entry ? routineScore(entry) : null,
        mood: entry ? getEveningMetrics(entry).mood : null,
        energy: entry ? getEveningMetrics(entry).energy : null,
        focus: entry ? getEveningMetrics(entry).focus ?? null : null,
        morningEnergy: entry ? getMorningMetrics(entry).energy : null,
        output: entry?.tangibleOutput || entry?.wins.trim() ? 1 : entry ? 0 : null,
      };
    });
  }, [byDate, today]);

  const last10 = useMemo(
    () => last10Series.map((row) => row.entry).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry)),
    [last10Series]
  );

  const summary = useMemo(() => {
    const avg = (values: (number | null)[]) => {
      const clean = values.filter((v): v is number => v != null);
      if (!clean.length) return null;
      return Math.round((clean.reduce((a, b) => a + b, 0) / clean.length) * 10) / 10;
    };
    const outputDays = last10.filter((entry) => entry.tangibleOutput || entry.wins.trim()).length;
    return {
      count: last10.length,
      sleep: avg(last10.map((entry) => entry.sleepHours)),
      routine: avg(last10.map(routineScore)),
      mood: avg(last10.map((entry) => getEveningMetrics(entry).mood)),
      energy: avg(last10.map((entry) => getEveningMetrics(entry).energy)),
      outputRate: last10.length ? Math.round((outputDays / last10.length) * 100) : null,
      focus: avg(last10.map((entry) => getEveningMetrics(entry).focus ?? null)),
      morningEnergy: avg(last10.map((entry) => getMorningMetrics(entry).energy)),
    };
  }, [last10]);

  const monthName = formatMonthYear(cursor.y, cursor.m, language);

  // Build calendar grid (Mon-based)
  const firstDay = new Date(cursor.y, cursor.m, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(dateKey(new Date(cursor.y, cursor.m, d)));
  }

  const shift = (delta: number) => {
    let m = cursor.m + delta;
    let y = cursor.y;
    if (m < 0) { m = 11; y--; }
    if (m > 11) { m = 0; y++; }
    setCursor({ y, m });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      {/* Calendar */}
      <div className="lg:col-span-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold capitalize">{monthName}</h3>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={() => shift(-1)}><ChevronLeft size={16} /></Button>
              <Button variant="ghost" size="icon" onClick={() => shift(1)}><ChevronRight size={16} /></Button>
            </div>
          </div>
          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center text-[11px] text-faint">
            {WD.map((w) => <div key={w}>{w}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((key, i) => {
              if (!key) return <div key={i} />;
              const entry = byDate.get(key);
              const day = keyToDate(key).getDate();
              const isToday = key === today;
              const isFuture = key > today;
              return (
                <button
                  key={key}
                  onClick={() => onOpenEntry(key)}
                  className={cn(
                    "relative grid aspect-square place-items-center rounded-lg text-[12px] transition-colors",
                    isToday && "ring-1 ring-accent",
                    entry ? "bg-panel2 font-medium" : "text-faint hover:bg-panel2/50",
                    isFuture && "opacity-35"
                  )}
                  style={entry ? { color: moodColor(getEveningMetrics(entry).mood) } : undefined}
                  title={entry ? formatLong(key, language) : t("journal.add")}
                >
                  {day}
                  {entry && (
                    <span
                      className="absolute bottom-1 h-1 w-1 rounded-full"
                      style={{ background: moodColor(getEveningMetrics(entry).mood) }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <Button variant="primary" size="md" className="mt-4 w-full" onClick={() => onOpenEntry(today)}>
            <Plus size={16} /> {byDate.get(today) ? t("dash.updateToday") : t("journal.add")}
          </Button>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-faint">
            <span>{t("journal.moodLegend")}</span>
            {[5, 4, 3, 2, 1].map((m) => (
              <span key={m} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full" style={{ background: moodColor(m) }} />
                {m}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Last 10 days summary */}
      <div className="lg:col-span-3">
        {last10.length ? (
          <Card className="overflow-hidden p-0">
            <div className="border-b border-line bg-canvas2/35 px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-faint">
                    {t("journal.last10Eyebrow")}
                  </p>
                  <h3 className="mt-1 text-xl font-semibold tracking-tight">{t("journal.last10Title")}</h3>
                </div>
                <span className="rounded-full border border-line bg-panel/70 px-3 py-1 text-[12px] text-faint">
                  {t("journal.recordsCount", { n: summary.count })}
                </span>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              <div className="grid gap-3 xl:grid-cols-3">
                <AnalysisTile
                  icon={<Moon size={17} />}
                  label={t("journal.sleepCurve")}
                  value={summary.sleep != null ? `${summary.sleep}s` : "—"}
                  sub={trendLabel(last10Series.map((row) => row.sleep), "s", t)}
                  values={last10Series.map((row) => row.sleep)}
                  max={10}
                  accent="#2563eb"
                />
                <AnalysisTile
                  icon={<Target size={17} />}
                  label={t("journal.outputDensity")}
                  value={summary.outputRate != null ? `%${summary.outputRate}` : "—"}
                  sub={t("journal.outputDays", { n: last10Series.filter((row) => row.output === 1).length })}
                  values={last10Series.map((row) => row.output)}
                  max={1}
                  accent="#4f46e5"
                  bars
                />
                <AnalysisTile
                  icon={<Zap size={17} />}
                  label={t("journal.routineScore")}
                  value={displayNormalizedScore(summary.routine)}
                  sub={trendLabel(last10Series.map((row) => (row.routine != null ? row.routine * 10 : null)), "", t)}
                  values={last10Series.map((row) => (row.routine != null ? row.routine * 10 : null))}
                  max={10}
                  accent="#0ea5e9"
                />
                <AnalysisTile
                  icon={<Activity size={17} />}
                  label={t("journal.moodEnergy")}
                  value={`${summary.mood ?? "—"} / ${summary.energy ?? "—"}`}
                  sub={t("journal.twoSeries")}
                  values={last10Series.map((row) => row.mood)}
                  secondValues={last10Series.map((row) => row.energy)}
                  max={5}
                  accent="#7c3aed"
                />
                <AnalysisTile
                  icon={<BarChart3 size={17} />}
                  label={t("journal.focusBand")}
                  value={summary.focus != null ? `${summary.focus}/5` : "—"}
                  sub={volatilityLabel(last10Series.map((row) => row.focus), t)}
                  values={last10Series.map((row) => row.focus)}
                  max={5}
                  accent="#334155"
                />
                <DistributionTile
                  label={t("journal.distribution")}
                  series={last10Series.map((row) => ({
                    hasEntry: Boolean(row.entry),
                    output: row.output === 1,
                    date: row.date,
                  }))}
                  legendOutput={t("journal.distOutput")}
                  legendEntry={t("journal.distEntry")}
                  legendEmpty={t("journal.distEmpty")}
                />
              </div>

              <div className="mt-4 rounded-2xl border border-line bg-canvas2/35 p-4">
                <p className="text-[12.5px] leading-relaxed text-muted">{t("journal.panelNote")}</p>
              </div>
            </div>
          </Card>
        ) : (
          <EmptyState
            icon={<PenLine size={22} />}
            title={t("journal.emptyTitle")}
            text={t("journal.emptyHint")}
            action={
              <Button variant="primary" size="md" onClick={() => onOpenEntry(today)}>
                <Plus size={16} /> {t("journal.firstEntry")}
              </Button>
            }
          />
        )}
      </div>
    </div>
  );
}

function AnalysisTile({
  icon,
  label,
  value,
  sub,
  values,
  secondValues,
  max,
  accent,
  bars,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  values: (number | null)[];
  secondValues?: (number | null)[];
  max: number;
  accent: string;
  bars?: boolean;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-4 shadow-soft">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-faint">
            <span style={{ color: accent }}>{icon}</span>
            {label}
          </div>
          <div className="mt-2 text-2xl font-semibold tracking-tight text-ink">{value}</div>
          <p className="mt-0.5 text-[12px] text-muted">{sub}</p>
        </div>
        <span className="rounded-full border border-line bg-canvas2/60 px-2 py-0.5 text-[10px] text-faint">10g</span>
      </div>
      <div className="mt-4 h-16">
        {bars ? <MiniBars values={values} accent={accent} /> : <Sparkline values={values} secondValues={secondValues} max={max} accent={accent} />}
      </div>
    </div>
  );
}

function DistributionTile({
  label,
  series,
  legendOutput,
  legendEntry,
  legendEmpty,
}: {
  label: string;
  series: { hasEntry: boolean; output: boolean; date: string }[];
  legendOutput: string;
  legendEntry: string;
  legendEmpty: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4 shadow-soft">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-faint">{label}</div>
      <div className="mt-4 grid grid-cols-10 gap-1.5">
        {series.map((item) => (
          <div
            key={item.date}
            className={cn(
              "h-12 rounded-xl border",
              item.output
                ? "border-accent/30 bg-accent/25"
                : item.hasEntry
                  ? "border-line2 bg-canvas2"
                  : "border-line bg-transparent opacity-40"
            )}
            title={item.date}
          />
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3 text-[11px] text-faint">
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-accent/40" />{legendOutput}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-canvas2 ring-1 ring-line2" />{legendEntry}</span>
        <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm border border-line" />{legendEmpty}</span>
      </div>
    </div>
  );
}

function Sparkline({ values, secondValues, max, accent }: { values: (number | null)[]; secondValues?: (number | null)[]; max: number; accent: string }) {
  const buildPath = (items: (number | null)[]) => {
    const points = items
      .map((value, index) => {
        if (value == null) return null;
        const x = (index / Math.max(1, items.length - 1)) * 100;
        const y = 56 - (Math.max(0, Math.min(max, value)) / max) * 48;
        return [x, y] as const;
      })
      .filter((point): point is readonly [number, number] => Boolean(point));
    if (!points.length) return "";
    return points.map((point, index) => `${index === 0 ? "M" : "L"}${point[0].toFixed(2)},${point[1].toFixed(2)}`).join(" ");
  };

  return (
    <svg viewBox="0 0 100 60" className="h-full w-full overflow-visible" preserveAspectRatio="none">
      <path d="M0,56 L100,56" stroke="var(--color-line)" strokeWidth="1" />
      {secondValues && <path d={buildPath(secondValues)} fill="none" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" opacity="0.65" />}
      <path d={buildPath(values)} fill="none" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MiniBars({ values, accent }: { values: (number | null)[]; accent: string }) {
  return (
    <div className="flex h-full items-end gap-1.5">
      {values.map((value, index) => (
        <div key={index} className="flex flex-1 items-end rounded-t-md bg-line" style={{ height: "100%" }}>
          <div
            className="w-full rounded-t-md transition-all duration-300"
            style={{
              height: value == null ? "0%" : value ? "92%" : "18%",
              background: value ? accent : "var(--color-line2)",
            }}
          />
        </div>
      ))}
    </div>
  );
}

function trendLabel(
  values: (number | null)[],
  suffix: string,
  t: (key: import("../lib/i18n/messages").MessageKey, params?: Record<string, string | number>) => string
): string {
  const first = average(values.slice(0, 3));
  const last = average(values.slice(-3));
  if (first == null || last == null) return t("journal.trendLowData");
  const diff = Math.round((last - first) * 10) / 10;
  if (Math.abs(diff) < 0.2) return t("journal.trendStable");
  const signed = `${diff > 0 ? "+" : ""}${diff}${suffix}`;
  return t("journal.trendLast3", { diff: signed });
}

function volatilityLabel(
  values: (number | null)[],
  t: (key: import("../lib/i18n/messages").MessageKey, params?: Record<string, string | number>) => string
): string {
  const clean = values.filter((value): value is number => value != null);
  if (clean.length < 3) return t("journal.volLowData");
  const mean = clean.reduce((a, b) => a + b, 0) / clean.length;
  const variance = clean.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) / clean.length;
  const sd = Math.round(Math.sqrt(variance) * 10) / 10;
  if (sd < 0.6) return t("journal.volLow", { sd });
  if (sd < 1.1) return t("journal.volMid", { sd });
  return t("journal.volHigh", { sd });
}

function average(values: (number | null)[]): number | null {
  const clean = values.filter((value): value is number => value != null);
  if (!clean.length) return null;
  return clean.reduce((a, b) => a + b, 0) / clean.length;
}
