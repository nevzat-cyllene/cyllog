import type { AppLanguage, LabValue } from "./types";
import { evaluateBand } from "./labParse";
import { translate, type MessageKey } from "./i18n/messages";

type Direction = "high" | "low";

interface EvidenceRule {
  codes: string[];
  direction: Direction;
  /** Optional soft threshold hint shown in copy when useful */
  key: MessageKey;
}

/**
 * Public-guideline style associations (WHO / AHA / ESC / NIH-class literature).
 * Never framed as diagnosis — only population-level links.
 */
const RULES: EvidenceRule[] = [
  {
    codes: ["triglycerides", "tg"],
    direction: "high",
    key: "health.evidence.triglyceridesHigh",
  },
  {
    codes: ["hdl"],
    direction: "low",
    key: "health.evidence.hdlLow",
  },
  {
    codes: ["ldl"],
    direction: "high",
    key: "health.evidence.ldlHigh",
  },
  {
    codes: ["glucose"],
    direction: "high",
    key: "health.evidence.glucoseHigh",
  },
  {
    codes: ["b12"],
    direction: "low",
    key: "health.evidence.b12Low",
  },
  {
    codes: ["vitd"],
    direction: "low",
    key: "health.evidence.vitdLow",
  },
  {
    codes: ["ferritin", "iron"],
    direction: "low",
    key: "health.evidence.ironLow",
  },
  {
    codes: ["hgb", "hemoglobin"],
    direction: "low",
    key: "health.evidence.hgbLow",
  },
  {
    codes: ["hgb", "hemoglobin"],
    direction: "high",
    key: "health.evidence.hgbHigh",
  },
  {
    codes: ["tsh"],
    direction: "high",
    key: "health.evidence.tshHigh",
  },
  {
    codes: ["tsh"],
    direction: "low",
    key: "health.evidence.tshLow",
  },
  {
    codes: ["crp"],
    direction: "high",
    key: "health.evidence.crpHigh",
  },
  {
    codes: ["alt", "ast"],
    direction: "high",
    key: "health.evidence.liverHigh",
  },
  {
    codes: ["wbc"],
    direction: "high",
    key: "health.evidence.wbcHigh",
  },
  {
    codes: ["wbc"],
    direction: "low",
    key: "health.evidence.wbcLow",
  },
];

export function isProblemLabValue(value: LabValue): boolean {
  const band = evaluateBand(value);
  return band === "low" || band === "high";
}

export function problemLabValues(values: LabValue[]): LabValue[] {
  return values.filter(isProblemLabValue);
}

export function labEvidenceText(value: LabValue, lang: AppLanguage): string {
  const band = evaluateBand(value);
  if (band !== "low" && band !== "high") return "";

  const code = String(value.code).toLowerCase();
  const direction: Direction = band === "high" ? "high" : "low";
  const rule = RULES.find(
    (r) => r.direction === direction && r.codes.some((c) => code === c || code.includes(c))
  );

  const params = {
    name: value.name,
    value: value.value,
    unit: value.unit,
    refLow: value.refLow ?? "—",
    refHigh: value.refHigh ?? "—",
  };

  if (rule) {
    return translate(lang, rule.key, params);
  }
  return translate(
    lang,
    direction === "high" ? "health.evidence.genericHigh" : "health.evidence.genericLow",
    params
  );
}
