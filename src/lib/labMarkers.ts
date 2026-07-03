import type { HealthSex, LabMarkerCode } from "./types";

export interface MarkerDef {
  code: LabMarkerCode;
  name: string;
  unit: string;
  aliases: string[];
  behavioral: boolean;
  ref: (sex: HealthSex) => { low: number; high: number };
}

export const MARKER_DICTIONARY: MarkerDef[] = [
  {
    code: "b12",
    name: "B12 (Vit B12)",
    unit: "pg/mL",
    aliases: ["b12", "vitamin b12", "vit b12", "kobalamin"],
    behavioral: true,
    ref: () => ({ low: 200, high: 900 }),
  },
  {
    code: "vitd",
    name: "D Vitamini (25-OH)",
    unit: "ng/mL",
    aliases: ["d vitamini", "vitamin d", "25-oh", "25 oh", "vit d"],
    behavioral: true,
    ref: () => ({ low: 20, high: 100 }),
  },
  {
    code: "ferritin",
    name: "Ferritin",
    unit: "ng/mL",
    aliases: ["ferritin"],
    behavioral: true,
    ref: (sex) => (sex === "female" ? { low: 15, high: 150 } : { low: 30, high: 400 }),
  },
  {
    code: "iron",
    name: "Demir",
    unit: "µg/dL",
    aliases: ["demir", "serum demir", "fe"],
    behavioral: true,
    ref: (sex) => (sex === "female" ? { low: 50, high: 170 } : { low: 65, high: 175 }),
  },
  {
    code: "tsh",
    name: "TSH",
    unit: "µIU/mL",
    aliases: ["tsh", "tiroid"],
    behavioral: true,
    ref: () => ({ low: 0.4, high: 4.0 }),
  },
  {
    code: "hgb",
    name: "Hemoglobin",
    unit: "g/dL",
    aliases: ["hemoglobin", "hgb", "hb"],
    behavioral: true,
    ref: (sex) => (sex === "female" ? { low: 12, high: 16 } : { low: 13, high: 17 }),
  },
  {
    code: "glucose",
    name: "Açlık Glukozu",
    unit: "mg/dL",
    aliases: ["glukoz", "glucose", "açlık kan şekeri", "kan şekeri"],
    behavioral: true,
    ref: () => ({ low: 70, high: 100 }),
  },
  {
    code: "crp",
    name: "CRP",
    unit: "mg/L",
    aliases: ["crp", "c-reaktif", "c reaktif"],
    behavioral: true,
    ref: () => ({ low: 0, high: 5 }),
  },
  {
    code: "alt",
    name: "ALT (SGPT)",
    unit: "U/L",
    aliases: ["alt", "sgpt"],
    behavioral: false,
    ref: () => ({ low: 7, high: 56 }),
  },
  {
    code: "ast",
    name: "AST (SGOT)",
    unit: "U/L",
    aliases: ["ast", "sgot"],
    behavioral: false,
    ref: () => ({ low: 10, high: 40 }),
  },
  {
    code: "ldl",
    name: "LDL Kolesterol",
    unit: "mg/dL",
    aliases: ["ldl", "ldl kolesterol"],
    behavioral: false,
    ref: () => ({ low: 0, high: 130 }),
  },
  {
    code: "hdl",
    name: "HDL Kolesterol",
    unit: "mg/dL",
    aliases: ["hdl", "hdl kolesterol"],
    behavioral: false,
    ref: () => ({ low: 40, high: 100 }),
  },
  {
    code: "triglycerides",
    name: "Trigliserid",
    unit: "mg/dL",
    aliases: ["trigliserid", "triglyceride", "tg"],
    behavioral: false,
    ref: () => ({ low: 0, high: 150 }),
  },
  {
    code: "wbc",
    name: "Lökosit (WBC)",
    unit: "10³/µL",
    aliases: ["lökosit", "wbc", "beyaz küre"],
    behavioral: false,
    ref: () => ({ low: 4, high: 11 }),
  },
  {
    code: "platelets",
    name: "Trombosit",
    unit: "10³/µL",
    aliases: ["trombosit", "platelet", "plt"],
    behavioral: false,
    ref: () => ({ low: 150, high: 400 }),
  },
];

export function markerByCode(code: string): MarkerDef | undefined {
  return MARKER_DICTIONARY.find((m) => m.code === code);
}

export function markerDictionaryPrompt(): string {
  return MARKER_DICTIONARY.map(
    (m) => `${m.code}: ${m.name} (${m.unit}) aliases=${m.aliases.join(", ")}`
  ).join("\n");
}
