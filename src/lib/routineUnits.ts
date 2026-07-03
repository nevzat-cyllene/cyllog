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

export function normalizeRoutineValue(value: number, unit?: RoutineUnit): number {
  const u = routineUnit(unit);
  if (u === "minutes") return Math.min(value / 120, 1);
  return value / 10;
}

export function displayNormalizedScore(value: number | null): string {
  if (value == null) return "—";
  return `${Math.round(value * 1000) / 10}/10`;
}
