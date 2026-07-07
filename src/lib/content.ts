import type { ProjectStatus, ProjectType, RoutineUnit, Settings, TrackingGoal } from "./types";
import { inferRoutineUnit } from "./routineUnits";

export const APP_NAME = "Cyllog";
export const APP_TAGLINE = "Rational LifeOS";

export interface StatusMeta {
  label: string;
  token: string;
  dot: string;
}

export const STATUS_META: Record<ProjectStatus, StatusMeta> = {
  idea: { label: "Taslak", token: "violet", dot: "#7dd3fc" },
  planning: { label: "Planlanıyor", token: "info", dot: "#38bdf8" },
  building: { label: "Aktif", token: "accent", dot: "#60a5fa" },
  launched: { label: "Paylaşıldı", token: "good", dot: "#8b5cf6" },
  paused: { label: "Beklemede", token: "faint", dot: "#6b7280" },
};

export const STATUS_ORDER: ProjectStatus[] = [
  "idea",
  "planning",
  "building",
  "launched",
  "paused",
];

export const TYPE_META: Record<ProjectType, string> = {
  saas: "SaaS",
  app: "Mobil uygulama",
  web: "Web ürünü",
  product: "Fiziksel ürün",
  content: "İçerik serisi",
  creator: "İçerik üreticisi / influencer",
  writing: "Yazı / Kitap / Makale",
  research: "Araştırma",
  education: "Eğitim programı",
  lesson: "Ders / kazanım planı",
  event: "Etkinlik",
  workshop: "Atölye",
  community: "Topluluk girişimi",
  health: "Sağlık / yaşam düzeni",
  career: "Kariyer projesi",
  finance: "Finansal plan",
  home: "Ev / yaşam organizasyonu",
  travel: "Seyahat planı",
  family: "Aile planı",
  nonprofit: "Sosyal etki / STK",
  other: "Diğer",
};

export const PROJECT_TYPE_OPTIONS: ProjectType[] = [
  "saas",
  "app",
  "web",
  "content",
  "creator",
  "writing",
  "education",
  "lesson",
  "event",
  "workshop",
  "community",
  "health",
  "career",
  "finance",
  "home",
  "travel",
  "family",
  "research",
  "product",
  "nonprofit",
  "other",
];

export const ACCENT_PRESETS = [
  "#f8fafc",
  "#dbeafe",
  "#bfdbfe",
  "#93c5fd",
  "#60a5fa",
  "#38bdf8",
  "#818cf8",
  "#a5b4fc",
];

export interface Scale {
  value: number;
  emoji: string;
  label: string;
}

export const MOOD_SCALE: Scale[] = [
  { value: 1, emoji: "🫥", label: "Çok düşük" },
  { value: 2, emoji: "😕", label: "Düşük" },
  { value: 3, emoji: "😐", label: "Nötr" },
  { value: 4, emoji: "🙂", label: "İyi" },
  { value: 5, emoji: "🧠", label: "Keskin" },
];

export const ENERGY_SCALE: Scale[] = [
  { value: 1, emoji: "🔋", label: "Bitkin" },
  { value: 2, emoji: "😮‍💨", label: "Düşük" },
  { value: 3, emoji: "😌", label: "Dengeli" },
  { value: 4, emoji: "⚙️", label: "Üretken" },
  { value: 5, emoji: "⚡", label: "Yüksek" },
];

export const SCIENCE_NOTES = [
  { title: "Ölçüm ilkesi", text: "Kayıt, hafızanın yerine geçmez; ama tekrar eden desenleri sezgiden daha net gösterir." },
  { title: "Sürtünme", text: "Davranış bozulduğunda sorun çoğu zaman niyette değil, akış tasarımındadır." },
  { title: "Karar kalitesi", text: "Günün iyi hissettirmesi ile iyi karar ürettirmesi aynı şey olmayabilir; ikisini ayrı izle." },
  { title: "Örneklem", text: "Tek gün gürültüdür; ritim birkaç hafta içinde anlam kazanır." },
  { title: "Yürütme", text: "İş yükü hissi yerine teslim izi takip etmek, öznel yanlılığı azaltır." },
  { title: "Yorum disiplini", text: "Belirtiyi değil paterni yorumla; küçük dalgalanmalar normaldir." },
];

export function scienceNoteOfDay(): { title: string; text: string } {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
  return SCIENCE_NOTES[day % SCIENCE_NOTES.length];
}

/** i18n anahtarı için 0–5 indeks */
export function scienceNoteIndex(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const day = Math.floor((now.getTime() - start.getTime()) / 86400000);
  return day % SCIENCE_NOTES.length;
}

export const GROK_MODELS = [
  { id: "grok-4.1-fast", label: "Grok 4.1 Fast · düşük maliyet / hızlı" },
  { id: "grok-4.3", label: "Grok 4.3 · daha derin yorum" },
  { id: "grok-3-mini", label: "Grok 3 Mini · ekonomik" },
];

export const CURRENCIES = ["₺", "$", "€", "£"];

export interface RoutinePreset {
  label: string;
  unit: RoutineUnit;
}

export const ROUTINE_PRESETS: RoutinePreset[] = [
  { label: "Spor / hareket", unit: "score" },
  { label: "Beslenme / diyet", unit: "score" },
  { label: "Kitap okuma", unit: "minutes" },
  { label: "Gerginlik & Sinirlilik", unit: "score" },
  { label: "Derin çalışma", unit: "minutes" },
  { label: "Yürüyüş", unit: "minutes" },
  { label: "Meditasyon", unit: "minutes" },
  { label: "Dil pratiği", unit: "minutes" },
  { label: "Yazma", unit: "score" },
  { label: "Su tüketimi", unit: "score" },
  { label: "Uyku hijyeni", unit: "score" },
  { label: "Dijital detoks", unit: "score" },
  { label: "Aile zamanı", unit: "score" },
  { label: "Ders çalışma", unit: "minutes" },
  { label: "Klavye / WPM", unit: "wpm" },
  { label: "Planlama", unit: "score" },
  { label: "Ev düzeni", unit: "score" },
];

export const DEFAULT_ROUTINES: RoutinePreset[] = [
  { label: "Spor / hareket", unit: "score" },
  { label: "Beslenme / diyet", unit: "score" },
  { label: "Kitap okuma", unit: "minutes" },
];

export function presetUnitForLabel(label: string): RoutineUnit | undefined {
  return ROUTINE_PRESETS.find((p) => p.label.toLowerCase() === label.trim().toLowerCase())?.unit;
}

export function resolveRoutineUnit(label: string, explicit?: RoutineUnit): RoutineUnit {
  return explicit ?? presetUnitForLabel(label) ?? inferRoutineUnit(label);
}

/** Aynı etiket (büyük/küçük harf duyarsız) bir kez kalsın. */
export function dedupeTrackingGoals(goals: TrackingGoal[]): TrackingGoal[] {
  const seen = new Set<string>();
  const out: TrackingGoal[] = [];
  for (const goal of goals) {
    const key = goal.label.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(goal);
  }
  return out;
}

/** Günlükte manuel yazılan rutin hesaba kaydedilir; zaten varsa tekrar eklenmez. */
export function nextPersonalRoutineGoal(
  settings: Settings,
  label: string,
  unit?: RoutineUnit,
  labels?: TrackingGoal["labels"]
): TrackingGoal | null {
  const clean = label.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (dedupeTrackingGoals(settings.trackingGoals).some((g) => g.label.toLowerCase() === lower)) return null;
  return {
    id: crypto.randomUUID(),
    label: clean,
    target: "günlük takip",
    cadence: "day",
    mode: "maintain",
    unit: resolveRoutineUnit(clean, unit),
    ...(labels && Object.keys(labels).length ? { labels } : {}),
  };
}

export function routineAccent(index: number): string {
  return ["#60a5fa", "#93c5fd", "#818cf8", "#a5b4fc", "#38bdf8", "#e2e8f0"][index % 6];
}

export const DEFAULT_SETTINGS: Settings = {
  name: "",
  avatarUrl: "",
  theme: "light",
  language: "tr",
  grokApiKey: "",
  grokModel: "grok-4.1-fast",
  goals: { sleep: 7.5, journalDaysPerWeek: 7, moveDaysPerWeek: 4 },
  trackingGoals: [],
  experiments: [],
  health: {
    heightCm: null,
    weightKg: null,
    birthYear: null,
    sex: "unspecified",
  },
  labReports: [],
};
