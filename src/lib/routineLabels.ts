import type { AppLanguage, Settings, TrackingGoal } from "./types";
import type { MessageKey } from "./i18n/messages";
import { hasGrok, askGrok } from "./ai";

/** Canonical (storage) labels for built-in presets — historically Turkish. */
export const PRESET_LABEL_KEYS: Record<string, MessageKey> = {
  "spor / hareket": "routine.sport",
  "beslenme / diyet": "routine.nutrition",
  "kitap okuma": "routine.reading",
  "derin çalışma": "routine.deepWork",
  "yürüyüş": "routine.walk",
  "meditasyon": "routine.meditation",
  "dil pratiği": "routine.language",
  "yazma": "routine.writing",
  "su tüketimi": "routine.water",
  "uyku hijyeni": "routine.sleepHygiene",
  "dijital detoks": "routine.digitalDetox",
  "aile zamanı": "routine.family",
  "ders çalışma": "routine.study",
  "klavye / wpm": "routine.keyboard",
  "planlama": "routine.planning",
  "ev düzeni": "routine.home",
  "uyku kalitesi": "routine.sleepQuality",
  "gerginlik & sinirlilik": "routine.tension",
};

export function isBuiltInRoutineLabel(label: string): boolean {
  return Boolean(PRESET_LABEL_KEYS[label.trim().toLowerCase()]);
}

export function displayRoutineLabel(
  label: string,
  lang: AppLanguage,
  t: (key: MessageKey) => string,
  goals?: TrackingGoal[]
): string {
  const key = PRESET_LABEL_KEYS[label.trim().toLowerCase()];
  if (key) return t(key);
  const goal = goals?.find((g) => g.label.trim().toLowerCase() === label.trim().toLowerCase());
  const localized = goal?.labels?.[lang];
  if (localized?.trim()) return localized.trim();
  return label;
}

function needsTranslation(goal: TrackingGoal): boolean {
  if (isBuiltInRoutineLabel(goal.label)) return false;
  const labels = goal.labels;
  if (!labels) return true;
  return !(labels.tr?.trim() && labels.en?.trim() && labels.ku?.trim());
}

/** Translate a custom routine label into tr/en/ku. Built-ins return empty (use i18n keys). */
export async function translateRoutineLabels(
  settings: Settings,
  sourceLabel: string,
  sourceLang: AppLanguage
): Promise<Partial<Record<AppLanguage, string>>> {
  const clean = sourceLabel.trim();
  if (!clean) return {};
  if (isBuiltInRoutineLabel(clean)) return {};

  const fallback: Partial<Record<AppLanguage, string>> = {
    tr: clean,
    en: clean,
    ku: clean,
    [sourceLang]: clean,
  };

  if (!hasGrok(settings)) return fallback;

  try {
    const text = await askGrok(
      settings,
      [
        {
          role: "user",
          content:
            `Translate this personal daily-tracking metric label into Turkish, English, and Kurdish (Kurmanji, Latin script).\n` +
            `Keep it short (2–6 words). No explanations.\n` +
            `Source language hint: ${sourceLang}\n` +
            `Label: ${clean}\n\n` +
            `Return JSON only: {"tr":"...","en":"...","ku":"..."}`,
        },
      ],
      {
        maxTokens: 120,
        temperature: 0.2,
        system: "You translate short UI metric labels. Return valid JSON only.",
      }
    );
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return fallback;
    const parsed = JSON.parse(match[0]) as Partial<Record<AppLanguage, string>>;
    return {
      tr: parsed.tr?.trim() || clean,
      en: parsed.en?.trim() || clean,
      ku: parsed.ku?.trim() || clean,
      [sourceLang]: clean,
    };
  } catch {
    return fallback;
  }
}

/** Fill missing labels on custom tracking goals (idempotent). */
export async function backfillRoutineGoalLabels(
  settings: Settings,
  language: AppLanguage
): Promise<TrackingGoal[] | null> {
  const goals = settings.trackingGoals ?? [];
  const pending = goals.filter(needsTranslation);
  if (!pending.length) return null;

  const updates = new Map<string, Partial<Record<AppLanguage, string>>>();
  for (const goal of pending) {
    const labels = await translateRoutineLabels(settings, goal.label, language);
    if (Object.keys(labels).length) updates.set(goal.id, { ...goal.labels, ...labels });
  }
  if (!updates.size) return null;

  return goals.map((g) => {
    const labels = updates.get(g.id);
    return labels ? { ...g, labels } : g;
  });
}
