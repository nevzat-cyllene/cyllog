import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Clock, Moon, Plus, Trash2, X } from "lucide-react";
import type { JournalEntry, RoutineMetric, RoutineUnit, Settings } from "../lib/types";
import { Button, Field, Input, Modal, Select, Slider, Textarea } from "./ui";
import { ENERGY_SCALE, MOOD_SCALE, ROUTINE_PRESETS, presetUnitForLabel, resolveRoutineUnit, routineAccent } from "../lib/content";
import { estimateSleep, formatLong, relativeDay } from "../lib/date";
import { namedRoutineValue } from "../lib/insights";
import { clampRoutineValue, formatRoutineValue, routineSliderConfig } from "../lib/routineUnits";
import {
  getEveningMetrics,
  getMorningMetrics,
  patchCheckIn,
  syncLegacyMentalFields,
} from "../lib/journalCheckIns";
import { cn } from "../utils/cn";
import { useI18n } from "../lib/i18n/I18nContext";

const FOCUS_SCALE = [
  { value: 1, emoji: "🌫️", label: "Dağınık" },
  { value: 2, emoji: "↔️", label: "Zor" },
  { value: 3, emoji: "🙂", label: "Orta" },
  { value: 4, emoji: "🎯", label: "Net" },
  { value: 5, emoji: "🧲", label: "Akış" },
];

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
            value === s.value ? "border-accent/55 bg-accent/12 shadow-[0_14px_44px_-28px_rgba(96,165,250,.55)] ring-1 ring-accent/20" : "border-line bg-canvas2 hover:border-accent/22 hover:bg-panel2/75"
          )}
        >
          <span className="text-lg">{s.emoji}</span>
          <span className="text-[10px] text-faint">{s.label}</span>
        </button>
      ))}
    </div>
  );
}

function RoutineValueBadge({
  label,
  value,
  unit,
  accent,
  onChange,
}: {
  label: string;
  value: number;
  unit: RoutineUnit;
  accent: string;
  onChange: (v: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);
  const config = routineSliderConfig(label, unit);
  const isMinutes = unit === "minutes";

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
            setDraft(String(value));
            setEditing(false);
          }
        }}
        className="w-[4.5rem] rounded-full border border-accent/40 bg-panel2 px-2 py-0.5 text-center text-[12px] font-semibold text-ink outline-none ring-1 ring-accent/25"
        aria-label={isMinutes ? "Dakika gir" : "Puan gir"}
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => {
        setDraft(String(value));
        setEditing(true);
      }}
      className="rounded-full border border-line bg-panel2 px-2 py-0.5 text-[12px] font-semibold transition-colors hover:border-accent/35 hover:bg-panel"
      style={{ color: accent }}
      title="Net değer girmek için tıkla"
    >
      {formatRoutineValue(value, unit)}
    </button>
  );
}

function RoutineSlider({
  label,
  value,
  index,
  unit = "score",
  onChange,
  onRemove,
}: {
  label: string;
  value: number;
  index: number;
  unit?: RoutineUnit;
  onChange: (v: number) => void;
  onRemove?: () => void;
}) {
  const accent = routineAccent(index);
  const resolved = resolveRoutineUnit(label, unit);
  const { min, max, step, hint } = routineSliderConfig(label, resolved);
  return (
    <div className="rounded-2xl border border-line bg-canvas2/55 p-3.5 shadow-soft">
      <div className="mb-2 flex items-center justify-between gap-3 text-[13px]">
        <div className="min-w-0">
          <div className="truncate font-medium text-ink">{label}</div>
          <div className="text-[11px] text-faint">{hint}</div>
        </div>
        <div className="flex items-center gap-2">
          <RoutineValueBadge label={label} value={value} unit={resolved} accent={accent} onChange={onChange} />
          {onRemove && (
            <button onClick={onRemove} className="rounded-lg p-1 text-faint transition-colors hover:bg-panel2 hover:text-accent2" aria-label="Rutini kaldır">
              <X size={14} />
            </button>
          )}
        </div>
      </div>
      <Slider value={value} min={min} max={max} step={step} onChange={onChange} accent={accent} />
    </div>
  );
}

function makeMetric(label: string, unit?: RoutineUnit, value: number | null = null): RoutineMetric {
  const resolved = resolveRoutineUnit(label, unit);
  const defaultValue = resolved === "minutes" ? 30 : 4;
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    label,
    value: value ?? defaultValue,
    unit: resolved,
  };
}

export function JournalEditor({
  open,
  entry,
  settings,
  onClose,
  onSave,
  onDelete,
  onPersistRoutine,
}: {
  open: boolean;
  entry: JournalEntry | null;
  settings: Settings;
  onClose: () => void;
  onSave: (e: JournalEntry) => void;
  onDelete: (id: string) => void;
  onPersistRoutine?: (label: string, unit?: RoutineUnit) => void;
}) {
  const { language } = useI18n();
  const [draft, setDraft] = useState<JournalEntry | null>(entry);
  const [presetToAdd, setPresetToAdd] = useState("");
  const [customRoutine, setCustomRoutine] = useState("");

  useEffect(() => {
    if (!entry) {
      setDraft(null);
      setCustomRoutine("");
      return;
    }
    // Eski kayıtlarda aynı etiket iki kez gelebilir; açılışta tekilleştir.
    const seen = new Set<string>();
    const routines = entry.routines.filter((r) => {
      const key = r.label.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    setDraft(routines.length === entry.routines.length ? entry : { ...entry, routines });
    setCustomRoutine("");
  }, [entry, open]);

  const routineNames = useMemo(() => new Set((draft?.routines ?? []).map((r) => r.label.toLowerCase())), [draft]);

  const presetOptions = useMemo(() => {
    const goals = settings.trackingGoals.map((g) => g.label);
    const combined = [...new Set([...goals, ...ROUTINE_PRESETS.map((p) => p.label)])];
    return combined.filter((r) => !routineNames.has(r.toLowerCase()));
  }, [settings.trackingGoals, routineNames]);

  useEffect(() => {
    if (presetOptions.length > 0) {
      if (!presetOptions.includes(presetToAdd)) {
        setPresetToAdd(presetOptions[0]);
      }
    } else {
      setPresetToAdd("");
    }
  }, [presetOptions, presetToAdd]);

  if (!draft) return null;

  const set = <K extends keyof JournalEntry>(k: K, v: JournalEntry[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  const sleep = estimateSleep(draft.bedtime, draft.wakeTime);
  const sleepGoal = settings.goals.sleep;
  const sleepBadge = sleep == null ? null : sleep >= sleepGoal ? "good" : sleep >= sleepGoal - 1 ? "warn" : "low";

  const setRoutineValue = (id: string, value: number) => {
    set("routines", draft.routines.map((r) => (r.id === id ? { ...r, value } : r)));
  };
  const removeRoutine = (id: string) => {
    set("routines", draft.routines.filter((r) => r.id !== id));
  };
  const addRoutine = (label: string, persist = false, unit?: RoutineUnit) => {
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
    // Hesaba yazma ayrı katmanda; aynı etiket varsa tekrar eklenmez.
    if (persist) onPersistRoutine?.(clean, resolved);
  };

  const morning = getMorningMetrics(draft);
  const evening = getEveningMetrics(draft);

  const patchSlot = (slot: "morning" | "evening", patch: { mood?: number; energy?: number; focus?: number }) => {
    setDraft((d) => (d ? patchCheckIn(d, slot, patch) : d));
  };

  const save = () => {
    const sports = namedRoutineValue(draft, ["spor", "hareket", "yürüyüş", "egzersiz"]);
    const nutrition = namedRoutineValue(draft, ["beslen", "diyet", "su"]);
    const diction = namedRoutineValue(draft, ["diksiyon", "pratik"]);
    const tangible = draft.wins.trim().length > 0 ? true : draft.tangibleOutput;
    onSave(
      syncLegacyMentalFields({
        ...draft,
        sleepHours: sleep ?? draft.sleepHours,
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
          <h2 className="text-lg font-semibold">Günlük kaydı</h2>
        </div>
        <p className="mb-6 text-[13px] text-faint">
          {relativeDay(draft.date, language)} · {formatLong(draft.date, language)}
        </p>

        <Section title="Uyku" hint="dünün gecesi">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Yatış">
              <Input type="time" value={draft.bedtime} onChange={(e) => set("bedtime", e.target.value)} />
            </Field>
            <Field label="Kalkış">
              <Input type="time" value={draft.wakeTime} onChange={(e) => set("wakeTime", e.target.value)} />
            </Field>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <ClockButtons onPick={(b, w) => { set("bedtime", b); set("wakeTime", w); }} />
            {sleep != null && (
              <span className={cn("rounded-full px-2.5 py-1 text-[12px] font-medium", sleepBadge === "good" && "bg-good/15 text-good", sleepBadge === "warn" && "bg-warn/15 text-warn", sleepBadge === "low" && "bg-accent2/15 text-accent2")}>
                ~{sleep} saat
              </span>
            )}
          </div>
          <div className="mt-4">
            <RoutineSlider label="Uyku kalitesi" value={draft.sleepQuality ?? 5} index={0} onChange={(v) => set("sleepQuality", v)} />
          </div>
          <Field label="Uyku değerlendirmesi" className="mt-3">
            <Textarea placeholder="Uyku bölündü mü, akşam rutini nasıldı, sabah nasıl kalktın…" value={draft.sleepNote} onChange={(e) => set("sleepNote", e.target.value)} />
          </Field>
        </Section>

        <Section title="Sabah kotası" hint="uyandıktan sonra">
          <p className="mb-3 text-[12px] leading-relaxed text-faint">
            Dün gece uykusunun bugünkü bedelini ölçer. Sabah kaydedip çıkabilirsin; gün sonu kotasını akşam tamamlarsın.
          </p>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[13px] text-muted">Ruh hali</p>
              <ScalePicker scale={MOOD_SCALE} value={morning.mood} onChange={(v) => patchSlot("morning", { mood: v })} />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">Enerji</p>
              <ScalePicker scale={ENERGY_SCALE} value={morning.energy} onChange={(v) => patchSlot("morning", { energy: v })} />
            </div>
          </div>
        </Section>

        <Section title="Gün sonu kotası" hint="bugünü kapatırken">
          <p className="mb-3 text-[12px] leading-relaxed text-faint">
            Gün içi yürütme ve toparlanmayı ölçer. Rutinler ve notlar bu kotaya bağlıdır.
          </p>
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-[13px] text-muted">Ruh hali</p>
              <ScalePicker scale={MOOD_SCALE} value={evening.mood} onChange={(v) => patchSlot("evening", { mood: v })} />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">Enerji</p>
              <ScalePicker scale={ENERGY_SCALE} value={evening.energy} onChange={(v) => patchSlot("evening", { energy: v })} />
            </div>
            <div>
              <p className="mb-2 text-[13px] text-muted">Odak</p>
              <ScalePicker scale={FOCUS_SCALE} value={evening.focus ?? null} onChange={(v) => patchSlot("evening", { focus: v })} />
            </div>
          </div>
        </Section>

        <Section title="Rutinler" hint="gün sonu · puan veya süre">
          <div className="space-y-3.5">
            {draft.routines.map((routine, index) => (
              <RoutineSlider
                key={routine.id}
                label={routine.label}
                value={routine.value ?? (routine.unit === "minutes" ? 30 : 4)}
                unit={resolveRoutineUnit(routine.label, routine.unit)}
                index={index}
                onChange={(v) => setRoutineValue(routine.id, v)}
                onRemove={draft.routines.length > 1 ? () => removeRoutine(routine.id) : undefined}
              />
            ))}
          </div>

          <div className="mt-4 rounded-2xl border border-dashed border-line2 bg-canvas2/35 p-3.5">
            <p className="mb-2 text-[11px] text-faint">
              İkisi de listeye rutin ekler; fark kalıcılıkta. Üstteki hazır listeden ekleme yalnızca bugüne yazılır. Alttaki kendi rutinin bugüne eklenir ve hesabına kaydedilir (sonraki günlerde de gelir).
            </p>
            <p className="mb-1.5 text-[11px] font-medium text-muted">Hazır listeden (yalnızca bugün)</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <Select value={presetToAdd} onChange={(e) => setPresetToAdd(e.target.value)} aria-label="Önerilen rutinler">
                {presetOptions.length ? presetOptions.map((p) => <option key={p} value={p}>{p}</option>) : <option>Tüm rutinler eklendi</option>}
              </Select>
              <Button variant="outline" size="md" onClick={() => addRoutine(presetToAdd, false, presetUnitForLabel(presetToAdd))} disabled={!presetOptions.length}>
                <Plus size={15} /> Bugüne ekle
              </Button>
            </div>
            <p className="mb-1.5 mt-3 text-[11px] font-medium text-muted">Yeni rutin (hesaba kaydet)</p>
            <div className="flex gap-2">
              <Input
                value={customRoutine}
                onChange={(e) => setCustomRoutine(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addRoutine(customRoutine, true);
                    setCustomRoutine("");
                  }
                }}
                placeholder="Örn. aile akraba maruziyeti"
              />
              <Button
                variant="soft"
                size="md"
                onClick={() => {
                  addRoutine(customRoutine, true);
                  setCustomRoutine("");
                }}
              >
                <Plus size={15} /> Hesaba ekle
              </Button>
            </div>
          </div>
        </Section>

        <Section title="Notlar" hint="gün sonu">
          <div className="space-y-3">
            <Field label="Somut çıktı" hint="kısa">
              <Textarea placeholder="Bugün ele aldığım görünür 1–3 çıktı…" value={draft.wins} onChange={(e) => set("wins", e.target.value)} className="min-h-[56px]" />
            </Field>
            <Field label="Değerlendirme" hint="ne yaptım, ne oldu?">
              <Textarea placeholder="Bugün ne yaptım, zihnim nasıldı, sistem nerede sürtündü, çıktı ile efor uyumlu muydu…" value={draft.comment} onChange={(e) => set("comment", e.target.value)} />
            </Field>
            <Field label="Yarın için plan" hint="net & ölçülebilir">
              <Textarea placeholder="İlk hareket ne, en önemli teslim nedir, ilk 25 dakikada ne bitecek…" value={draft.nextDay} onChange={(e) => set("nextDay", e.target.value)} />
            </Field>
          </div>
        </Section>

        <div className="mt-6 flex items-center gap-2 border-t border-line pt-4">
          <Button variant="danger" size="md" onClick={() => { onDelete(draft.id); onClose(); }}>
            <Trash2 size={16} /> Sil
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="md" onClick={onClose}><X size={16} /> Kapat</Button>
            <Button variant="primary" size="md" onClick={save}><Check size={16} /> Kaydet</Button>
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

function ClockButtons({ onPick }: { onPick: (bed: string, wake: string) => void }) {
  const presets = [
    { label: "Erken", bed: "23:00", wake: "05:00" },
    { label: "Normal", bed: "00:00", wake: "07:00" },
    { label: "Geç", bed: "01:30", wake: "08:30" },
  ];
  return (
    <>
      {presets.map((p) => (
        <button key={p.label} onClick={() => onPick(p.bed, p.wake)} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel2 px-2.5 py-1 text-[12px] text-muted hover:text-ink">
          <Clock size={12} /> {p.label}
        </button>
      ))}
    </>
  );
}

