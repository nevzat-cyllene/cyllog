import type { RoutineUnit } from "./types";
import type { MessageKey } from "./i18n/messages";

export function routineUnit(unit?: RoutineUnit): RoutineUnit {
  return unit ?? "score";
}

export function inferRoutineUnit(label: string): RoutineUnit {
  const l = label.toLowerCase();
  const minutePatterns = [
    "yürüyüş",
    "kitap",
    "okuma",
    "derin çalışma",
    "meditasyon",
    "dil pratiği",
    "ders çalışma",
    "ders",
  ];
  if (minutePatterns.some((p) => l.includes(p))) return "minutes";
  const wpmPatterns = ["klavye", "keyboard", "wpm", "yazım hızı", "yazma hızı", "typing speed"];
  if (wpmPatterns.some((p) => l.includes(p))) return "wpm";
  return "score";
}

export interface RoutineSliderConfig {
  min: number;
  max: number;
  step: number;
  hintKey: MessageKey;
}

const EXTENDED_MINUTE_LABELS = ["yürüyüş", "kitap", "okuma", "walk", "reading", "book"];

function isExtendedMinuteRoutine(label: string): boolean {
  const l = label.toLowerCase();
  return EXTENDED_MINUTE_LABELS.some((p) => l.includes(p));
}

export const WPM_MIN = 50;
export const WPM_MAX = 100;

export function routineSliderConfig(label: string, unit?: RoutineUnit): RoutineSliderConfig {
  if (routineUnit(unit) === "wpm") {
    return { min: WPM_MIN, max: WPM_MAX, step: 1, hintKey: "routine.hintWpm" };
  }
  if (routineUnit(unit) !== "minutes") {
    return { min: 0, max: 10, step: 1, hintKey: "routine.hintScore" };
  }
  if (isExtendedMinuteRoutine(label)) {
    return { min: 0, max: 360, step: 30, hintKey: "routine.hintMinutesLong" };
  }
  return { min: 0, max: 180, step: 15, hintKey: "routine.hintMinutes" };
}

export function routineMinutesCap(label: string): number {
  return isExtendedMinuteRoutine(label) ? 360 : 120;
}

export function formatRoutineValue(
  value: number,
  unit?: RoutineUnit,
  units?: { min: string; hour: string; hourShort: string }
): string {
  const u = routineUnit(unit);
  if (u === "wpm") return `${Math.round(value)} WPM`;
  if (u === "minutes") {
    const h = Math.floor(value / 60);
    const m = value % 60;
    const min = units?.min ?? "dk";
    const hour = units?.hour ?? "sa";
    const hourShort = units?.hourShort ?? "s";
    if (h === 0) return `${value} ${min}`;
    if (m === 0) return `${h} ${hour}`;
    return `${h}${hourShort} ${m}${min}`;
  }
  return `${value}/10`;
}

export function clampRoutineValue(value: number, label: string, unit?: RoutineUnit): number {
  const { min, max } = routineSliderConfig(label, unit);
  const n = Math.round(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

export function normalizeRoutineValue(value: number, unit?: RoutineUnit, label?: string): number {
  const u = routineUnit(unit);
  if (u === "wpm") {
    return Math.max(0, Math.min(1, (value - WPM_MIN) / (WPM_MAX - WPM_MIN)));
  }
  if (u === "minutes") {
    const cap = label ? routineMinutesCap(label) : 120;
    return Math.min(value / cap, 1);
  }
  return value / 10;
}

export function displayNormalizedScore(value: number | null): string {
  if (value == null) return "—";
  return `${Math.round(value * 1000) / 10}/10`;
}
