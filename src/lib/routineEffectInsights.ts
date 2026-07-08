import type { JournalEntry } from "./types";
import type { AppLanguage } from "./types";
import { resolveRoutineUnit } from "./content";
import { getEveningMetrics, getMorningMetrics } from "./journalCheckIns";
import { translate, type MessageKey } from "./i18n/messages";
import { formatRoutineValue } from "./routineUnits";

type InsightTone = "good" | "warn" | "info" | "neutral";

type RoutineInsight = {
  id: string;
  tone: InsightTone;
  title: string;
  text: string;
};

function pearson(xs: number[], ys: number[]): number | null {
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

function spearman(xs: number[], ys: number[]): number | null {
  if (xs.length !== ys.length || xs.length < 3) return null;
  return pearson(rank(xs), rank(ys));
}

const MIN_CORR_PAIRS = 5;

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
const MIN_MENTION_EACH = 2;
const MAX_ROUTINE_INSIGHTS = 8;

type MetricTarget = {
  id: string;
  metricKey: MessageKey;
  value: (e: JournalEntry) => number | null;
};

const METRIC_TARGETS: MetricTarget[] = [
  { id: "evening-focus", metricKey: "insight.metricEveningFocus", value: (e) => getEveningMetrics(e).focus ?? null },
  { id: "evening-mood", metricKey: "insight.metricEveningMood", value: (e) => getEveningMetrics(e).mood ?? null },
  { id: "evening-energy", metricKey: "insight.metricEveningEnergy", value: (e) => getEveningMetrics(e).energy ?? null },
  { id: "morning-energy", metricKey: "insight.metricMorningEnergy", value: (e) => getMorningMetrics(e).energy },
  { id: "sleep-hours", metricKey: "insight.metricSleep", value: (e) => e.sleepHours },
];

function avg(nums: (number | null)[]): number | null {
  const vals = nums.filter((n): n is number => n != null);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function round1(n: number | null): number | null {
  return n == null ? null : Math.round(n * 10) / 10;
}

function fmtCorr(lang: AppLanguage, r: number | null): { label: string; tone: InsightTone } | null {
  if (r == null) return null;
  const a = Math.abs(r);
  let strengthKey: MessageKey;
  if (a >= 0.7) strengthKey = "insight.corrStrong";
  else if (a >= 0.45) strengthKey = "insight.corrModerate";
  else if (a >= 0.25) strengthKey = "insight.corrLight";
  else return null;
  const dirKey: MessageKey = r > 0 ? "insight.corrPositive" : "insight.corrNegative";
  return {
    label: `${translate(lang, strengthKey)} ${translate(lang, dirKey)}`,
    tone: r > 0 ? "good" : "warn",
  };
}

export function collectRoutineLabels(entries: JournalEntry[]): string[] {
  const counts = new Map<string, number>();
  for (const e of entries) {
    for (const r of e.routines ?? []) {
      const label = r.label?.trim();
      if (!label || r.value == null) continue;
      const key = label.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([k]) => {
      for (const e of entries) {
        const hit = e.routines?.find((r) => r.label.trim().toLowerCase() === k);
        if (hit) return hit.label.trim();
      }
      return k;
    });
}

function routineValue(entry: JournalEntry, label: string): number | null {
  const match = entry.routines?.find((r) => r.label.trim().toLowerCase() === label.toLowerCase());
  return match?.value ?? null;
}

function routineSearchTokens(label: string): string[] {
  const full = label.toLowerCase().trim();
  const parts = full.split(/[\s/&,–\-+]+/).filter((t) => t.length >= 3);
  return [...new Set([full, ...parts])];
}

function entryNarrativeBlob(entry: JournalEntry): string {
  return [entry.comment, entry.sleepNote, entry.wins, entry.nextDay, entry.gratitude]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function entryMentionsRoutine(entry: JournalEntry, tokens: string[]): boolean {
  const blob = entryNarrativeBlob(entry);
  if (!blob) return false;
  return tokens.some((t) => blob.includes(t));
}

function correlationInsight(
  entries: JournalEntry[],
  label: string,
  lang: AppLanguage
): RoutineInsight | null {
  const withValue = entries.filter((e) => routineValue(e, label) != null);
  if (withValue.length < MIN_CORR_PAIRS) return null;

  let best: {
    target: MetricTarget;
    r: number;
    n: number;
    tone: Insight["tone"];
    label: string;
  } | null = null;

  for (const target of METRIC_TARGETS) {
    const { r, n } = correlationPairs(
      withValue,
      (e) => routineValue(e, label),
      target.value,
      "spearman"
    );
    const fmt = fmtCorr(lang, r);
    if (!fmt || r == null) continue;
    if (!best || Math.abs(r) > Math.abs(best.r)) {
      best = { target, r, n, tone: fmt.tone, label: fmt.label };
    }
  }

  if (!best) return null;

  const slug = label.toLowerCase().replace(/[^a-z0-9ğüşıöç]+/gi, "-").slice(0, 40);
  return {
    id: `routine-corr-${slug}-${best.target.id}`,
    tone: best.tone,
    title: translate(lang, "insight.routineCorrTitle", {
      routine: label,
      metric: translate(lang, best.target.metricKey),
    }),
    text: translate(lang, "insight.routineCorrText", {
      routine: label,
      metric: translate(lang, best.target.metricKey),
      label: best.label,
      r: round1(best.r) ?? best.r,
      n: best.n,
    }),
  };
}

function narrativeInsight(entries: JournalEntry[], label: string, lang: AppLanguage): RoutineInsight | null {
  const tokens = routineSearchTokens(label);
  const mentioned: JournalEntry[] = [];
  const notMentioned: JournalEntry[] = [];

  for (const e of entries) {
    if (entryMentionsRoutine(e, tokens)) mentioned.push(e);
    else notMentioned.push(e);
  }

  if (mentioned.length < MIN_MENTION_EACH || notMentioned.length < MIN_MENTION_EACH) return null;

  const mentionFocus = round1(avg(mentioned.map((e) => getEveningMetrics(e).focus ?? null)));
  const otherFocus = round1(avg(notMentioned.map((e) => getEveningMetrics(e).focus ?? null)));
  const mentionMood = round1(avg(mentioned.map((e) => getEveningMetrics(e).mood ?? null)));
  const otherMood = round1(avg(notMentioned.map((e) => getEveningMetrics(e).mood ?? null)));

  if (mentionFocus == null || otherFocus == null) return null;

  const slug = label.toLowerCase().replace(/[^a-z0-9ğüşıöç]+/gi, "-").slice(0, 40);
  const delta = round1(mentionFocus - otherFocus);
  const tone: InsightTone =
    delta != null && delta >= 0.4 ? "good" : delta != null && delta <= -0.4 ? "warn" : "info";

  return {
    id: `routine-mention-${slug}`,
    tone,
    title: translate(lang, "insight.routineMentionTitle", { routine: label }),
    text: translate(lang, "insight.routineMentionText", {
      routine: label,
      mentionFocus,
      otherFocus,
      mentionMood: mentionMood ?? "—",
      otherMood: otherMood ?? "—",
      mentionN: mentioned.length,
      otherN: notMentioned.length,
      delta: delta != null && delta > 0 ? `+${delta}` : `${delta ?? "0"}`,
    }),
  };
}

/** Algorithmic routine + narrative pattern insights for Analytics cards. */
export function buildRoutineEffectInsights(entries: JournalEntry[], lang: AppLanguage = "tr"): RoutineInsight[] {
  const labels = collectRoutineLabels(entries);
  const out: RoutineInsight[] = [];

  for (const label of labels) {
    if (out.length >= MAX_ROUTINE_INSIGHTS) break;
    const corr = correlationInsight(entries, label, lang);
    if (corr) out.push(corr);
    if (out.length >= MAX_ROUTINE_INSIGHTS) break;
    const narr = narrativeInsight(entries, label, lang);
    if (narr) out.push(narr);
  }

  return out;
}

/** Compact block for weekly AI review prompt. */
export function summarizeRoutineEffectsForAI(entries: JournalEntry[], lang: AppLanguage = "tr"): string {
  const insights = buildRoutineEffectInsights(entries, lang);
  if (!insights.length) {
    return translate(lang, "insight.routineNoneYet");
  }
  return insights.map((i) => `• ${i.title}: ${i.text}`).join("\n");
}

/** All routine values for a day — used in AI compact logs. */
export function formatDayRoutines(entry: JournalEntry): string {
  const parts: string[] = [];
  for (const r of entry.routines ?? []) {
    if (r.value == null) continue;
    const unit = resolveRoutineUnit(r.label, r.unit);
    parts.push(`${r.label}=${formatRoutineValue(r.value, unit)}`);
  }
  return parts.join("; ");
}
