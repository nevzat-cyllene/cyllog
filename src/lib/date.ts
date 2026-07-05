import type { AppLanguage } from "./types";

export const MONTHS_TR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

const MONTHS_SHORT_TR = [
  "Oca", "Şub", "Mar", "Nis", "May", "Haz",
  "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara",
];

/** Kurmancî — kurt bi navên mehan (Latin) */
const MONTHS_SHORT_KU = [
  "Çil", "Sib", "Ada", "Nîs", "Gul", "Hez",
  "Tîr", "Teb", "Îlo", "Cot", "Mij", "Ber",
];

const WEEKDAYS_TR = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const WEEKDAYS_LONG_TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

/** Kurmancî — meh û rojên hefteyê (Latin) */
const MONTHS_KU = [
  "Çile", "Sibat", "Adar", "Nîsan", "Gulan", "Hezîran",
  "Tîrmeh", "Tebax", "Îlon", "Cotmeh", "Mijdar", "Berfanbar",
];
const WEEKDAYS_KU = ["Yek", "Du", "Sê", "Çar", "Pên", "În", "Şem"]; // Paz..Cmt (Sun..Sat)
const WEEKDAYS_LONG_KU = ["Yekşem", "Duşem", "Sêşem", "Çarşem", "Pêncşem", "În", "Şemî"];
const WEEKDAYS_KU_MON_FIRST = ["Du", "Sê", "Çar", "Pên", "În", "Şem", "Yek"];

const DATE_LOCALE: Record<AppLanguage, string> = {
  tr: "tr-TR",
  en: "en-US",
  ku: "ku",
};

export function dateLocale(lang: AppLanguage = "tr"): string {
  return DATE_LOCALE[lang] ?? "tr-TR";
}

/** Local YYYY-MM-DD key for a date (no timezone drift). */
export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function keyToDate(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function addDaysKey(key: string, n: number): string {
  return dateKey(addDays(keyToDate(key), n));
}

/** Pazartesi başlangıçlı hafta anahtarı (örn. 2026-W27). Haftalık AI incelemesi için. */
export function weekKey(key: string = dateKey()): string {
  const d = keyToDate(key);
  const day = d.getDay(); // 0=Paz
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = addDays(d, mondayOffset);
  const y = monday.getFullYear();
  const start = new Date(y, 0, 1);
  const week = Math.floor((monday.getTime() - start.getTime()) / 86400000 / 7) + 1;
  return `${y}-W${String(week).padStart(2, "0")}`;
}

export function diffDays(aKey: string, bKey: string): number {
  const a = keyToDate(aKey).getTime();
  const b = keyToDate(bKey).getTime();
  return Math.round((b - a) / 86400000);
}

export function formatLong(key: string, lang: AppLanguage = "tr"): string {
  const d = keyToDate(key);
  if (lang === "tr") return `${d.getDate()} ${MONTHS_TR[d.getMonth()]} ${d.getFullYear()}`;
  if (lang === "ku") return `${d.getDate()} ${MONTHS_KU[d.getMonth()]} ${d.getFullYear()}`;
  return new Intl.DateTimeFormat(dateLocale(lang), {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}

export function formatMedium(key: string, lang: AppLanguage = "tr"): string {
  const d = keyToDate(key);
  if (lang === "tr") return `${d.getDate()} ${MONTHS_SHORT_TR[d.getMonth()]}`;
  if (lang === "ku") return `${d.getDate()} ${MONTHS_SHORT_KU[d.getMonth()]}`;
  return new Intl.DateTimeFormat(dateLocale(lang), { day: "numeric", month: "short" }).format(d);
}

export function weekday(key: string, lang: AppLanguage = "tr"): string {
  const d = keyToDate(key);
  if (lang === "tr") return WEEKDAYS_TR[d.getDay()];
  if (lang === "ku") return WEEKDAYS_KU[d.getDay()];
  return new Intl.DateTimeFormat(dateLocale(lang), { weekday: "short" }).format(d);
}

export function weekdayLong(key: string, lang: AppLanguage = "tr"): string {
  const d = keyToDate(key);
  if (lang === "tr") return WEEKDAYS_LONG_TR[d.getDay()];
  if (lang === "ku") return WEEKDAYS_LONG_KU[d.getDay()];
  return new Intl.DateTimeFormat(dateLocale(lang), { weekday: "long" }).format(d);
}

/** Full month names for selects and labels (0 = January). */
export function monthNames(lang: AppLanguage = "tr"): string[] {
  if (lang === "ku") return [...MONTHS_KU];
  if (lang === "en") {
    return Array.from({ length: 12 }, (_, i) =>
      new Intl.DateTimeFormat("en-US", { month: "long" }).format(new Date(2024, i, 1))
    );
  }
  return [...MONTHS_TR];
}

export function formatMonthYear(year: number, monthIndex0: number, lang: AppLanguage = "tr"): string {
  const d = new Date(year, monthIndex0, 1);
  if (lang === "tr") return `${MONTHS_TR[monthIndex0]} ${year}`;
  if (lang === "ku") return `${MONTHS_KU[monthIndex0]} ${year}`;
  return new Intl.DateTimeFormat(dateLocale(lang), { month: "long", year: "numeric" }).format(d);
}

export function weekdayLabelsMonFirst(lang: AppLanguage = "tr"): string[] {
  if (lang === "ku") return [...WEEKDAYS_KU_MON_FIRST];
  if (lang === "tr") {
    return Array.from({ length: 7 }, (_, i) => WEEKDAYS_TR[(i + 1) % 7]);
  }
  const mon = keyToDate("2024-01-01");
  return Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(dateLocale(lang), { weekday: "short" }).format(addDays(mon, i))
  );
}

export function relativeDay(key: string, lang: AppLanguage = "tr"): string {
  const today = dateKey();
  const diff = diffDays(key, today);
  if (lang === "tr") {
    if (diff === 0) return "Bugün";
    if (diff === -1) return "Dün";
    if (diff === 1) return "Yarın";
    if (diff < 0 && diff >= -7) return `${Math.abs(diff)} gün önce`;
    return formatLong(key, lang);
  }
  if (diff === 0) return lang === "ku" ? "Îro" : "Today";
  if (diff === -1) return lang === "ku" ? "Duh" : "Yesterday";
  if (diff === 1) return lang === "ku" ? "Sibê" : "Tomorrow";
  if (diff < 0 && diff >= -7) {
    const n = Math.abs(diff);
    return lang === "ku" ? `${n} roj berê` : `${n} days ago`;
  }
  return formatLong(key, lang);
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h < 6) return "İyi geceler";
  if (h < 12) return "Günaydın";
  if (h < 18) return "İyi günler";
  return "İyi akşamlar";
}

/** Monday-based start of the week containing the given date. */
export function startOfWeekKey(key: string): string {
  const d = keyToDate(key);
  const day = (d.getDay() + 6) % 7; // Mon=0 ... Sun=6
  return dateKey(addDays(d, -day));
}

export function rangeKeys(fromKey: string, days: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < days; i++) out.push(addDaysKey(fromKey, i));
  return out;
}

export function formatClock(time: string): string {
  if (!time) return "—";
  return time;
}

/** Estimate sleep hours from bedtime + wakeTime (handles overnight). */
export function estimateSleep(bedtime: string, wakeTime: string): number | null {
  if (!bedtime || !wakeTime) return null;
  const [bh, bm] = bedtime.split(":").map(Number);
  const [wh, wm] = wakeTime.split(":").map(Number);
  if ([bh, bm, wh, wm].some((n) => Number.isNaN(n))) return null;
  let bed = bh * 60 + bm;
  let wake = wh * 60 + wm;
  if (wake <= bed) wake += 24 * 60;
  const mins = wake - bed;
  return Math.round((mins / 60) * 10) / 10;
}
