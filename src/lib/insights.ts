import type { JournalEntry, Settings } from "./types";
import { addDaysKey, dateKey, diffDays, weekday } from "./date";
import { translate } from "./i18n/messages";
import {
  dayDrift,
  energyDrift,
  getEveningMetrics,
  getMorningMetrics,
} from "./journalCheckIns";
import { resolveRoutineUnit } from "./content";
import { normalizeRoutineValue } from "./routineUnits";
import { buildRoutineEffectInsights } from "./routineEffectInsights";

export interface Insight {
  id: string;
  tone: "good" | "warn" | "info" | "neutral";
  title: string;
  text: string;
}

const MIN_CORR_PAIRS = 7;

const TYPING_LABELS = ["klavye", "keyboard", "wpm", "yazım hızı", "yazma hızı", "typing"];

export function typingWpm(entry: JournalEntry): number | null {
  return namedRoutineValue(entry, TYPING_LABELS);
}

function avg(nums: (number | null)[]): number | null {
  const vals = nums.filter((n): n is number => n != null);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function round1(n: number | null): number | null {
  return n == null ? null : Math.round(n * 10) / 10;
}

export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const den = Math.sqrt(dx * dy);
  if (den === 0) return null;
  return num / den;
}

function rank(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i }));
  indexed.sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j < indexed.length && indexed[j].v === indexed[i].v) j++;
    const avgRank = (i + j - 1) / 2 + 1;
    for (let k = i; k < j; k++) ranks[indexed[k].i] = avgRank;
    i = j;
  }
  return ranks;
}

export function spearman(xs: number[], ys: number[]): number | null {
  if (xs.length !== ys.length || xs.length < 3) return null;
  return pearson(rank(xs), rank(ys));
}

export interface EntryStat {
  date: string;
  label: string;
  sleep: number | null;
  quality: number | null;
  mood: number | null;
  energy: number | null;
  focus: number | null;
  morningMood: number | null;
  morningEnergy: number | null;
  eveningMood: number | null;
  eveningEnergy: number | null;
  eveningFocus: number | null;
  dayDrift: number | null;
  energyDrift: number | null;
  movement: number | null;
  nutrition: number | null;
  reading: number | null;
  routine: number | null;
  tangible: number | null;
  typingWpm: number | null;
}

export function computeStreak(entries: JournalEntry[]): number {
  if (!entries.length) return 0;
  const dates = new Set(entries.map((e) => e.date));
  let streak = 0;
  let cursor = dateKey();
  if (!dates.has(cursor)) {
    cursor = addDaysKey(cursor, -1);
    if (!dates.has(cursor)) return 0;
  }
  while (dates.has(cursor)) {
    streak++;
    cursor = addDaysKey(cursor, -1);
  }
  return streak;
}

export function routineValues(entry: JournalEntry): (number | null)[] {
  if (entry.routines?.length) {
    return entry.routines.map((r) => r.value ?? null);
  }
  return [entry.sports, entry.diction, entry.nutrition];
}

export function routineNormalizedValues(entry: JournalEntry): (number | null)[] {
  if (entry.routines?.length) {
    return entry.routines
      .filter((r) => resolveRoutineUnit(r.label, r.unit) !== "wpm")
      .map((r) =>
        r.value != null ? normalizeRoutineValue(r.value, resolveRoutineUnit(r.label, r.unit), r.label) : null
      );
  }
  return [
    entry.sports != null ? normalizeRoutineValue(entry.sports, "score") : null,
    entry.diction != null ? normalizeRoutineValue(entry.diction, "score") : null,
    entry.nutrition != null ? normalizeRoutineValue(entry.nutrition, "score") : null,
  ];
}

export function routineScore(entry: JournalEntry): number | null {
  return avg(routineNormalizedValues(entry));
}

function hasLabel(label: string, query: string[]): boolean {
  const l = label.toLowerCase();
  return query.some((q) => l.includes(q));
}

export function namedRoutineValue(entry: JournalEntry, names: string[]): number | null {
  const match = (entry.routines ?? []).find((r) => hasLabel(r.label, names));
  if (match) return match.value ?? null;
  if (names.some((n) => n.includes("spor") || n.includes("hareket"))) return entry.sports ?? null;
  if (names.some((n) => n.includes("beslen") || n.includes("diyet"))) return entry.nutrition ?? null;
  if (names.some((n) => n.includes("diksiyon") || n.includes("pratik"))) return entry.diction ?? null;
  return null;
}

export function namedRoutineNormalizedValue(entry: JournalEntry, names: string[]): number | null {
  const raw = namedRoutineValue(entry, names);
  if (raw == null) return null;
  const match = (entry.routines ?? []).find((r) => hasLabel(r.label, names));
  const unit = match ? resolveRoutineUnit(match.label, match.unit) : "score";
  return normalizeRoutineValue(raw, unit, match?.label);
}

export interface PeriodStats {
  count: number;
  sleep: number | null;
  sleepGoalMet: number | null;
  quality: number | null;
  mood: number | null;
  energy: number | null;
  focus: number | null;
  morningMood: number | null;
  morningEnergy: number | null;
  eveningMood: number | null;
  eveningEnergy: number | null;
  eveningFocus: number | null;
  avgDayDrift: number | null;
  avgEnergyDrift: number | null;
  routine: number | null;
  movement: number | null;
  nutrition: number | null;
  reading: number | null;
  typingWpm: number | null;
  tangibleRate: number | null;
}

export function periodStats(entries: JournalEntry[], settings: Settings): PeriodStats {
  const count = entries.length;
  const sleepVals = entries.map((e) => e.sleepHours);
  const daysWithSleep = entries.filter((e) => e.sleepHours != null);
  const sleepGoalMet =
    daysWithSleep.length > 0
      ? (daysWithSleep.filter((e) => (e.sleepHours ?? 0) >= settings.goals.sleep).length /
          daysWithSleep.length) *
        100
      : null;
  const tangibleCount = entries.filter((e) => e.tangibleOutput === true || e.wins.trim().length > 0).length;
  return {
    count,
    sleep: round1(avg(sleepVals)),
    sleepGoalMet: sleepGoalMet == null ? null : Math.round(sleepGoalMet),
    quality: round1(avg(entries.map((e) => e.sleepQuality))),
    mood: round1(avg(entries.map((e) => getEveningMetrics(e).mood ?? e.mood))),
    energy: round1(avg(entries.map((e) => getEveningMetrics(e).energy ?? e.energy))),
    focus: round1(avg(entries.map((e) => getEveningMetrics(e).focus ?? e.focus))),
    morningMood: round1(avg(entries.map((e) => getMorningMetrics(e).mood))),
    morningEnergy: round1(avg(entries.map((e) => getMorningMetrics(e).energy))),
    eveningMood: round1(avg(entries.map((e) => getEveningMetrics(e).mood))),
    eveningEnergy: round1(avg(entries.map((e) => getEveningMetrics(e).energy))),
    eveningFocus: round1(avg(entries.map((e) => getEveningMetrics(e).focus))),
    avgDayDrift: round1(avg(entries.map((e) => dayDrift(e)))),
    avgEnergyDrift: round1(avg(entries.map((e) => energyDrift(e)))),
    routine: round1(avg(entries.map(routineScore))),
    movement: round1(avg(entries.map((e) => namedRoutineNormalizedValue(e, ["spor", "hareket", "yürüyüş", "egzersiz"])))),
    nutrition: round1(avg(entries.map((e) => namedRoutineNormalizedValue(e, ["beslen", "diyet", "su"])))),
    reading: round1(avg(entries.map((e) => namedRoutineNormalizedValue(e, ["kitap", "okuma", "reading"])))),
    typingWpm: round1(avg(entries.map((e) => typingWpm(e)))),
    tangibleRate: count > 0 ? Math.round((tangibleCount / count) * 100) : null,
  };
}

export function dailySeries(entries: JournalEntry[], days: number): EntryStat[] {
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const today = dateKey();
  const start = addDaysKey(today, -(days - 1));
  const out: EntryStat[] = [];
  for (let i = 0; i < days; i++) {
    const key = addDaysKey(start, i);
    const e = byDate.get(key);
    const morning = e ? getMorningMetrics(e) : null;
    const evening = e ? getEveningMetrics(e) : null;
    out.push({
      date: key,
      label: weekday(key),
      sleep: e?.sleepHours ?? null,
      quality: e?.sleepQuality ?? null,
      mood: evening?.mood ?? e?.mood ?? null,
      energy: evening?.energy ?? e?.energy ?? null,
      focus: evening?.focus ?? e?.focus ?? null,
      morningMood: morning?.mood ?? null,
      morningEnergy: morning?.energy ?? null,
      eveningMood: evening?.mood ?? null,
      eveningEnergy: evening?.energy ?? null,
      eveningFocus: evening?.focus ?? null,
      dayDrift: e ? dayDrift(e) : null,
      energyDrift: e ? energyDrift(e) : null,
      movement: e ? namedRoutineNormalizedValue(e, ["spor", "hareket", "yürüyüş", "egzersiz"]) : null,
      nutrition: e ? namedRoutineNormalizedValue(e, ["beslen", "diyet", "su"]) : null,
      reading: e ? namedRoutineNormalizedValue(e, ["kitap", "okuma", "reading"]) : null,
      routine: e ? routineScore(e) : null,
      tangible: e?.tangibleOutput === true ? 1 : e?.tangibleOutput === false ? 0 : null,
      typingWpm: e ? typingWpm(e) : null,
    });
  }
  return out;
}

function fmtCorr(r: number | null): { label: string; tone: Insight["tone"] } | null {
  if (r == null) return null;
  const a = Math.abs(r);
  let strength: string;
  if (a >= 0.7) strength = "güçlü";
  else if (a >= 0.45) strength = "belirgin";
  else if (a >= 0.25) strength = "hafif";
  else return null;
  const dir = r > 0 ? "pozitif" : "negatif";
  return { label: `${strength} ${dir}`, tone: r > 0 ? "good" : "warn" };
}

export function buildInsights(
  entries: JournalEntry[],
  settings: Settings,
  rangeLabel: string
): Insight[] {
  const out: Insight[] = [];
  const lang = settings.language ?? "tr";
  if (entries.length <= 3) {
    out.push({
      id: "need-data",
      tone: "info",
      title: "Örüntü için daha fazla örneklem gerek",
      text: `${rangeLabel} için 3'ten fazla kayıt gerekli. İstatistiksel yorumların güveni örneklem büyüdükçe artar.`,
    });
    return out;
  }

  const stats = periodStats(entries, settings);

  if (stats.sleep != null) {
    const goal = settings.goals.sleep;
    if (stats.sleep >= goal) {
      out.push({
        id: "sleep-good",
        tone: "good",
        title: translate(lang, "insight.sleepOkTitle"),
        text: translate(lang, "insight.sleepOkText", { sleep: stats.sleep, goal }),
      });
    } else {
      const gap = Math.round((goal - stats.sleep) * 10) / 10;
      out.push({
        id: "sleep-low",
        tone: "warn",
        title: translate(lang, "insight.sleepWeakTitle"),
        text: translate(lang, "insight.sleepWeakText", { sleep: stats.sleep, goal, gap }),
      });
    }
  }

  const sleepMorningEnergy = correlationPairs(
    entries,
    (e) => e.sleepHours,
    (e) => getMorningMetrics(e).energy,
    "pearson"
  );
  const cSleepMorning = fmtCorr(sleepMorningEnergy.r);
  if (cSleepMorning && sleepMorningEnergy.r != null) {
    out.push({
      id: "corr-sleep-morning-energy",
      tone: cSleepMorning.tone,
      title: "Uyku → sabah enerjisi",
      text: `Dün gece uyku süresi ile sabah enerjisi arasında ${cSleepMorning.label} ilişki var (r=${round1(sleepMorningEnergy.r)}, n=${sleepMorningEnergy.n}). Bu, biyolojik toparlanmanın sabah kotasında göründüğünü gösterir.`,
    });
  }

  const sleepMorningMood = correlationPairs(
    entries,
    (e) => e.sleepQuality,
    (e) => getMorningMetrics(e).mood,
    "spearman"
  );
  const cSleepMood = fmtCorr(sleepMorningMood.r);
  if (cSleepMood && sleepMorningMood.r != null) {
    out.push({
      id: "corr-sleep-quality-morning-mood",
      tone: cSleepMood.tone,
      title: "Uyku kalitesi → sabah ruh hali",
      text: `Uyku kalitesi ile sabah ruh hali arasında ${cSleepMood.label} korelasyon (r=${round1(sleepMorningMood.r)}, n=${sleepMorningMood.n}). Kalite süresinden bağımsız bir sinyal olabilir.`,
    });
  }

  const routineEveningEnergy = correlationPairs(
    entries,
    routineScore,
    (e) => getEveningMetrics(e).energy,
    "spearman"
  );
  const c2 = fmtCorr(routineEveningEnergy.r);
  if (c2 && routineEveningEnergy.r != null) {
    out.push({
      id: "corr-routine-evening-energy",
      tone: c2.tone,
      title: "Rutin yoğunluğu → akşam enerjisi",
      text: `Gün sonu rutin skoru ile akşam enerjisi arasında ${c2.label} ilişki var (r=${round1(routineEveningEnergy.r)}, n=${routineEveningEnergy.n}). Yürütme kalitesi, gün içi enerjiyi açıklıyor olabilir.`,
    });
  }

  const routineEveningFocus = correlationPairs(
    entries,
    routineScore,
    (e) => getEveningMetrics(e).focus ?? null,
    "spearman"
  );
  const cRoutineFocus = fmtCorr(routineEveningFocus.r);
  if (cRoutineFocus && routineEveningFocus.r != null) {
    out.push({
      id: "corr-routine-evening-focus",
      tone: cRoutineFocus.tone,
      title: "Rutin → akşam odağı",
      text: `Rutin skoru ile gün sonu odağı arasında ${cRoutineFocus.label} bağlantı (r=${round1(routineEveningFocus.r)}, n=${routineEveningFocus.n}).`,
    });
  }

  const driftVals = entries.map((e) => dayDrift(e)).filter((d): d is number => d != null);
  if (driftVals.length >= 4) {
    const avgDrift = round1(avg(driftVals))!;
    if (avgDrift <= -0.6) {
      out.push({
        id: "day-drift-down",
        tone: "warn",
        title: "Gün içi duygusal düşüş",
        text: `Sabahdan akşama ortalama ruh hali drift'i ${avgDrift > 0 ? "+" : ""}${avgDrift}. Gün içi yük, toplantı yoğunluğu veya enerji yönetimi baskın olabilir.`,
      });
    } else if (avgDrift >= 0.6) {
      out.push({
        id: "day-drift-up",
        tone: "good",
        title: "Gün içi toparlanma",
        text: `Sabahdan akşama ortalama drift +${avgDrift}. Gün ilerledikçe skor toparlanıyor.`,
      });
    }
  }

  if (stats.tangibleRate != null) {
    if (stats.tangibleRate >= 70) {
      out.push({
        id: "tangible-good",
        tone: "good",
        title: "Çıktı üretim oranı güçlü",
        text: `Kayıtlı günlerin %${stats.tangibleRate}'inde somut çıktı var. Bu, öznel yoğunluk hissine göre daha güvenilir bir ilerleme sinyali.`,
      });
    } else if (stats.tangibleRate < 40) {
      out.push({
        id: "tangible-low",
        tone: "warn",
        title: "Çıktı sinyali zayıf",
        text: `Yalnızca %${stats.tangibleRate} gün somut çıktı kaydı var. İş hacmi yüksek hissedilse de üretim izi düşük olabilir.`,
      });
    }
  }

  const bestDay = bestWeekday(entries, lang);
  if (bestDay) {
    out.push({
      id: "best-day",
      tone: "info",
      title: translate(lang, "insight.timingTitle"),
      text: translate(lang, "insight.timingText", { day: bestDay.day, score: bestDay.score }),
    });
  }

  if (stats.reading != null && stats.reading < 0.3) {
    out.push({
      id: "reading-low",
      tone: "neutral",
      title: "Seçtiğin ek rutinler düşük kalmış",
      text: `Okuma/öğrenme benzeri ikincil rutinlerde devamlılık düşük.`,
    });
  }

  out.push(...buildTypingInsights(entries, lang));
  out.push(...buildRoutineEffectInsights(entries, lang));

  return out;
}

function buildTypingInsights(entries: JournalEntry[], lang: import("./types").AppLanguage): Insight[] {
  const out: Insight[] = [];
  const withWpm = entries.filter((e) => typingWpm(e) != null);
  if (!withWpm.length) return out;

  const avgWpm = round1(avg(withWpm.map((e) => typingWpm(e)!)));

  if (withWpm.length < MIN_CORR_PAIRS) {
    out.push({
      id: "typing-need-data",
      tone: "info",
      title: translate(lang, "insight.typingNeedDataTitle"),
      text: translate(lang, "insight.typingNeedDataText", { n: withWpm.length, avg: avgWpm ?? "—" }),
    });
    return out;
  }

  out.push({
    id: "typing-what-is-wpm",
    tone: "info",
    title: translate(lang, "insight.typingExplainTitle"),
    text: translate(lang, "insight.typingExplainText", { avg: avgWpm ?? "—", n: withWpm.length }),
  });

  const wpmEveningFocus = correlationPairs(
    withWpm,
    typingWpm,
    (e) => getEveningMetrics(e).focus ?? null,
    "spearman"
  );
  const cFocus = fmtCorr(wpmEveningFocus.r);
  if (cFocus && wpmEveningFocus.r != null) {
    out.push({
      id: "corr-wpm-evening-focus",
      tone: cFocus.tone,
      title: translate(lang, "insight.typingWpmFocusTitle"),
      text: translate(lang, "insight.typingWpmFocusText", {
        label: cFocus.label,
        r: round1(wpmEveningFocus.r),
        n: wpmEveningFocus.n,
      }),
    });
  }

  const wpmMorningEnergy = correlationPairs(
    withWpm,
    typingWpm,
    (e) => getMorningMetrics(e).energy,
    "spearman"
  );
  const cEnergy = fmtCorr(wpmMorningEnergy.r);
  if (cEnergy && wpmMorningEnergy.r != null) {
    out.push({
      id: "corr-wpm-morning-energy",
      tone: cEnergy.tone,
      title: translate(lang, "insight.typingWpmEnergyTitle"),
      text: translate(lang, "insight.typingWpmEnergyText", {
        label: cEnergy.label,
        r: round1(wpmMorningEnergy.r),
        n: wpmMorningEnergy.n,
      }),
    });
  }

  const wpmSleep = correlationPairs(withWpm, typingWpm, (e) => e.sleepHours, "pearson");
  const cSleep = fmtCorr(wpmSleep.r);
  if (cSleep && wpmSleep.r != null) {
    out.push({
      id: "corr-wpm-sleep",
      tone: cSleep.tone,
      title: translate(lang, "insight.typingWpmSleepTitle"),
      text: translate(lang, "insight.typingWpmSleepText", {
        label: cSleep.label,
        r: round1(wpmSleep.r),
        n: wpmSleep.n,
      }),
    });
  }

  const highFocus = withWpm.filter((e) => (getEveningMetrics(e).focus ?? 0) >= 4);
  const lowFocus = withWpm.filter((e) => (getEveningMetrics(e).focus ?? 0) > 0 && (getEveningMetrics(e).focus ?? 0) < 4);
  const highAvg = round1(avg(highFocus.map((e) => typingWpm(e)!)));
  const lowAvg = round1(avg(lowFocus.map((e) => typingWpm(e)!)));
  if (highFocus.length >= 2 && lowFocus.length >= 2 && highAvg != null && lowAvg != null) {
    const delta = Math.round((highAvg - lowAvg) * 10) / 10;
    out.push({
      id: "typing-focus-band",
      tone: delta >= 3 ? "good" : delta <= -3 ? "warn" : "neutral",
      title: translate(lang, "insight.typingFocusBandTitle"),
      text: translate(lang, "insight.typingFocusBandText", {
        high: highAvg,
        low: lowAvg,
        delta: delta > 0 ? `+${delta}` : `${delta}`,
        highN: highFocus.length,
        lowN: lowFocus.length,
      }),
    });
  }

  const sorted = [...withWpm].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length >= MIN_CORR_PAIRS) {
    const idx = sorted.map((_, i) => i);
    const wpmSeries = sorted.map((e) => typingWpm(e)!);
    const focusSeries = sorted.map((e) => getEveningMetrics(e).focus ?? null);
    const wpmTrend = pearson(idx, wpmSeries);
    const focusVals = focusSeries.filter((v): v is number => v != null);
    const focusIdx = focusSeries.map((v, i) => (v != null ? i : -1)).filter((i) => i >= 0);
    const focusTrend =
      focusVals.length >= MIN_CORR_PAIRS ? pearson(focusIdx, focusVals) : null;
    if (wpmTrend != null && wpmTrend >= 0.35 && (focusTrend == null || Math.abs(focusTrend) < 0.2)) {
      out.push({
        id: "typing-practice-effect",
        tone: "info",
        title: translate(lang, "insight.typingPracticeTitle"),
        text: translate(lang, "insight.typingPracticeText", { r: round1(wpmTrend) }),
      });
    }
  }

  return out;
}

function correlationPairs(
  entries: JournalEntry[],
  fa: (e: JournalEntry) => number | null,
  fb: (e: JournalEntry) => number | null,
  method: "pearson" | "spearman" = "pearson"
): { r: number | null; n: number } {
  const pairs: [number, number][] = [];
  for (const e of entries) {
    const a = fa(e);
    const b = fb(e);
    if (a != null && b != null) pairs.push([a, b]);
  }
  const n = pairs.length;
  if (n < MIN_CORR_PAIRS) return { r: null, n };
  const xs = pairs.map((p) => p[0]);
  const ys = pairs.map((p) => p[1]);
  const r = method === "spearman" ? spearman(xs, ys) : pearson(xs, ys);
  return { r, n };
}

export { correlationPairs };

function bestWeekday(
  entries: JournalEntry[],
  lang: import("./types").AppLanguage = "tr"
): { day: string; score: number } | null {
  const buckets: Record<number, number[]> = {};
  for (const e of entries) {
    const d = new Date(e.date + "T00:00:00").getDay();
    const evening = getEveningMetrics(e);
    const score = avg([evening.mood, evening.energy]);
    if (score == null) continue;
    (buckets[d] ??= []).push(score);
  }
  let best: { day: string; score: number } | null = null;
  const locale = lang === "en" || lang === "ku" ? "en-US" : "tr-TR";
  for (const [k, arr] of Object.entries(buckets)) {
    if (arr.length < 2) continue;
    const s = avg(arr)!;
    const score = Math.round(s * 10) / 10;
    const dayName = new Intl.DateTimeFormat(locale, { weekday: "long" }).format(
      new Date(2024, 0, 7 + Number(k))
    );
    if (!best || score > best.score) best = { day: dayName, score };
  }
  return best;
}

export function daysSinceLastEntry(entries: JournalEntry[]): number | null {
  if (!entries.length) return null;
  const latest = entries.map((e) => e.date).sort().at(-1)!;
  return diffDays(latest, dateKey());
}
