export const MONTHS_TR = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

const MONTHS_SHORT_TR = [
  "Oca", "Şub", "Mar", "Nis", "May", "Haz",
  "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara",
];

const WEEKDAYS_TR = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const WEEKDAYS_LONG_TR = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];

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

export function formatLong(key: string): string {
  const d = keyToDate(key);
  return `${d.getDate()} ${MONTHS_TR[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatMedium(key: string): string {
  const d = keyToDate(key);
  return `${d.getDate()} ${MONTHS_SHORT_TR[d.getMonth()]}`;
}

export function weekday(key: string): string {
  return WEEKDAYS_TR[keyToDate(key).getDay()];
}

export function weekdayLong(key: string): string {
  return WEEKDAYS_LONG_TR[keyToDate(key).getDay()];
}

export function relativeDay(key: string): string {
  const today = dateKey();
  const diff = diffDays(key, today);
  if (diff === 0) return "Bugün";
  if (diff === -1) return "Dün";
  if (diff === 1) return "Yarın";
  if (diff < 0 && diff >= -7) return `${Math.abs(diff)} gün önce`;
  return formatLong(key);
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
