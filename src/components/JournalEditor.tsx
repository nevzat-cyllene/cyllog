import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Moon, Plus, Trash2, X } from "lucide-react";
import type { JournalEntry, RoutineMetric, RoutineUnit, Settings } from "../lib/types";
import { Button, Field, Input, Modal, Select, Slider, Textarea } from "./ui";
import { ROUTINE_PRESETS, presetUnitForLabel, resolveRoutineUnit, routineAccent } from "../lib/content";
import { formatLong, relativeDay } from "../lib/date";
import { clampRoutineValue, formatRoutineValue, routineSliderConfig } from "../lib/routineUnits";
import {
  getEveningMetrics,
  getMorningMetrics,
  patchCheckIn,
  syncLegacyMentalFields,
} from "../lib/journalCheckIns";
import { hoursFromSleepLevel, sleepLevelFromEntry, sleepLevelLabel, SLEEP_LEVEL_META } from "../lib/sleepQuality";
import { cn } from "../utils/cn";
import { useI18n } from "../lib/i18n/I18nContext";
import { displayRoutineLabel } from "../lib/routineLabels";

const JOURNAL_DRAFT_PREFIX = "cyllog.v2.journalDraft";

type JournalDraftSnapshot = {
  v: 1;
  entryId: string;
  date: string;
  ts: number;
  draft: JournalEntry;
};

function journalDraftKey(entryId: string): string {
  return `${JOURNAL_DRAFT_PREFIX}.${entryId}`;
}

function loadJournalDraft(entryId: string): JournalDraftSnapshot | null {
  try {
    const raw = localStorage.getItem(journalDraftKey(entryId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as JournalDraftSnapshot;
    if (!parsed || parsed.v !== 1) return null;
    if (parsed.entryId !== entryId) return null;
    if (!parsed.draft || typeof parsed.draft !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function saveJournalDraft(snapshot: JournalDraftSnapshot) {
  try {
    localStorage.setItem(journalDraftKey(snapshot.entryId), JSON.stringify(snapshot));
  } catch {
    /* ignore */
  }
}

function clearJournalDraft(entryId: string) {
  try {
    localStorage.removeItem(journalDraftKey(entryId));
  } catch {
    /* ignore */
  }
}

function useScale(prefix: "mood" | "energy" | "focus" | "alertness") {
  const { t } = useI18n();
  const mood = [
    { value: 1, emoji: "🫥", label: t("scale.mood1") },
    { value: 2, emoji: "😕", label: t("scale.mood2") },
    { value: 3, emoji: "😐", label: t("scale.mood3") },
    { value: 4, emoji: "🙂", label: t("scale.mood4") },
    { value: 5, emoji: "🧠", label: t("scale.mood5") },
  ];
  const energy = [
    { value: 1, emoji: "🔋", label: t("scale.energy1") },
    { value: 2, emoji: "😮‍💨", label: t("scale.energy2") },
    { value: 3, emoji: "😌", label: t("scale.energy3") },
    { value: 4, emoji: "⚙️", label: t("scale.energy4") },
    { value: 5, emoji: "⚡", label: t("scale.energy5") },
  ];
  const focus = [
    { value: 1, emoji: "🌫️", label: t("scale.focus1") },
    { value: 2, emoji: "↔️", label: t("scale.focus2") },
    { value: 3, emoji: "🙂", label: t("scale.focus3") },
    { value: 4, emoji: "🎯", label: t("scale.focus4") },
    { value: 5, emoji: "🧲", label: t("scale.focus5") },
  ];
  const alertness = [
    { value: 1, emoji: "🥱", label: t("scale.alertness1") },
    { value: 2, emoji: "😴", label: t("scale.alertness2") },
    { value: 3, emoji: "🌤️", label: t("scale.alertness3") },
    { value: 4, emoji: "👀", label: t("scale.alertness4") },
    { value: 5, emoji: "☀️", label: t("scale.alertness5") },
  ];
  if (prefix === "mood") return mood;
  if (prefix === "energy") return energy;
  if (prefix === "alertness") return alertness;
  return focus;
}

function ScalePicker({
  scale,
  value,
  onChange,
}: {
  scale: { value: number; emoji: string; label: string }[];
  value: number | null;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex gap-1.5">
      {scale.map((s) => (
        <button
          key={s.value}
          onClick={() => onChange(s.value)}
          title={s.label}
          className={cn(
            "flex flex-1 flex-col items-center gap-1 rounded-[20px] border py-2.5 transition-all duration-200 ease-[cubic-bezier(.2,.8,.2,1)] active:scale-[0.985]",
            value === s.value
              ? "border-accent/55 bg-accent/12 shadow-[0_14px_44px_-28px_rgba(96,165,250,.55)] ring-1 ring-accent/20"
              : "border-line bg-canvas2 hover:border-accent/22 hover:bg-panel2/75"
          )}
        >
          <span className="text-lg">{s.emoji}</span>
          <span className="text-[10px] text-faint">{s.label}</span>
        </button>
      ))}
    </div>
  );
}

function SleepLevelPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: 1 | 2 | 3 | 4 | 5) => void;
}) {
  const { language } = useI18n();

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {SLEEP_LEVEL_META.map((meta, index) => {
        const active = value === meta.value;
        const label = sleepLevelLabel(meta.value, language);
        return (
          <button
            key={meta.value}
            type="button"
            onClick={() => onChange(meta.value)}
            className={cn(
              "flex min-h-[4.5rem] flex-col items-center justify-center gap-1 rounded-[18px] border px-2 py-2.5 text-center transition-all duration-200 ease-[cubic-bezier(.2,.8,.2,1)] active:scale-[0.985]",
              active ? meta.activeClass : meta.idleClass
            )}
            aria-pressed={active}
            title={label}
          >
            <span className="text-lg leading-none">{meta.emoji}</span>
            <span className="text-[11px] font-medium leading-tight">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

function RoutineValueBadge({
  label,
  value,
  defaultValue,
  unit,
  accent,
  onChange,
}: {
  label: string;
  value: number | null;
  defaultValue: number;
  unit: RoutineUnit;
  accent: string;
  onChange: (v: number) => void;
}) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value ?? defaultValue));
  const inputRef = useRef<HTMLInputElement>(null);
  const config = routineSliderConfig(label, unit);
  const isMinutes = unit === "minutes";
  const isWpm = unit === "wpm";
  const unitLabels = { min: t("unit.min"), hour: t("unit.hour"), hourShort: t("unit.hourShort") };

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  const commit = () => {
    const parsed = Number(draft);
    onChange(clampRoutineValue(parsed, label, unit));
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="number"
        min={config.min}
        max={config.max}
        step={1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          }
          if (e.key === "Escape") {
            setDraft(String(value ?? defaultValue));
            setEditing(false);
          }
        }}
        className="w-[4.5rem] rounded-full border border-accent/40 bg-panel2 px-2 py-0.5 text-center text-[12px] font-semibold text-ink outline-none ring-1 ring-accent/25"
        aria-label={isMinutes ? t("journal.enterMinutes") : isWpm ? t("journal.enterWpm") : t("journal.enterScore")}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(String(value ?? defaultValue));
        setEditing(true);
      }}
      className="rounded-full border border-line bg-panel2 px-2 py-0.5 text-[12px] font-semibold transition-colors hover:border-accent/35 hover:bg-panel"
      style={{ color: value == null ? "var(--color-faint)" : accent }}
      title={t("journal.tapExact")}
    >
      {value == null ? "--" : formatRoutineValue(value, unit, unitLabels)}
    </button>
  );
}

function RoutineSlider({
  label,
  displayLabel,
  value,
  index,
  unit = "score",
  onChange,
  onRemove,
}: {
  label: string;
  displayLabel: string;
  value: number | null;
  index: number;
  unit?: RoutineUnit;
  onChange: (v: number) => void;
  onRemove?: () => void;
}) {
  const { t } = useI18n();
  const accent = routineAccent(index);
  const resolved = resolveRoutineUnit(label, unit);
  const { min, max, step, hintKey } = routineSliderConfig(label, resolved);
  const defaultValue = resolved === "minutes" ? 30 : resolved === "wpm" ? 70 : 4;
  const sliderValue = value ?? defaultValue;
  return (
    <div className="rounded-2xl border border-line bg-canvas2/55 p-3.5 shadow-soft">
      <div className="mb-2 flex items-center justify-between gap-3 text-[13px]">
        <div className="min-w-0">
          <div className="truncate font-medium text-ink">{displayLabel}</div>
          <div className="text-[11px] text-faint">{t(hintKey)}</div>
        </div>
        <div className="flex items-center gap-2">
          <RoutineValueBadge
            label={label}
            value={value}
            defaultValue={defaultValue}
            unit={resolved}
            accent={accent}
            onChange={onChange}
          />
          {onRemove && (
            <button
              onClick={onRemove}
              className="rounded-lg p-1 text-faint transition-colors hover:bg-panel2 hover:text-accent2"
              aria-label={t("journal.removeRoutine")}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>
      <Slider value={sliderValue} min={min} max={max} step={step} onChange={onChange} accent={accent} />
    </div>
  );
}

function makeMetric(label: string, unit?: RoutineUnit, value: number | null = null): RoutineMetric {
  const resolved = resolveRoutineUnit(label, unit);
  const defaultValue = resolved === "minutes" ? 30 : resolved === "wpm" ? 70 : 4;
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    label,
    value: value ?? defaultValue,
    unit: resolved,
  };
}

function hasRoutineLabel(label: string, names: string[]): boolean {
  const lower = label.toLowerCase();
  return names.some((name) => lower.includes(name));
}

function enteredRoutines(routines: RoutineMetric[]): RoutineMetric[] {
  return routines.filter((routine) => routine.label.trim() && routine.value != null);
}

function namedValueFromRoutines(routines: RoutineMetric[], names: string[]): number | null {
  const match = routines.find((routine) => hasRoutineLabel(routine.label, names));
  return match?.value ?? null;
}

export function JournalEditor({
  open,
  entry,
  settings,
  onClose,
  onSave,
  onDelete,
  onPersistRoutine,
  onBackfillRoutineLabels,
}: {
  open: boolean;
  entry: JournalEntry | null;
  settings: Settings;
  onClose: () => void;
  onSave: (e: JournalEntry) => void;
  onDelete: (id: string) => void;
  onPersistRoutine?: (label: string, unit?: RoutineUnit) => void | Promise<void>;
  onBackfillRoutineLabels?: () => void;
}) {
  const { t, language } = useI18n();
  const moodScale = useScale("mood");
  const energyScale = useScale("energy");
  const focusScale = useScale("focus");
  const alertnessScale = useScale("alertness");
  const [draft, setDraft] = useState<JournalEntry | null>(entry);
  const [presetToAdd, setPresetToAdd] = useState("");
  const [customRoutine, setCustomRoutine] = useState("");
  const [persisting, setPersisting] = useState(false);
  const autosaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!entry) {
      setDraft(null);
      setCustomRoutine("");
      return;
    }
    const seen = new Set<string>();
    const routines = entry.routines.filter((r) => {
      const key = r.label.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const base = routines.length === entry.routines.length ? entry : { ...entry, routines };
    const saved = loadJournalDraft(entry.id);
    // Restore draft if it belongs to the same day and is newer than the persisted entry.
    if (saved && saved.date === entry.date) {
      const savedAt = saved.draft?.updatedAt ? new Date(saved.draft.updatedAt).getTime() : 0;
      const entryAt = entry.updatedAt ? new Date(entry.updatedAt).getTime() : 0;
      if (Number.isFinite(savedAt) && savedAt >= entryAt) {
        setDraft(saved.draft);
      } else {
        setDraft(base);
      }
    } else {
      setDraft(base);
    }
    setCustomRoutine("");
  }, [entry, open]);

  // Debounced local autosave so accidental close/offline doesn't lose text.
  useEffect(() => {
    if (!open) return;
    if (!draft) return;
    if (!draft.id) return;

    if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      saveJournalDraft({
        v: 1,
        entryId: draft.id,
        date: draft.date,
        ts: Date.now(),
        draft: { ...draft, updatedAt: new Date().toISOString() },
      });
    }, 400);

    return () => {
      if (autosaveTimerRef.current) window.clearTimeout(autosaveTimerRef.current);
    };
  }, [draft, open]);

  useEffect(() => {
    if (open) onBackfillRoutineLabels?.();
  }, [open, onBackfillRoutineLabels]);

  const routineNames = useMemo(
    () => new Set((draft?.routines ?? []).map((r) => r.label.toLowerCase())),
    [draft]
  );

  const presetOptions = useMemo(() => {
    const goals = settings.trackingGoals.map((g) => g.label);
    const combined = [...new Set([...goals, ...ROUTINE_PRESETS.map((p) => p.label)])];
    return combined.filter((r) => !routineNames.has(r.toLowerCase()));
  }, [settings.trackingGoals, routineNames]);

  useEffect(() => {
    if (presetOptions.length > 0) {
      if (!presetOptions.includes(presetToAdd)) {
        setPresetToAdd(presetOptions[0]!);
      }
    } else {
      setPresetToAdd("");
    }
  }, [presetOptions, presetToAdd]);

  const labelFor = (label: string) =>
    displayRoutineLabel(label, language, t, settings.trackingGoals);

  if (!draft) return null;

  const set = <K extends keyof JournalEntry>(k: K, v: JournalEntry[K]) =>
    setDraft((d) => (d ? { ...d, [k]: v } : d));

  const sleepLevel = sleepLevelFromEntry(draft) ?? 3;
  const sleepGoal = settings.goals.sleep;
  const sleepHours = hoursFromSleepLevel(sleepLevel);
  const sleepBadge = sleepLevel >= sleepGoal ? "good" : sleepLevel >= sleepGoal - 1 ? "warn" : "low";

  const setRoutineValue = (id: string, value: number) => {
    set(
      "routines",
      draft.routines.map((r) => (r.id === id ? { ...r, value } : r))
    );
  };
  const removeRoutine = (id: string) => {
    set(
      "routines",
      draft.routines.filter((r) => r.id !== id)
    );
  };
  const addRoutine = async (label: string, persist = false, unit?: RoutineUnit) => {
    const clean = label.trim();
    if (!clean) return;
    const lower = clean.toLowerCase();
    const saved = settings.trackingGoals.find((g) => g.label.toLowerCase() === lower);
    const resolved = resolveRoutineUnit(clean, unit ?? saved?.unit);
    setDraft((d) => {
      if (!d) return d;
      if (d.routines.some((r) => r.label.trim().toLowerCase() === lower)) return d;
      return { ...d, routines: [...d.routines, makeMetric(clean, resolved)] };
    });
    if (persist && onPersistRoutine) {
      setPersisting(true);
      try {
        await onPersistRoutine(clean, resolved);
      } finally {
        setPersisting(false);
      }
    }
  };

  const morning = getMorningMetrics(draft);
  const evening = getEveningMetrics(draft);

  const patchSlot = (slot: "morning" | "evening", patch: { mood?: number; energy?: number; alertness?: number; focus?: number }) => {
    setDraft((d) => (d ? patchCheckIn(d, slot, patch) : d));
  };

  const save = () => {
    const routines = enteredRoutines(draft.routines);
    const sports = namedValueFromRoutines(routines, ["spor", "hareket", "yürüyüş", "egzersiz", "sport", "walk"]);
    const nutrition = namedValueFromRoutines(routines, ["beslen", "diyet", "su", "nutrition", "diet"]);
    const diction = namedValueFromRoutines(routines, ["diksiyon", "pratik", "language"]);
    const tangible = draft.wins.trim().length > 0 ? true : draft.tangibleOutput;
    clearJournalDraft(draft.id);
    onSave(
      syncLegacyMentalFields({
        ...draft,
        routines,
        bedtime: "",
        wakeTime: "",
        sleepHours: sleepHours ?? draft.sleepHours,
        sleepQuality: sleepLevel,
        sports,
        nutrition,
        diction,
        tangibleOutput: tangible,
        updatedAt: new Date().toISOString(),
      })
    );
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <div className="max-h-[88vh] overflow-y-auto px-5 pb-5 pt-6 sm:px-7">
        <div className="mb-1 flex items-center gap-2">
          <Moon size={18} className="text-accent" />
          <h2 className="text-lg font-semibold">{t("journal.entryTitle")}</h2>
        </div>
        <p className="mb-6 text-[13px] text-faint">
          {relativeDay(draft.date, language)} · {formatLong(draft.date, language)}
        </p>

        <Section title={t("journal.sleepSection")} hint={t("journal.sleepHint")}>
          <p className="mb-3 text-[12px] leading-relaxed text-faint">{t("journal.sleepPick")}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {sleepBadge != null && (
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[12px] font-medium",
                  sleepBadge === "good" && "bg-good/15 text-good",
                  sleepBadge === "warn" && "bg-warn/15 text-warn",
                  sleepBadge === "low" && "bg-accent2/15 text-accent2"
                )}
              >
                ~{sleepHours} {t("unit.hour")}
              </span>
            )}
          </div>
          <div className="mt-4">
            <SleepLevelPicker
              value={sleepLevel}
              onChange={(v) => set("sleepQuality", v)}
            />
          </div>
          <Field label={t("journal.sleepNote")} className="mt-3">
            <Textarea
              autoGrow
              placeholder={t("journal.sleepNotePh")}
              value={draft.sleepNote}
              onChange={(e) => set("sleepNote", e.target.value)}
            />
          </Field>
        </Section>

        <Section title={t("journal.morningQuota")} hint={t("journal.morningQuotaHint")}>
          <p className="mb-3 text-[12px] leading-relaxed text-faint">{t("journal.morningQuotaText")}</p>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[13px] text-muted">{t("journal.mood")}</p>
              <ScalePicker scale={moodScale} value={morning.mood} onChange={(v) => patchSlot("morning", { mood: v })} />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">{t("journal.energy")}</p>
              <ScalePicker
                scale={energyScale}
                value={morning.energy}
                onChange={(v) => patchSlot("morning", { energy: v })}
              />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">{t("journal.alertness")}</p>
              <ScalePicker
                scale={alertnessScale}
                value={morning.alertness ?? null}
                onChange={(v) => patchSlot("morning", { alertness: v })}
              />
            </div>
          </div>
        </Section>

        <Section title={t("journal.eveningQuota")} hint={t("journal.eveningQuotaHint")}>
          <p className="mb-3 text-[12px] leading-relaxed text-faint">{t("journal.eveningQuotaText")}</p>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[13px] text-muted">{t("journal.mood")}</p>
              <ScalePicker scale={moodScale} value={evening.mood} onChange={(v) => patchSlot("evening", { mood: v })} />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">{t("journal.energy")}</p>
              <ScalePicker
                scale={energyScale}
                value={evening.energy}
                onChange={(v) => patchSlot("evening", { energy: v })}
              />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">{t("journal.focus")}</p>
              <ScalePicker
                scale={focusScale}
                value={evening.focus ?? null}
                onChange={(v) => patchSlot("evening", { focus: v })}
              />
            </div>
          </div>
        </Section>

        <Section title={t("journal.routinesSection")} hint={t("journal.routinesHint")}>
          <div className="space-y-3.5">
            {draft.routines.map((routine, index) => (
              <RoutineSlider
                key={routine.id}
                label={routine.label}
                displayLabel={labelFor(routine.label)}
                value={routine.value}
                unit={resolveRoutineUnit(routine.label, routine.unit)}
                index={index}
                onChange={(v) => setRoutineValue(routine.id, v)}
                onRemove={() => removeRoutine(routine.id)}
              />
            ))}
          </div>

          <div className="mt-4 rounded-2xl border border-dashed border-line2 bg-canvas2/35 p-3.5">
            <p className="mb-2 text-[11px] text-faint">{t("journal.routineAddHelp")}</p>
            <p className="mb-1.5 text-[11px] font-medium text-muted">{t("journal.presetToday")}</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Select
                value={presetToAdd}
                onChange={(e) => setPresetToAdd(e.target.value)}
                aria-label={t("journal.presetToday")}
              >
                {presetOptions.length ? (
                  presetOptions.map((p) => (
                    <option key={p} value={p}>
                      {labelFor(p)}
                    </option>
                  ))
                ) : (
                  <option>{t("journal.allRoutinesAdded")}</option>
                )}
              </Select>
              <Button
                variant="outline"
                size="md"
                onClick={() => void addRoutine(presetToAdd, false, presetUnitForLabel(presetToAdd))}
                disabled={!presetOptions.length}
              >
                <Plus size={15} /> {t("journal.addToday")}
              </Button>
            </div>
            <p className="mb-1.5 mt-3 text-[11px] font-medium text-muted">{t("journal.newRoutineAccount")}</p>
            <div className="flex gap-2">
              <Input
                value={customRoutine}
                onChange={(e) => setCustomRoutine(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void addRoutine(customRoutine, true).then(() => setCustomRoutine(""));
                  }
                }}
                placeholder={t("journal.customRoutinePh")}
              />
              <Button
                variant="soft"
                size="md"
                disabled={persisting || !customRoutine.trim()}
                onClick={() => {
                  void addRoutine(customRoutine, true).then(() => setCustomRoutine(""));
                }}
              >
                <Plus size={15} /> {t("journal.addToAccount")}
              </Button>
            </div>
          </div>
        </Section>

        <Section title={t("journal.notesSection")} hint={t("journal.notesHint")}>
          <div className="space-y-3">
            <Field label={t("journal.wins")} hint={t("journal.winsHint")}>
              <Textarea
                autoGrow
                placeholder={t("journal.winsPh")}
                value={draft.wins}
                onChange={(e) => set("wins", e.target.value)}
                className="min-h-[56px]"
              />
            </Field>
            <Field label={t("journal.review")} hint={t("journal.reviewHint")}>
              <Textarea
                autoGrow
                placeholder={t("journal.reviewPh")}
                value={draft.comment}
                onChange={(e) => set("comment", e.target.value)}
              />
            </Field>
            <Field label={t("journal.nextDay")} hint={t("journal.nextDayHint")}>
              <Textarea
                autoGrow
                placeholder={t("journal.nextDayPh")}
                value={draft.nextDay}
                onChange={(e) => set("nextDay", e.target.value)}
              />
            </Field>
          </div>
        </Section>

        <div className="mt-6 flex items-center gap-2 border-t border-line pt-4">
          <Button
            variant="danger"
            size="md"
            onClick={() => {
              clearJournalDraft(draft.id);
              onDelete(draft.id);
              onClose();
            }}
          >
            <Trash2 size={16} /> {t("common.delete")}
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="md" onClick={onClose}>
              <X size={16} /> {t("common.close")}
            </Button>
            <Button variant="primary" size="md" onClick={save}>
              <Check size={16} /> {t("common.save")}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mb-6 rounded-3xl border border-line bg-canvas2/35 p-4 shadow-soft">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-[13px] font-semibold uppercase tracking-wide text-faint">{title}</h3>
        {hint && <span className="text-[11px] text-faint">{hint}</span>}
      </div>
      {children}
    </section>
  );
}
