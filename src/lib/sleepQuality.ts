import type { AppLanguage, JournalEntry } from "./types";

export const DEFAULT_SLEEP_GOAL = 3;

export type SleepLevel = 1 | 2 | 3 | 4 | 5;

/** Representative hours so existing numeric pipelines stay comparable. */
const HOURS_BY_LEVEL: Record<SleepLevel, number> = {
  1: 4,
  2: 5,
  3: 6,
  4: 7,
  5: 8,
};

export const SLEEP_LEVEL_META: {
  value: SleepLevel;
  emoji: string;
  idleClass: string;
  activeClass: string;
}[] = [
  {
    value: 1,
    emoji: "💀",
    idleClass:
      "border-[#5b0f18]/70 bg-[#26050a]/90 text-rose-100/85 hover:border-rose-700 hover:bg-[#3c0911] dark:text-rose-100/80",
    activeClass:
      "border-rose-500/75 bg-gradient-to-b from-[#7f1222] to-[#4f0713] text-rose-50 shadow-[0_18px_52px_-18px_rgba(244,63,94,.88)] ring-1 ring-rose-400/55",
  },
  {
    value: 2,
    emoji: "😞",
    idleClass: "border-line bg-canvas2 text-faint hover:border-orange-400/40 hover:bg-panel2/75",
    activeClass: "border-orange-500/70 bg-orange-500/15 text-orange-950 ring-1 ring-orange-400/35 dark:text-orange-100",
  },
  {
    value: 3,
    emoji: "😐",
    idleClass: "border-line bg-canvas2 text-faint hover:border-accent/22 hover:bg-panel2/75",
    activeClass: "border-slate-400/70 bg-slate-500/12 text-ink ring-1 ring-slate-400/30",
  },
  {
    value: 4,
    emoji: "🙂",
    idleClass: "border-line bg-canvas2 text-faint hover:border-emerald-400/40 hover:bg-panel2/75",
    activeClass: "border-emerald-500/70 bg-emerald-500/15 text-emerald-950 ring-1 ring-emerald-400/35 dark:text-emerald-100",
  },
  {
    value: 5,
    emoji: "✨",
    idleClass:
      "border-amber-400/45 bg-[#2f1e05]/20 text-amber-700 hover:border-amber-300 hover:bg-[#4a2f08] dark:text-amber-200/85",
    activeClass:
      "border-amber-200 bg-gradient-to-br from-[#fef3a6] via-[#f7c948] to-[#d97706] text-[#3a2106] shadow-[0_18px_56px_-16px_rgba(251,191,36,.98)] ring-1 ring-amber-100/85",
  },
];

const SLEEP_LEVEL_LABELS: Record<AppLanguage, Record<SleepLevel, string>> = {
  tr: {
    1: "berbat",
    2: "kötü",
    3: "normal",
    4: "iyi",
    5: "efsane",
  },
  en: {
    1: "terrible",
    2: "bad",
    3: "normal",
    4: "good",
    5: "legendary",
  },
  ku: {
    1: "xirab",
    2: "kêm",
    3: "normal",
    4: "baş",
    5: "efsane",
  },
};

export function clampSleepLevel(n: number): SleepLevel {
  return Math.max(1, Math.min(5, Math.round(n))) as SleepLevel;
}

export function hoursToSleepLevel(hours: number): SleepLevel {
  if (hours < 4.5) return 1;
  if (hours < 5.5) return 2;
  if (hours < 6.5) return 3;
  if (hours < 7.5) return 4;
  return 5;
}

export function qualityToSleepLevel(quality: number): SleepLevel {
  if (quality <= 5) return clampSleepLevel(quality);
  return clampSleepLevel(quality / 2);
}

export function sleepLevelFromEntry(
  entry: Pick<JournalEntry, "sleepQuality" | "sleepHours"> | null | undefined
): SleepLevel | null {
  if (!entry) return null;
  if (entry.sleepQuality != null) return qualityToSleepLevel(entry.sleepQuality);
  if (entry.sleepHours != null) return hoursToSleepLevel(entry.sleepHours);
  return null;
}

export function hoursFromSleepLevel(level: number | null | undefined): number | null {
  if (level == null) return null;
  return HOURS_BY_LEVEL[clampSleepLevel(level)];
}

export function normalizeSleepGoal(goal: number | null | undefined): number {
  if (goal == null || Number.isNaN(goal)) return DEFAULT_SLEEP_GOAL;
  if (goal > 5) return DEFAULT_SLEEP_GOAL;
  return Math.min(5, Math.max(1, goal));
}

export function sleepLevelLabel(level: number | null | undefined, lang: AppLanguage): string {
  if (level == null) return "—";
  return SLEEP_LEVEL_LABELS[lang]?.[clampSleepLevel(level)] ?? SLEEP_LEVEL_LABELS.tr[clampSleepLevel(level)];
}

export function sleepLevelLabelFromAvg(avg: number | null | undefined, lang: AppLanguage): string {
  if (avg == null) return "—";
  return sleepLevelLabel(avg, lang);
}

export function formatSleepStat(avg: number | null | undefined, lang: AppLanguage): string {
  if (avg == null) return "?";
  return `${sleepLevelLabelFromAvg(avg, lang)} (${avg}/5)`;
}

export function formatEntrySleep(entry: Pick<JournalEntry, "sleepQuality" | "sleepHours">, lang: AppLanguage): string {
  const level = sleepLevelFromEntry(entry);
  if (level == null) return "—";
  return sleepLevelLabel(level, lang);
}
