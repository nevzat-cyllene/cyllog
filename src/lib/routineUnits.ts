import type { RoutineUnit } from "./types";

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
  return "score";
}

export interface RoutineSliderConfig {
  min: number;
  max: number;
  step: number;
  hint: string;
}

const EXTENDED_MINUTE_LABELS = ["yürüyüş", "kitap", "okuma"];

function isExtendedMinuteRoutine(label: string): boolean {
  const l = label.toLowerCase();
  return EXTENDED_MINUTE_LABELS.some((p) => l.includes(p));
}

export function routineSliderConfig(label: string, unit?: RoutineUnit): RoutineSliderConfig {
  if (routineUnit(unit) !== "minutes") {
    return { min: 0, max: 10, step: 1, hint: "0–10 öz-değerlendirme" };
  }
  if (isExtendedMinuteRoutine(label)) {
    return { min: 0, max: 360, step: 30, hint: "0–6 sa · 30 dk adım · rozete tıkla" };
  }
  return { min: 0, max: 180, step: 15, hint: "0–3 sa · 15 dk adım · rozete tıkla" };
}

export function routineMinutesCap(label: string): number {
  return isExtendedMinuteRoutine(label) ? 360 : 120;
}

export function formatRoutineValue(value: number, unit?: RoutineUnit): string {
  const u = routineUnit(unit);
  if (u === "minutes") {
    const h = Math.floor(value / 60);
    const m = value % 60;
    if (h === 0) return `${value} dk`;
    if (m === 0) return `${h} sa`;
    return `${h}s ${m}dk`;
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
