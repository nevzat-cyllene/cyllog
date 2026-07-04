import type {
  AppLanguage,
  ExperimentTargetMetric,
  ExperimentTriggerId,
  ExperimentVerdict,
  JournalEntry,
  RoutineUnit,
  Settings,
  TrackingExperiment,
} from "./types";
import { nextPersonalRoutineGoal } from "./content";
import { spearman } from "./insights";
import { dateKey, diffDays, addDaysKey } from "./date";
import { dayDrift, getEveningMetrics, getMorningMetrics } from "./journalCheckIns";
import { periodStats, routineScore } from "./insights";

export const EXPERIMENT_DURATION_DAYS = 14;
const MIN_ENTRIES_FOR_SUGGEST = 10;
const DISMISS_COOLDOWN_DAYS = 30;
const SIGNAL_MIN_N = 7;
const SIGNAL_MIN_R = 0.35;

const TARGET_LABELS: Record<AppLanguage, Record<ExperimentTargetMetric, string>> = {
  tr: {
    morningEnergy: "sabah enerjisi",
    eveningMood: "akşam ruh hali",
    eveningFocus: "akşam odağı",
    dayDrift: "gün içi ruh değişimi",
  },
  en: {
    morningEnergy: "morning energy",
    eveningMood: "evening mood",
    eveningFocus: "evening focus",
    dayDrift: "daytime mood shift",
  },
  ku: {
    morningEnergy: "energiya sibê",
    eveningMood: "rewşa ruhê ya êvarê",
    eveningFocus: "fokusa êvarê",
    dayDrift: "guherîna ruhê di rojê de",
  },
};

function appLang(settings: Settings): AppLanguage {
  return settings.language ?? "tr";
}

/** Bekleyen öneri mevcut UI dilinde değilse yenilenmeli. */
export function isStaleSuggestion(exp: TrackingExperiment, settings: Settings): boolean {
  if (exp.status !== "suggested") return false;
  return (exp.language ?? "tr") !== appLang(settings);
}

export function dropStaleSuggestions(settings: Settings): TrackingExperiment[] {
  return experimentsOf(settings).filter((e) => !isStaleSuggestion(e, settings));
}

const TRIGGER_TARGET: Record<ExperimentTriggerId, ExperimentTargetMetric> = {
  morning_energy_mystery: "morningEnergy",
  day_collapse: "dayDrift",
  focus_gap: "eveningFocus",
  unexplained_mood_swing: "eveningMood",
};

export interface ExperimentTrigger {
  id: ExperimentTriggerId;
  context: string;
}

function stdDev(nums: number[]): number | null {
  if (nums.length < 2) return null;
  const m = nums.reduce((a, b) => a + b, 0) / nums.length;
  const v = nums.reduce((a, b) => a + (b - m) ** 2, 0) / (nums.length - 1);
  return Math.sqrt(v);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function experimentsOf(settings: Settings): TrackingExperiment[] {
  return settings.experiments ?? [];
}

function routineValueByLabel(entry: JournalEntry, label: string): number | null {
  const lower = label.toLowerCase();
  const match = (entry.routines ?? []).find((r) => r.label.toLowerCase() === lower);
  return match?.value ?? null;
}

function targetMetricValue(entry: JournalEntry, target: ExperimentTargetMetric): number | null {
  switch (target) {
    case "morningEnergy":
      return getMorningMetrics(entry).energy;
    case "eveningMood":
      return getEveningMetrics(entry).mood;
    case "eveningFocus":
      return getEveningMetrics(entry).focus;
    case "dayDrift":
      return dayDrift(entry);
    default:
      return null;
  }
}

function recentEntries(entries: JournalEntry[], days = 14): JournalEntry[] {
  const today = dateKey();
  const from = addDaysKey(today, -(days - 1));
  return entries.filter((e) => e.date >= from && e.date <= today);
}

function hasStrongCorrelation(entries: JournalEntry[]): boolean {
  const pairs = [
    correlationQuick(entries, (e) => e.sleepHours, (e) => getMorningMetrics(e).energy),
    correlationQuick(entries, routineScore, (e) => getEveningMetrics(e).mood),
    correlationQuick(entries, routineScore, (e) => getEveningMetrics(e).focus),
    correlationQuick(entries, (e) => e.sleepQuality, (e) => getMorningMetrics(e).mood),
  ];
  return pairs.some((p) => p.n >= SIGNAL_MIN_N && p.r != null && Math.abs(p.r) >= SIGNAL_MIN_R);
}

function correlationQuick(
  entries: JournalEntry[],
  fa: (e: JournalEntry) => number | null,
  fb: (e: JournalEntry) => number | null
): { r: number | null; n: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const e of entries) {
    const a = fa(e);
    const b = fb(e);
    if (a != null && b != null) {
      xs.push(a);
      ys.push(b);
    }
  }
  if (xs.length < 3) return { r: null, n: xs.length };
  return { r: spearman(xs, ys), n: xs.length };
}

function isOnCooldown(experiments: TrackingExperiment[], triggerId: ExperimentTriggerId): boolean {
  const today = dateKey();
  return experiments.some((exp) => {
    if (exp.status !== "dismissed" || !exp.dismissedAt) return false;
    if (exp.triggerId !== triggerId) return false;
    return diffDays(exp.dismissedAt, today) <= DISMISS_COOLDOWN_DAYS;
  });
}

function isMetricOnCooldown(experiments: TrackingExperiment[], metricLabel: string): boolean {
  const today = dateKey();
  const lower = metricLabel.toLowerCase();
  return experiments.some((exp) => {
    if (exp.status !== "dismissed" || !exp.dismissedAt) return false;
    if (exp.metricLabel.toLowerCase() !== lower) return false;
    return diffDays(exp.dismissedAt, today) <= DISMISS_COOLDOWN_DAYS;
  });
}

export function findTrigger(entries: JournalEntry[], settings: Settings): ExperimentTrigger | null {
  if (entries.length < MIN_ENTRIES_FOR_SUGGEST) return null;

  const recent = recentEntries(entries, 14);
  const stats = periodStats(recent, settings);
  const exps = experimentsOf(settings);

  const tryTrigger = (id: ExperimentTriggerId, context: string, match: boolean): ExperimentTrigger | null => {
    if (!match) return null;
    if (isOnCooldown(exps, id)) return null;
    if (
      exps.some(
        (e) =>
          (e.status === "active" || (e.status === "suggested" && !isStaleSuggestion(e, settings))) &&
          e.triggerId === id
      )
    ) {
      return null;
    }
    return { id, context };
  };

  const sleepOk = (stats.sleep ?? 0) >= settings.goals.sleep;
  const morningLow = (stats.morningEnergy ?? 5) < 3;
  const t1 = tryTrigger(
    "morning_energy_mystery",
    `Uyku hedefin (${settings.goals.sleep}s) tutuyor ama sabah enerjisi ortalaması ${stats.morningEnergy ?? "?"}/5 — düşük.`,
    sleepOk && morningLow
  );
  if (t1) return t1;

  const t2 = tryTrigger(
    "day_collapse",
    `Gün içi ruh ortalaması ${stats.avgDayDrift ?? "?"} — belirgin düşüş var.`,
    stats.avgDayDrift != null && stats.avgDayDrift <= -0.6
  );
  if (t2) return t2;

  const routineHigh = (stats.routine ?? 0) >= 0.5;
  const focusLow = (stats.eveningFocus ?? 5) < 3;
  const t3 = tryTrigger(
    "focus_gap",
    `Rutin skoru yüksek (${Math.round((stats.routine ?? 0) * 100)}%) ama akşam odak ${stats.eveningFocus ?? "?"}/5.`,
    routineHigh && focusLow
  );
  if (t3) return t3;

  const moods = recent
    .map((e) => getEveningMetrics(e).mood)
    .filter((m): m is number => m != null);
  const moodStd = stdDev(moods);
  const t4 = tryTrigger(
    "unexplained_mood_swing",
    `Akşam ruh hali dalgalı (std≈${moodStd?.toFixed(1) ?? "?"}), mevcut metrikler bunu açıklamıyor.`,
    moodStd != null && moodStd > 1.2 && !hasStrongCorrelation(recent)
  );
  if (t4) return t4;

  return null;
}

export function canSuggestExperiment(settings: Settings, entries: JournalEntry[]): boolean {
  if (entries.length < MIN_ENTRIES_FOR_SUGGEST) return false;
  const exps = experimentsOf(settings);
  const suggested = exps.filter((e) => e.status === "suggested" && !isStaleSuggestion(e, settings)).length;
  const active = exps.filter((e) => e.status === "active").length;
  if (suggested >= 1) return false;
  if (active >= 1 && suggested >= 1) return false;
  return true;
}

export function shouldAttemptSuggestion(settings: Settings, entries: JournalEntry[]): boolean {
  if (!canSuggestExperiment(settings, entries)) return false;
  return findTrigger(entries, settings) != null;
}

export function suggestedExperiment(settings: Settings): TrackingExperiment | null {
  return (
    experimentsOf(settings).find((e) => e.status === "suggested" && !isStaleSuggestion(e, settings)) ?? null
  );
}

export function activeExperiment(settings: Settings): TrackingExperiment | null {
  return experimentsOf(settings).find((e) => e.status === "active") ?? null;
}

export function completedExperiments(settings: Settings): TrackingExperiment[] {
  return experimentsOf(settings).filter((e) => e.status === "completed" && e.verdict);
}

export function experimentProgress(
  experiment: TrackingExperiment,
  entries: JournalEntry[]
): { day: number; dataPoints: number } {
  if (!experiment.startedAt) return { day: 0, dataPoints: 0 };
  const today = dateKey();
  const day = Math.min(experiment.durationDays, diffDays(experiment.startedAt, today) + 1);
  const windowEntries = entries.filter((e) => e.date >= experiment.startedAt! && e.date <= today);
  const dataPoints = windowEntries.filter(
    (e) =>
      routineValueByLabel(e, experiment.metricLabel) != null &&
      targetMetricValue(e, experiment.targetMetric) != null
  ).length;
  return { day, dataPoints };
}

export function evaluateExperiment(
  experiment: TrackingExperiment,
  entries: JournalEntry[],
  lang: AppLanguage = experiment.language ?? "tr"
): ExperimentVerdict {
  const { r, n } = experimentCorrelation(entries, experiment);
  const signal = n >= SIGNAL_MIN_N && r != null && Math.abs(r) >= SIGNAL_MIN_R;
  const summary = buildVerdictSummary(experiment, r, n, signal, lang);
  return { r, n, summary, signal };
}

function experimentCorrelation(
  entries: JournalEntry[],
  experiment: TrackingExperiment
): { r: number | null; n: number } {
  const started = experiment.startedAt ?? dateKey();
  const today = dateKey();
  const windowEntries = entries.filter((e) => e.date >= started && e.date <= today);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const e of windowEntries) {
    const a = routineValueByLabel(e, experiment.metricLabel);
    const b = targetMetricValue(e, experiment.targetMetric);
    if (a != null && b != null) {
      xs.push(a);
      ys.push(b);
    }
  }
  if (xs.length < 3) return { r: null, n: xs.length };
  return { r: spearman(xs, ys), n: xs.length };
}

function buildVerdictSummary(
  experiment: TrackingExperiment,
  r: number | null,
  n: number,
  signal: boolean,
  lang: AppLanguage
): string {
  const target = TARGET_LABELS[lang][experiment.targetMetric];
  const label = experiment.metricLabel;
  const rText = r == null ? "" : String(round2(r));
  if (lang === "en") {
    if (n < SIGNAL_MIN_N) {
      return `Not enough matching records for ${label} yet (n=${n}). Keep measuring a bit longer to see the relationship clearly.`;
    }
    if (r == null) {
      return `No meaningful relationship between ${label} and ${target}.`;
    }
    const dir = r > 0 ? "positive" : "negative";
    if (signal) {
      return `Clear ${dir} relationship between ${label} and ${target} (r=${rText}, n=${n}). Keeping this field may be useful.`;
    }
    return `No clear signal between ${label} and ${target} (r=${rText}, n=${n}). You can remove this field.`;
  }
  if (lang === "ku") {
    if (n < SIGNAL_MIN_N) {
      return `Ji bo ${label} hêj têra xwe tomarên hevber tune (n=${n}). Ji bo têkiliyê zelal bibînî demekê din bipîve.`;
    }
    if (r == null) {
      return `Di navbera ${label} û ${target} de têkiliyeke watedar derneket.`;
    }
    const dir = r > 0 ? "pozîtîf" : "negatîf";
    if (signal) {
      return `Di navbera ${label} û ${target} de têkiliyeke ${dir} ya zelal derket (r=${rText}, n=${n}). Berdewamkirina pîvandinê dibe ku bikêr be.`;
    }
    return `Di navbera ${label} û ${target} de sînyaleke zelal nehat dîtin (r=${rText}, n=${n}). Dikarî vî qadî rakî.`;
  }
  if (n < SIGNAL_MIN_N) {
    return `${label} için yeterli eşleşen kayıt birikmedi (n=${n}). İlişkiyi net görmek için bir süre daha ölçebilirsin.`;
  }
  if (r == null) {
    return `${label} ile ${target} arasında anlamlı bir ilişki çıkmadı.`;
  }
  const dir = r > 0 ? "pozitif" : "negatif";
  if (signal) {
    return `${label} ile ${target} arasında belirgin ${dir} ilişki çıktı (r=${rText}, n=${n}). Ölçmeye devam etmek mantıklı olabilir.`;
  }
  return `${label} ile ${target} arasında net bir sinyal görülmedi (r=${rText}, n=${n}). Bu alanı kaldırabilirsin.`;
}

export function finalizeDueExperiments(
  settings: Settings,
  entries: JournalEntry[]
): Partial<Settings> | null {
  const exps = experimentsOf(settings);
  const lang = appLang(settings);
  let changed = false;
  const updated = exps.map((exp) => {
    if (exp.status !== "active" || !exp.startedAt) return exp;
    const elapsed = diffDays(exp.startedAt, dateKey()) + 1;
    if (elapsed < exp.durationDays) return exp;
    changed = true;
    return {
      ...exp,
      status: "completed" as const,
      verdict: evaluateExperiment(exp, entries, lang),
    };
  });
  return changed ? { experiments: updated } : null;
}

export function createExperimentFromSuggestion(
  settings: Settings,
  trigger: ExperimentTrigger,
  suggestion: {
    hypothesis: string;
    metricLabel: string;
    unit: RoutineUnit;
    reason?: string;
  },
  source: "ai" | "rule"
): TrackingExperiment | null {
  if (isMetricOnCooldown(experimentsOf(settings), suggestion.metricLabel)) return null;
  return {
    id: crypto.randomUUID(),
    triggerId: trigger.id,
    hypothesis: suggestion.hypothesis,
    metricLabel: suggestion.metricLabel,
    unit: suggestion.unit,
    targetMetric: TRIGGER_TARGET[trigger.id],
    status: "suggested",
    startedAt: null,
    durationDays: EXPERIMENT_DURATION_DAYS,
    createdAt: dateKey(),
    source,
    reason: suggestion.reason,
    language: appLang(settings),
  };
}

export function acceptSuggestedExperiment(
  settings: Settings,
  experimentId: string
): Partial<Settings> {
  const exps = experimentsOf(settings);
  const exp = exps.find((e) => e.id === experimentId && e.status === "suggested");
  if (!exp) return {};

  const today = dateKey();
  const goal = nextPersonalRoutineGoal(settings, exp.metricLabel, exp.unit);
  const updated = exps.map((e) =>
    e.id === experimentId ? { ...e, status: "active" as const, startedAt: today } : e
  );

  return {
    experiments: updated,
    ...(goal ? { trackingGoals: [...settings.trackingGoals, goal] } : {}),
  };
}

export function dismissSuggestedExperiment(
  settings: Settings,
  experimentId: string
): Partial<Settings> {
  const today = dateKey();
  return {
    experiments: experimentsOf(settings).map((e) =>
      e.id === experimentId ? { ...e, status: "dismissed" as const, dismissedAt: today } : e
    ),
  };
}

export function keepCompletedExperiment(settings: Settings, experimentId: string): Partial<Settings> {
  return {
    experiments: experimentsOf(settings).filter((e) => e.id !== experimentId),
  };
}

export function dropCompletedExperiment(settings: Settings, experimentId: string): Partial<Settings> {
  const exp = experimentsOf(settings).find((e) => e.id === experimentId);
  if (!exp) return {};
  const lower = exp.metricLabel.toLowerCase();
  return {
    experiments: experimentsOf(settings).filter((e) => e.id !== experimentId),
    trackingGoals: settings.trackingGoals.filter((g) => g.label.toLowerCase() !== lower),
  };
}

export { TRIGGER_TARGET };
