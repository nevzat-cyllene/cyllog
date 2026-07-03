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

function parseNumber(raw: string): number | null {
  const n = parseFloat(raw.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function regexParseLabText(text: string, settings: Settings): LabValue[] {
  const out: LabValue[] = [];
  const seen = new Set<string>();
  const normalized = text.replace(/\s+/g, " ");

  for (const def of MARKER_DICTIONARY) {
    for (const alias of def.aliases) {
      const pattern = new RegExp(
        `${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\d]{0,40}(\\d+[.,]?\\d*)\\s*([a-zA-Zµ/%°³]+)?`,
        "gi"
      );
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(normalized)) !== null) {
        if (seen.has(def.code)) break;
        const value = parseNumber(match[1]!);
        if (value == null) continue;
        const refs = def.ref(sexOf(settings));
        const lab = normalizeLabValue(
          {
            code: def.code,
            name: def.name,
            value,
            unit: match[2]?.trim() || def.unit,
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
  }

  return out;
}

export async function parseLabText(settings: Settings, text: string): Promise<LabValue[]> {
  const trimmed = text.trim();
  if (!trimmed) return [];

  try {
    const extracted = await extractLabValues(settings, trimmed);
    const normalized = extracted
      .map((v) => normalizeLabValue(v, settings))
      .filter((v): v is LabValue => v != null);
    if (normalized.length > 0) return dedupeByCode(normalized);
  } catch {
    /* fallback below */
  }

  return dedupeByCode(regexParseLabText(trimmed, settings));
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
