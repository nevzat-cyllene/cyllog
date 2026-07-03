import type { JournalEntry, Settings } from "./types";
import { addDaysKey, dateKey, diffDays, weekday } from "./date";
import {
  dayDrift,
  energyDrift,
  getEveningMetrics,
  getMorningMetrics,
} from "./journalCheckIns";

export interface Insight {
  id: string;
  tone: "good" | "warn" | "info" | "neutral";
  title: string;
  text: string;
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

export function routineScore(entry: JournalEntry): number | null {
  return avg(routineValues(entry));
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
    movement: round1(avg(entries.map((e) => namedRoutineValue(e, ["spor", "hareket", "yürüyüş", "egzersiz"])))),
    nutrition: round1(avg(entries.map((e) => namedRoutineValue(e, ["beslen", "diyet", "su"])))),
    reading: round1(avg(entries.map((e) => namedRoutineValue(e, ["kitap", "okuma", "reading"])))),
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
      movement: e ? namedRoutineValue(e, ["spor", "hareket", "yürüyüş", "egzersiz"]) : null,
      nutrition: e ? namedRoutineValue(e, ["beslen", "diyet", "su"]) : null,
      reading: e ? namedRoutineValue(e, ["kitap", "okuma", "reading"]) : null,
      routine: e ? routineScore(e) : null,
      tangible: e?.tangibleOutput === true ? 1 : e?.tangibleOutput === false ? 0 : null,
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
        title: "Uyku tabanı yeterli görünüyor",
        text: `Ortalama uyku ${stats.sleep} saat. Bu, tanımladığın ${goal} saat eşiğinin üstünde; bilişsel dayanıklılık için iyi bir baz oluşturuyor.`,
      });
    } else {
      const gap = Math.round((goal - stats.sleep) * 10) / 10;
      out.push({
        id: "sleep-low",
        tone: "warn",
        title: "Uyku tabanı zayıf",
        text: `Ortalama uyku ${stats.sleep} saat; hedefin ${goal}. Yaklaşık ${gap} saatlik açık, odak ve duygu durum varyansını açıklayan ana sürücü olabilir.`,
      });
    }
  }

  const sleepMorningEnergy = pearsonPairs(entries, (e) => e.sleepHours, (e) => getMorningMetrics(e).energy);
  const cSleepMorning = fmtCorr(sleepMorningEnergy);
  if (cSleepMorning) {
    out.push({
      id: "corr-sleep-morning-energy",
      tone: cSleepMorning.tone,
      title: "Uyku → sabah enerjisi",
      text: `Dün gece uyku süresi ile sabah enerjisi arasında ${cSleepMorning.label} ilişki var (r=${round1(sleepMorningEnergy!)}). Bu, biyolojik toparlanmanın sabah kotasında göründüğünü gösterir.`,
    });
  }

  const sleepMorningMood = pearsonPairs(entries, (e) => e.sleepQuality, (e) => getMorningMetrics(e).mood);
  const cSleepMood = fmtCorr(sleepMorningMood);
  if (cSleepMood) {
    out.push({
      id: "corr-sleep-quality-morning-mood",
      tone: cSleepMood.tone,
      title: "Uyku kalitesi → sabah ruh hali",
      text: `Uyku kalitesi ile sabah ruh hali arasında ${cSleepMood.label} korelasyon (r=${round1(sleepMorningMood!)}). Kalite süresinden bağımsız bir sinyal olabilir.`,
    });
  }

  const routineEveningEnergy = pearsonPairs(entries, routineScore, (e) => getEveningMetrics(e).energy);
  const c2 = fmtCorr(routineEveningEnergy);
  if (c2) {
    out.push({
      id: "corr-routine-evening-energy",
      tone: c2.tone,
      title: "Rutin yoğunluğu → akşam enerjisi",
      text: `Gün sonu rutin skoru ile akşam enerjisi arasında ${c2.label} ilişki var (r=${round1(routineEveningEnergy!)}). Yürütme kalitesi, gün içi enerjiyi açıklıyor olabilir.`,
    });
  }

  const routineEveningFocus = pearsonPairs(entries, routineScore, (e) => getEveningMetrics(e).focus ?? null);
  const cRoutineFocus = fmtCorr(routineEveningFocus);
  if (cRoutineFocus) {
    out.push({
      id: "corr-routine-evening-focus",
      tone: cRoutineFocus.tone,
      title: "Rutin → akşam odağı",
      text: `Rutin skoru ile gün sonu odağı arasında ${cRoutineFocus.label} bağlantı (r=${round1(routineEveningFocus!)}).`,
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
        text: `Sabahdan akşama ortalama drift +${avgDrift}. Gün ilerledikçe sistem toparlanıyor; akşam saatleri üretken pencere olabilir.`,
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

  const bestDay = bestWeekday(entries);
  if (bestDay) {
    out.push({
      id: "best-day",
      tone: "info",
      title: "Zamanlama avantajı",
      text: `${bestDay.day} günleri ortalama ruh+enerji skoru en yüksek (${bestDay.score}/10). Zor işleri bu pencereye yığmak rasyonel olur.`,
    });
  }

  if (stats.reading != null && stats.reading < 3) {
    out.push({
      id: "reading-low",
      tone: "neutral",
      title: "Seçtiğin ek rutinler düşük kalmış",
      text: `Özellikle okuma/öğrenme benzeri ikincil rutinlerde devamlılık zayıf. Bunları ana hedeflerine bağlamadan sürdürmek zor olabilir.`,
    });
  }

  return out;
}

function pearsonPairs(
  entries: JournalEntry[],
  fa: (e: JournalEntry) => number | null,
  fb: (e: JournalEntry) => number | null
): number | null {
  const pairs: [number, number][] = [];
  for (const e of entries) {
    const a = fa(e);
    const b = fb(e);
    if (a != null && b != null) pairs.push([a, b]);
  }
  return pearson(
    pairs.map((p) => p[0]),
    pairs.map((p) => p[1])
  );
}

function bestWeekday(entries: JournalEntry[]): { day: string; score: number } | null {
  const buckets: Record<number, number[]> = {};
  for (const e of entries) {
    const d = new Date(e.date + "T00:00:00").getDay();
    const evening = getEveningMetrics(e);
    const score = avg([evening.mood, evening.energy]);
    if (score == null) continue;
    (buckets[d] ??= []).push(score);
  }
  let best: { day: string; score: number } | null = null;
  const names = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
  for (const [k, arr] of Object.entries(buckets)) {
    if (arr.length < 2) continue;
    const s = avg(arr)!;
    const score = Math.round(s * 10) / 10;
    if (!best || score > best.score) best = { day: names[Number(k)], score };
  }
  return best;
}

export function daysSinceLastEntry(entries: JournalEntry[]): number | null {
  if (!entries.length) return null;
  const latest = entries.map((e) => e.date).sort().at(-1)!;
  return diffDays(latest, dateKey());
}
