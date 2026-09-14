import type { CheckInMetrics, JournalCheckIns, JournalEntry } from "./types";

export type CheckInSlot = "morning" | "evening" | "midday";

const EMPTY_METRICS: CheckInMetrics = { mood: null, energy: null, alertness: null, focus: null };

export function emptyCheckInMetrics(): CheckInMetrics {
  return { ...EMPTY_METRICS };
}

/** Legacy alanları evening slotuna taşır; checkIns yapısını garanti eder. */
export function normalizeCheckIns(raw: Partial<JournalEntry>): JournalCheckIns {
  const checkIns: JournalCheckIns = {
    morning: raw.checkIns?.morning ? { ...emptyCheckInMetrics(), ...raw.checkIns.morning } : undefined,
    evening: raw.checkIns?.evening ? { ...emptyCheckInMetrics(), ...raw.checkIns.evening } : undefined,
    midday: raw.checkIns?.midday ? { ...emptyCheckInMetrics(), ...raw.checkIns.midday } : undefined,
  };

  const legacyEvening: CheckInMetrics = {
    mood: raw.mood ?? null,
    energy: raw.energy ?? null,
    alertness: null,
    focus: raw.focus ?? null,
    completedAt: null,
  };
  const hasLegacy = legacyEvening.mood != null || legacyEvening.energy != null || legacyEvening.focus != null;

  if (!checkIns.evening && hasLegacy) {
    checkIns.evening = legacyEvening;
  } else if (checkIns.evening && hasLegacy) {
    checkIns.evening = {
      mood: checkIns.evening.mood ?? legacyEvening.mood,
      energy: checkIns.evening.energy ?? legacyEvening.energy,
      alertness: checkIns.evening.alertness ?? legacyEvening.alertness,
      focus: checkIns.evening.focus ?? legacyEvening.focus,
      completedAt: checkIns.evening.completedAt ?? null,
    };
  }

  if (checkIns.morning && !hasMorningData(checkIns.morning)) delete checkIns.morning;
  if (checkIns.evening && !hasEveningData(checkIns.evening)) delete checkIns.evening;
  if (checkIns.midday && !hasMiddayData(checkIns.midday)) delete checkIns.midday;

  return checkIns;
}

/** Kayıt sonrası legacy mirror alanlarını evening'den senkronize eder. */
export function syncLegacyMentalFields(entry: JournalEntry): JournalEntry {
  const checkIns = normalizeCheckIns(entry);
  const evening = checkIns.evening;
  return {
    ...entry,
    checkIns,
    mood: evening?.mood ?? null,
    energy: evening?.energy ?? null,
    focus: evening?.focus ?? null,
    tangibleOutput: entry.tangibleOutput ?? (entry.wins.trim().length > 0 ? true : entry.tangibleOutput),
  };
}

export function getSlotMetrics(entry: JournalEntry, slot: CheckInSlot): CheckInMetrics {
  const checkIns = normalizeCheckIns(entry);
  return { ...emptyCheckInMetrics(), ...checkIns[slot] };
}

export function getMorningMetrics(entry: JournalEntry): CheckInMetrics {
  return getSlotMetrics(entry, "morning");
}

export function getEveningMetrics(entry: JournalEntry): CheckInMetrics {
  return getSlotMetrics(entry, "evening");
}

export function getMiddayMetrics(entry: JournalEntry): CheckInMetrics {
  return getSlotMetrics(entry, "midday");
}

export function hasMorningData(m: CheckInMetrics): boolean {
  return m.mood != null || m.energy != null || m.alertness != null;
}

export function hasEveningData(m: CheckInMetrics): boolean {
  return m.mood != null || m.energy != null || m.focus != null;
}

export function hasMiddayData(m: CheckInMetrics): boolean {
  return m.mood != null || m.energy != null;
}

export function isSlotComplete(entry: JournalEntry, slot: CheckInSlot): boolean {
  const m = getSlotMetrics(entry, slot);
  if (slot === "morning") return m.mood != null && m.energy != null;
  if (slot === "midday") return m.energy != null || m.mood != null;
  return m.mood != null && m.energy != null && m.focus != null;
}

export function dayDrift(entry: JournalEntry): number | null {
  const morning = getMorningMetrics(entry);
  const evening = getEveningMetrics(entry);
  if (morning.mood == null || evening.mood == null) return null;
  return evening.mood - morning.mood;
}

export function energyDrift(entry: JournalEntry): number | null {
  const morning = getMorningMetrics(entry);
  const evening = getEveningMetrics(entry);
  if (morning.energy == null || evening.energy == null) return null;
  return evening.energy - morning.energy;
}

export function patchCheckIn(
  entry: JournalEntry,
  slot: CheckInSlot,
  patch: Partial<CheckInMetrics>
): JournalEntry {
  const checkIns = normalizeCheckIns(entry);
  const current = { ...emptyCheckInMetrics(), ...checkIns[slot] };
  const next: CheckInMetrics = { ...current, ...patch };
  const hasData =
    slot === "morning"
      ? hasMorningData(next)
      : slot === "midday"
        ? hasMiddayData(next)
        : hasEveningData(next);

  const updated: JournalCheckIns = { ...checkIns };
  if (hasData) {
    if (!next.completedAt && (patch.mood != null || patch.energy != null || patch.alertness != null || patch.focus != null)) {
      next.completedAt = new Date().toISOString();
    }
    updated[slot] = next;
  } else {
    delete updated[slot];
  }

  return syncLegacyMentalFields({ ...entry, checkIns: updated });
}

export function slotLabel(slot: CheckInSlot): string {
  if (slot === "morning") return "Sabah";
  if (slot === "midday") return "Öğlen";
  return "Gün sonu";
}

export function isEveningHours(): boolean {
  return new Date().getHours() >= 17;
}

export function isMorningHours(): boolean {
  const h = new Date().getHours();
  return h >= 5 && h < 14;
}

export function suggestedNextSlot(entry: JournalEntry | undefined): CheckInSlot | null {
  if (!entry) return isEveningHours() ? "evening" : "morning";
  if (!isSlotComplete(entry, "morning")) return "morning";
  if (!isSlotComplete(entry, "evening")) return "evening";
  return null;
}
