import type { HealthProfile, HealthSex, LabBand, LabValue, Settings } from "./types";
import { extractLabValues } from "./ai";
import { MARKER_DICTIONARY, markerByCode } from "./labMarkers";

export { MARKER_DICTIONARY, markerByCode } from "./labMarkers";
export type { MarkerDef } from "./labMarkers";

function sexOf(settings: Settings): HealthSex {
  return settings.health?.sex ?? "unspecified";
}

export function defaultRefs(code: string, settings: Settings): { refLow: number; refHigh: number } | null {
  const def = markerByCode(code);
  if (!def) return null;
  const { low, high } = def.ref(sexOf(settings));
  return { refLow: low, refHigh: high };
}

export function normalizeLabValue(
  raw: { code?: string; name?: string; value?: number; unit?: string; refLow?: number | null; refHigh?: number | null },
  settings: Settings
): LabValue | null {
  const value = raw.value;
  if (value == null || Number.isNaN(value)) return null;

  let def = raw.code ? markerByCode(raw.code) : undefined;
  if (!def && raw.name) {
    const lower = raw.name.toLowerCase();
    def = MARKER_DICTIONARY.find((m) => m.aliases.some((a) => lower.includes(a)) || m.name.toLowerCase().includes(lower));
  }

  const code = def?.code ?? raw.code ?? raw.name?.toLowerCase().replace(/\s+/g, "_") ?? "unknown";
  const name = def?.name ?? raw.name ?? String(code);
  const unit = raw.unit?.trim() || def?.unit || "";
  const refs = raw.refLow != null && raw.refHigh != null
    ? { refLow: raw.refLow, refHigh: raw.refHigh }
    : defaultRefs(String(code), settings);

  return {
    code,
    name,
    value,
    unit,
    refLow: refs?.refLow ?? null,
    refHigh: refs?.refHigh ?? null,
  };
}

export function evaluateBand(value: LabValue): LabBand | null {
  const { refLow, refHigh } = value;
  if (refLow == null || refHigh == null || refHigh <= refLow) return null;
  const span = refHigh - refLow;
  const lowNormalCut = refLow + span * 0.2;
  const highNormalCut = refHigh - span * 0.2;

  if (value.value < refLow) return "low";
  if (value.value > refHigh) return "high";
  if (value.value < lowNormalCut) return "lowNormal";
  if (value.value > highNormalCut) return "highNormal";
  return "normal";
}

export function bandLabel(band: LabBand): string {
  switch (band) {
    case "low":
      return "düşük";
    case "lowNormal":
      return "alt-normal";
    case "normal":
      return "normal";
    case "highNormal":
      return "üst-normal";
    case "high":
      return "yüksek";
  }
}

/** Human-readable band meaning for lab review UI. */
export function bandExplain(band: LabBand): string {
  switch (band) {
    case "low":
      return "referans altı (düşük)";
    case "lowNormal":
      return "alt sınıra yakın (henüz normal aralıkta)";
    case "normal":
      return "referans aralığında";
    case "highNormal":
      return "üst sınıra yakın (henüz normal aralıkta)";
    case "high":
      return "referans üstü (yüksek)";
  }
}

export function bandIsOutOfRange(band: LabBand | null): boolean {
  return band === "low" || band === "high";
}

export function bandIsBorderline(band: LabBand | null): boolean {
  return band === "lowNormal" || band === "highNormal";
}

function parseNumber(raw: string): number | null {
  const n = parseFloat(raw.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Reject unit tokens that are really the next marker name (PDF layout noise). */
const UNIT_NOISE = /^(hemoglobin|ferritin|vitamin|glukoz|glucose|trombosit|lökosit|kolesterol|demir|tiroid|sonuç|birim|referans)$/i;

/**
 * After a marker name, pick the result value — not the reference range.
 * Handles: "B12 245 pg/mL 197-771" and "B12 197 - 771 245 pg/mL".
 */
function extractValueAfterMarker(window: string): { value: number; unit?: string } | null {
  let rest = window.replace(/^\s*[:(]?\s*/, "");
  rest = rest.replace(/^\([^)]{0,40}\)\s*/, "");

  const rangeAtStart = rest.match(/^(\d+[.,]?\d*)\s*[-–—]\s*(\d+[.,]?\d*)\s*/);
  if (rangeAtStart) {
    rest = rest.slice(rangeAtStart[0].length);
  }

  const withUnit = rest.match(/^(\d+[.,]?\d*)\s*([a-zA-Zµμ/%°³]{1,12})\b/);
  if (withUnit) {
    const value = parseNumber(withUnit[1]!);
    const unit = withUnit[2]!.trim();
    if (value != null && !UNIT_NOISE.test(unit)) {
      return { value, unit };
    }
  }

  const bare = rest.match(/^(\d+[.,]?\d*)\b/);
  if (bare) {
    const value = parseNumber(bare[1]!);
    if (value != null) return { value };
  }

  // Fallback: first number+unit pair in the window (skip embedded ranges)
  const pairs = [...rest.matchAll(/(\d+[.,]?\d*)\s*([a-zA-Zµμ/%°³]{1,12})\b/g)];
  for (const pair of pairs) {
    const value = parseNumber(pair[1]!);
    const unit = pair[2]!.trim();
    if (value != null && !UNIT_NOISE.test(unit)) return { value, unit };
  }

  return null;
}

function aliasPattern(alias: string): RegExp {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Short aliases ("fe", "hb") must be whole tokens — otherwise "fe" matches "ferritin".
  if (alias.length <= 3) {
    return new RegExp(`(?<![a-zA-Z0-9])${escaped}(?![a-zA-Z0-9])`, "gi");
  }
  return new RegExp(escaped, "gi");
}

export function regexParseLabText(text: string, settings: Settings): LabValue[] {
  const out: LabValue[] = [];
  const seen = new Set<string>();
  const normalized = text.replace(/\s+/g, " ");

  // Longer aliases first so "vitamin b12" wins over "b12" inside the same span.
  const defs = [...MARKER_DICTIONARY].map((def) => ({
    ...def,
    aliases: [...def.aliases].sort((a, b) => b.length - a.length),
  }));

  for (const def of defs) {
    if (seen.has(def.code)) continue;
    for (const alias of def.aliases) {
      const pattern = aliasPattern(alias);
      const match = pattern.exec(normalized);
      if (!match || match.index == null) continue;

      const window = normalized.slice(match.index + match[0].length, match.index + match[0].length + 80);
      const extracted = extractValueAfterMarker(window);
      if (!extracted) continue;

      const refs = def.ref(sexOf(settings));
      const lab = normalizeLabValue(
        {
          code: def.code,
          name: def.name,
          value: extracted.value,
          unit: extracted.unit || def.unit,
          refLow: refs.low,
          refHigh: refs.high,
        },
        settings
      );
      if (lab) {
        out.push(lab);
        seen.add(def.code);
      }
      break;
    }
  }

  return out;
}

export type LabParseMethod = "ai" | "regex";

export async function parseLabText(
  settings: Settings,
  text: string
): Promise<{ values: LabValue[]; method: LabParseMethod | null; textLength: number }> {
  const trimmed = text.trim();
  if (!trimmed) return { values: [], method: null, textLength: 0 };

  try {
    const extracted = await extractLabValues(settings, trimmed);
    const normalized = extracted
      .map((v) => normalizeLabValue(v, settings))
      .filter((v): v is LabValue => v != null);
    if (normalized.length > 0) {
      return { values: dedupeByCode(normalized), method: "ai", textLength: trimmed.length };
    }
  } catch {
    /* fallback below */
  }

  const regexValues = dedupeByCode(regexParseLabText(trimmed, settings));
  return {
    values: regexValues,
    method: regexValues.length ? "regex" : null,
    textLength: trimmed.length,
  };
}

function dedupeByCode(values: LabValue[]): LabValue[] {
  const map = new Map<string, LabValue>();
  for (const v of values) map.set(String(v.code), v);
  return Array.from(map.values());
}

export function computeBmi(health: HealthProfile | undefined): number | null {
  if (!health?.heightCm || !health?.weightKg) return null;
  const m = health.heightCm / 100;
  if (m <= 0) return null;
  return Math.round((health.weightKg / (m * m)) * 10) / 10;
}

export function isHealthProfileComplete(settings: Settings): boolean {
  const h = settings.health;
  return Boolean(h?.heightCm && h?.weightKg && h?.birthYear);
}

export function latestLabReport(settings: Settings) {
  const reports = settings.labReports ?? [];
  if (!reports.length) return null;
  return [...reports].sort((a, b) => b.date.localeCompare(a.date))[0]!;
}

export function labSummaryLine(settings: Settings): string | null {
  const report = latestLabReport(settings);
  if (!report?.values.length) return null;
  const parts = report.values.slice(0, 8).map((v) => {
    const band = evaluateBand(v);
    const bandTxt = band ? ` (${bandLabel(band)})` : "";
    return `${v.name}=${v.value}${v.unit ? ` ${v.unit}` : ""}${bandTxt}`;
  });
  return `Son tahlil (${report.date}): ${parts.join("; ")}`;
}
