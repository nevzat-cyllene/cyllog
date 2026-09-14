import type { AppLanguage, JournalEntry, Project, RoutineUnit, Settings } from "./types";
import {
  buildExecutionPlanPrompt,
  ensureAllExecutionFields,
  EXECUTION_FIELD_KEYS,
  EXECUTION_PLAN_RULES,
  executionPlanSchemaSnippet,
  isExecutionPlanComplete,
  localExecutionPlanFallback,
  mergeTechIntoExecBuild,
  missingExecutionFields,
  parseExecutionPlanJson,
} from "./projectExecutionPlan";
import type { ExperimentTrigger } from "./experiments";
import { TRIGGER_TARGET } from "./experiments";
import {
  buildInsights,
  computeStreak,
  dailySeries,
  periodStats,
} from "./insights";
import { dateKey } from "./date";
import { dayDrift, energyDrift, getEveningMetrics, getMorningMetrics } from "./journalCheckIns";
import { resolveRoutineUnit } from "./content";
import { formatRoutineValue, displayNormalizedScore } from "./routineUnits";
import { markerDictionaryPrompt } from "./labMarkers";
import { formatDayRoutines, summarizeRoutineEffectsForAI } from "./routineEffectInsights";

function routineMetricText(entry: JournalEntry, names: string[]): string | null {
  const match = (entry.routines ?? []).find((r) => {
    const l = r.label.toLowerCase();
    return names.some((n) => l.includes(n));
  });
  if (match && match.value != null) {
    return formatRoutineValue(match.value, resolveRoutineUnit(match.label, match.unit));
  }
  const legacy =
    names.some((n) => n.includes("spor") || n.includes("hareket")) ? entry.sports
    : names.some((n) => n.includes("beslen") || n.includes("diyet")) ? entry.nutrition
    : names.some((n) => n.includes("diksiyon") || n.includes("pratik")) ? entry.diction
    : null;
  return legacy != null ? formatRoutineValue(legacy, "score") : null;
}

export interface AIResult {
  ok: boolean;
  text: string;
  source: "grok" | "local" | "error";
}

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
// Groq retired the old Llama model IDs for free/developer usage. Keep this
// configurable so a future model migration only needs an environment change.
const GROQ_MODEL = import.meta.env.VITE_GROQ_MODEL || "openai/gpt-oss-20b";

export function hasGrok(_settings: Settings): boolean {
  return Boolean(import.meta.env.VITE_GROQ_API_KEY);
}

function compactJournal(entries: JournalEntry[]): string {
  const last14 = [...entries]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);
  return last14
    .map((e) => {
      const movement = routineMetricText(e, ["spor", "hareket", "yürüyüş", "egzersiz"]);
      const nutrition = routineMetricText(e, ["beslen", "diyet", "su"]);
      const reading = routineMetricText(e, ["kitap", "okuma", "reading"]);
      const morning = getMorningMetrics(e);
      const evening = getEveningMetrics(e);
      const drift = dayDrift(e);
      const parts = [
        e.date,
        `uyku=${e.sleepHours ?? "?"}s`,
        `kalite=${e.sleepQuality ?? "?"}/10`,
        `sabah_mood=${morning.mood ?? "?"}/5`,
        `sabah_enerji=${morning.energy ?? "?"}/5`,
        `sabah_uyanıklık=${morning.alertness ?? "?"}/5`,
        `aksam_mood=${evening.mood ?? "?"}/5`,
        `aksam_enerji=${evening.energy ?? "?"}/5`,
        `aksam_odak=${evening.focus ?? "?"}/5`,
        `drift_ruh=${drift ?? "?"}`,
        `drift_enerji=${energyDrift(e) ?? "?"}`,
        movement ? `hareket=${movement}` : "",
        nutrition ? `beslenme=${nutrition}` : "",
        reading ? `okuma=${reading}` : "",
        formatDayRoutines(e) ? `rutinler=${formatDayRoutines(e)}` : "",
        `cikti=${e.tangibleOutput == null ? "?" : e.tangibleOutput ? "evet" : "hayir"}`,
      ].filter(Boolean);
      const tail = [
        e.sleepNote ? `uyku_notu="${e.sleepNote.slice(0, 80)}"` : "",
        e.comment ? `degerlendirme="${e.comment.slice(0, 90)}"` : "",
        e.wins ? `ciktilar="${e.wins.slice(0, 70)}"` : "",
      ].filter(Boolean);
      return parts.join(" | ") + (tail.length ? ` | ${tail.join(" | ")}` : "");
    })
    .join("\n");
}

/** UI dili = AI çıktı dili. Kullanıcı girdileri başka dilde olabilir; çevrilmez, okunur. */
export function aiOutputLanguage(settings: Settings): AppLanguage {
  return settings.language ?? "tr";
}

const AI_LANG_NAME: Record<AppLanguage, string> = {
  tr: "Turkish",
  en: "English",
  ku: "Kurdish (Kurmanji, Latin script)",
};

/**
 * Piyasa standardı (Notion AI / ChatGPT app UI):
 * - Uygulama dili seçimi AI'nin YAZDIĞI metni belirler.
 * - Günlük, proje notları, ses transkripti kullanıcı diliyle kalır (girdi).
 * - Dil değişince geçmiş girdiler çevrilmez; yeni analizler yeni dilde yazılır.
 */
export function languageInstruction(settings: Settings): string {
  const lang = aiOutputLanguage(settings);
  const name = AI_LANG_NAME[lang];
  return (
    `OUTPUT LANGUAGE (mandatory):\n` +
    `- Write ALL new analysis, summaries, plans, suggestions, and field values you generate in ${name}.\n` +
    `- User journal entries, project notes, and voice transcripts may be in another language. READ them as-is; do NOT translate or rewrite historical user content in the input.\n` +
    `- Your NEW output (including updateMeta.summary and any filled project fields) must be in ${name} only.\n` +
    `- When merging into an existing field that is in another language, produce the updated field text in ${name} (the user chose this app language to read AI output).\n`
  );
}

function systemPrompt(name: string): string {
  return `You are Cyllog's analytical assistant for ${name || "the user"}.

Voice:
- Clear-eyed coach: respectful, direct, never condescending.
- Grounded in what was logged — patterns, friction, next step.
- Plain language a busy person can scan in half a minute.
- Honest about limits ("kesin değil, ama kayıtlar şunu gösteriyor").
- No thesis tone, no lab-report coldness, no motivational poster, no philosopher name-drops.

Rules:
1. Short paragraphs (max ~180 words unless asked otherwise).
2. Prefer concrete verbs and everyday words over abstract jargon.
3. If data is thin, say so without lecturing.`;
}

function weeklyReviewSystemPrompt(name: string): string {
  return `You are Cyllog's weekly review assistant for ${name || "the user"}.

Voice (mandatory):
- Same as above: rational, warm-professional, human.
- Read like a thoughtful colleague summarizing someone's calendar and journal — not a statistics paper.
- When linking sleep, morning check-in, evening check-in, and routines, use separate readable sentences.
- For routines (including custom ones like habits or environments), describe suspected links — never claim certainty.
- If the user wrote about a topic in their review fields, weave that in when it matches the numbers.

Structure:
1. Last ~14 days: sleep → morning → evening, plus any routine patterns worth noting.
2. Main friction or risk this week (one clear point).
3. Two measurable actions for the coming week.`;
}

export async function askGrok(
  settings: Settings,
  messages: { role: "system" | "user"; content: string }[],
  opts?: { maxTokens?: number; system?: string; temperature?: number }
): Promise<string> {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  if (!apiKey) throw new Error("Grok API anahtarı frontend ortamında tanımlı değil.");
  const baseSystem = opts?.system ?? systemPrompt(settings.name);
  const system = `${baseSystem}\n\n${languageInstruction(settings)}`;
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      temperature: opts?.temperature ?? 0.35,
      max_tokens: opts?.maxTokens ?? 900,
      messages: [{ role: "system", content: system }, ...messages],
    }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    let detail = t.slice(0, 240);
    try {
      const parsed = JSON.parse(t) as { error?: { message?: string } };
      detail = parsed.error?.message || detail;
    } catch {
      // Keep the raw response when Groq does not return JSON.
    }
    throw new Error(`Groq hatası (${res.status}): ${detail}`);
  }
  const json = await res.json();
  const text = json?.choices?.[0]?.message?.content;
  if (!text) throw new Error("Grok boş yanıt döndürdü.");
  return text as string;
}

function briefLabSummary(settings: Settings): string {
  const reports = settings.labReports ?? [];
  if (!reports.length) return "";
  const latest = [...reports].sort((a, b) => b.date.localeCompare(a.date))[0]!;
  const parts = latest.values.slice(0, 8).map((v) => `${v.name}=${v.value}${v.unit ? ` ${v.unit}` : ""}`);
  if (!parts.length) return "";
  return `\nBiyolojik bağlam — son tahlil (${latest.date}): ${parts.join("; ")}.`;
}

export async function extractLabValues(
  settings: Settings,
  rawText: string
): Promise<Array<{ code?: string; name?: string; value?: number; unit?: string; refLow?: number | null; refHigh?: number | null }>> {
  if (!hasGrok(settings)) {
    return [];
  }

  const prompt =
    `Kan / idrar tahlili ham metni:\n${rawText.slice(0, 20000)}\n\n` +
    `Bilinen belirteç kodları (eşleşirse code alanına yaz):\n${markerDictionaryPrompt()}\n\n` +
    `Görev: Metindeki TÜM sayısal laboratuvar sonuçlarını çıkar. Sadece bilinen kodlarla sınırlama; ` +
    `raporda geçen her belirteci ekle (üre, kreatinin, sodyum, potasyum, MCV, MCH, nötrofil vb.).\n` +
    `PDF'deki referans aralığını refLow/refHigh olarak yaz (varsa).\n` +
    `Yalnızca JSON dizisi döndür:\n` +
    `[{"code":"b12","name":"B12","value":350,"unit":"pg/mL","refLow":200,"refHigh":900}]`;

  try {
    const text = await askGrok(
      settings,
      [{ role: "user", content: prompt }],
      {
        maxTokens: 4000,
        temperature: 0.1,
        system:
          "You extract ALL numeric lab markers from the report. Do not stop at 10 items. " +
          "Include every blood/urine result present. Return only a valid JSON array. " +
          "Reports may be Turkish or other languages. Prefer PDF reference ranges when printed.",
      }
    );
    const match = text.match(/\[[\s\S]*\]/);
    if (!match) return [];
    const parsed = JSON.parse(match[0]) as Array<{
      code?: string;
      name?: string;
      value?: number;
      unit?: string;
      refLow?: number | null;
      refHigh?: number | null;
    }>;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function analyzeWeek(
  settings: Settings,
  entries: JournalEntry[]
): Promise<AIResult> {
  const series = dailySeries(entries, 14);
  const compact = compactJournal(entries);
  const stats = periodStats(
    entries.filter((e) => series.some((s) => s.date === e.date)),
    settings
  );
  const labLine = briefLabSummary(settings);
  const lang = aiOutputLanguage(settings);
  const routinePatterns = summarizeRoutineEffectsForAI(entries, lang);
  const prompt =
    `Son 14 günün günlük kayıtları:\n${compact}\n\n` +
    `Özet rakamlar: Uyku ort. ${stats.sleep ?? "?"} saat · Sabah enerji ${stats.morningEnergy ?? "?"}/5 · Akşam ruh hali ${stats.eveningMood ?? "?"}/5 · Gün içi drift ${stats.avgDayDrift ?? "?"} · Rutin ${displayNormalizedScore(stats.routine)} · Somut çıktı %${stats.tangibleRate ?? "?"}.${
      labLine ? labLine + "\n" : "\n"
    }` +
    `Rutin örüntüleri (algoritmik ön okuma — kesin değil):\n${routinePatterns}\n\n` +
    `Görev:\n` +
    `1. Sabah kotası (uyku etkisi) ile akşam kotası (gün içi yürütme) arasındaki ilişkiyi ayrı ayrı oku; akıcı paragraflarla yaz.\n` +
    `2. Takip ettiğin rutinlerden (skor, süre, WPM, özel presetler) hangi şüpheli bağlantılar görünüyor; değerlendirme/uyku notlarında geçen konularla örtüşüyorsa onları da söyle — kesinlik iddiası etme.\n` +
    `3. Bu haftanın en kritik takılma noktasını net ve kısa söyle.\n` +
    `4. Önümüzdeki hafta için ölçülebilir iki somut adım öner.`;
  return run(settings, prompt, () => localAnalysis(entries, settings), {
    system: weeklyReviewSystemPrompt(settings.name),
    temperature: 0.3,
  });
}

export async function reflectEntry(
  settings: Settings,
  entry: JournalEntry
): Promise<AIResult> {
  const morning = getMorningMetrics(entry);
  const evening = getEveningMetrics(entry);
  const movement = routineMetricText(entry, ["spor", "hareket", "yürüyüş", "egzersiz"]);
  const nutrition = routineMetricText(entry, ["beslen", "diyet", "su"]);
  const physicalParts = [
    movement ? `Hareket ${movement}` : "",
    nutrition ? `Beslenme ${nutrition}` : "",
  ].filter(Boolean);
  const prompt =
    `Bugünün girdi verileri (${entry.date}):\n` +
    `Uyku (dün gece): ${entry.sleepHours ?? "?"}s (Kalite: ${entry.sleepQuality ?? "?"}/10)\n` +
    `Sabah kotası: Mood ${morning.mood ?? "?"}/5, Enerji ${morning.energy ?? "?"}/5\n` +
    `Akşam kotası: Mood ${evening.mood ?? "?"}/5, Enerji ${evening.energy ?? "?"}/5, Odak ${evening.focus ?? "?"}/5\n` +
    `Gün drift (sabah→akşam ruh): ${dayDrift(entry) ?? "?"}\n` +
    (physicalParts.length ? `Fiziksel/Biyolojik: ${physicalParts.join(", ")}\n` : "") +
    `Somut çıktı: ${entry.tangibleOutput == null ? "?" : entry.tangibleOutput ? "Var" : "Yok"}\n` +
    `Uyku notu: "${entry.sleepNote || "-"}"\n` +
    `Gün sonu değerlendirme: "${entry.comment || "-"}"\n` +
    `Yarın planı: "${entry.nextDay || "-"}"\n` +
    (formatDayRoutines(entry) ? `Rutinler: ${formatDayRoutines(entry)}\n` : "") +
    `\nGörev:\n` +
    `1. Günü iki net cümlede özetle — dürüst ama insancıl; abartısız.\n` +
    `2. Rutinlerde veya notlarda geçen konularla sayılar örtüşüyorsa kısaca değin (kesin hüküm verme).\n` +
    `3. Yarın için tek, küçük ve ölçülebilir bir adım öner.`;
  return run(settings, prompt, () => ({ ok: true, source: "local", text: localEntryReflection(entry) }));
}

export async function projectCoach(
  settings: Settings,
  project: Project
): Promise<AIResult> {
  const prompt =
    `Proje Parametreleri:\nBaşlık: ${project.title}\n` +
    `Amaç/Pitch: ${project.pitch}\n` +
    `Piyasa/Operasyonel Gerilim: ${project.problem}\nÇözüm Mekanizması: ${project.solution}\n` +
    `Hedef Kitle (Segment): ${project.audience}\nDeğer Yakalama Modeli: ${project.revenueModel}\n` +
    `Başarı Metriği: ${project.successMetric}\nTemel Varsayımlar: ${project.assumptions}\nKonumlandırma: ${project.positioning}\n` +
    `Bütçe Tahsisi: ${project.budget ?? "?"} ${project.currency} / Harcanan Kaynak ${project.spent ?? "?"}\n` +
    `Sistem Durumu: ${project.status}, İlerleme %${project.progress}\n\n` +
    `Görev: Bu projeyi ürün ve maliyet/fayda açısından dürüstçe değerlendir — net ve insancıl yaz.\n` +
    `1. En kırılgan varsayımı açıkça söyle.\n` +
    `2. Bu varsayımı test etmenin en ucuz yolunu öner.\n` +
    `3. Rasyonel bir sonraki adımı yaz.`;
  return run(settings, prompt, () => ({ ok: true, source: "local", text: localProjectCoach(project) }));
}

async function run(
  settings: Settings,
  prompt: string,
  fallback: () => AIResult,
  opts?: { system?: string; temperature?: number; maxTokens?: number }
): Promise<AIResult> {
  if (!hasGrok(settings)) {
    await new Promise((r) => setTimeout(r, 450));
    return fallback();
  }
  try {
    const text = await askGrok(settings, [{ role: "user", content: prompt }], {
      system: opts?.system,
      temperature: opts?.temperature,
      maxTokens: opts?.maxTokens,
    });
    return { ok: true, text, source: "grok" };
  } catch (e) {
    return {
      ok: false,
      source: "error",
      text:
        (e as Error).message +
        "\n\nBağlantı kurulamadı. Yerel özet katmanına geçildi.",
    };
  }
}

function localAnalysis(entries: JournalEntry[], settings: Settings): AIResult {
  const lang = aiOutputLanguage(settings);
  const series = dailySeries(entries, 14);
  const recent = entries.filter((e) => series.some((s) => s.date === e.date));
  const stats = periodStats(recent, settings);
  const streak = computeStreak(entries);

  const header =
    lang === "en" ? "Local weekly summary" : lang === "ku" ? "Kurteya hefteyê ya herêmî" : "Yerel haftalık özet";

  if (recent.length < 7) {
    const needMore =
      lang === "en"
        ? `Not enough logs yet (${recent.length} days). A solid weekly summary needs at least 7 days.`
        : lang === "ku"
          ? `Hîn tomar têr nîn (${recent.length} roj). Ji bo kurteyeke saxlem herî kêm 7 roj pêwîst in.`
          : `Henüz yeterli kayıt yok (${recent.length} gün). Sağlam bir haftalık özet için en az 7 gün lazım.`;
    const snapshot =
      lang === "en"
        ? `So far: Sleep ${stats.sleep ?? "?"}h · Routine ${stats.routine ?? "?"}/10 · Tangible output ${stats.tangibleRate ?? "?"}%. Streak: ${streak} days.`
        : lang === "ku"
          ? `Niha: Xew ${stats.sleep ?? "?"} saet · Rûtîn ${stats.routine ?? "?"}/10 · Encam ${stats.tangibleRate ?? "?"}%. Zincîre: ${streak} roj.`
          : `Şimdilik: Uyku ${stats.sleep ?? "?"} saat · Rutin ${stats.routine ?? "?"}/10 · Somut çıktı %${stats.tangibleRate ?? "?"}. Seri: ${streak} gün.`;
    return {
      ok: true,
      source: "local",
      text: [header, "", needMore, snapshot].join("\n"),
    };
  }

  const insights = buildInsights(recent, settings, lang === "en" ? "Last 14 days" : lang === "ku" ? "14 rojên dawî" : "Son 14 gün");
  const routineInsights = summarizeRoutineEffectsForAI(recent, lang);
  const lines = insights.slice(0, 3).map((i) => `• ${i.title}: ${i.text}`);
  const conclusion = buildConservativeConclusion(stats, lang);
  const snapshotLabel =
    lang === "en" ? "Snapshot" : lang === "ku" ? "Kurte" : "Özet";
  const snapshot =
    lang === "en"
      ? `${snapshotLabel}: Sleep ${stats.sleep ?? "?"}h · Morning energy ${stats.morningEnergy ?? "?"}/5 · Evening mood ${stats.eveningMood ?? "?"}/5 · Drift ${stats.avgDayDrift ?? "?"} · Routine ${stats.routine ?? "?"}/10 · Output ${stats.tangibleRate ?? "?"}%. Streak: ${streak} days.`
      : lang === "ku"
        ? `${snapshotLabel}: Xew ${stats.sleep ?? "?"} saet · Enerjiya sibê ${stats.morningEnergy ?? "?"}/5 · Rewşa êvarê ${stats.eveningMood ?? "?"}/5 · Drift ${stats.avgDayDrift ?? "?"} · Rûtîn ${stats.routine ?? "?"}/10 · Encam ${stats.tangibleRate ?? "?"}%. Zincîre: ${streak} roj.`
        : `${snapshotLabel}: Uyku ${stats.sleep ?? "?"} saat · Sabah enerji ${stats.morningEnergy ?? "?"}/5 · Akşam ruh hali ${stats.eveningMood ?? "?"}/5 · Drift ${stats.avgDayDrift ?? "?"} · Rutin ${stats.routine ?? "?"}/10 · Somut çıktı %${stats.tangibleRate ?? "?"}. Seri: ${streak} gün.`;
  return {
    ok: true,
    source: "local",
    text: [header, "", snapshot, "", ...lines, routineInsights ? ["", routineInsights].join("\n") : "", "", conclusion].filter(Boolean).join("\n"),
  };
}

function buildConservativeConclusion(stats: ReturnType<typeof periodStats>, lang: AppLanguage = "tr"): string {
  const label = lang === "en" ? "Takeaway" : lang === "ku" ? "Encam" : "Sonuç";
  if ((stats.tangibleRate ?? 0) >= 70 && (stats.routine ?? 0) >= 6) {
    return lang === "en"
      ? `${label}: Output and routine look strong. Keep the current rhythm; no need to overhaul.`
      : lang === "ku"
        ? `${label}: Encam û rûtîn xurt in. Rîtmê parastinê — guhertina mezin pêwîst nîne.`
        : `${label}: Çıktı ve rutin güçlü görünüyor. Mevcut ritmi koru; büyük değişiklik gerekmiyor.`;
  }
  if ((stats.sleep ?? 0) < 6 && (stats.morningEnergy ?? 5) <= 2.5) {
    return lang === "en"
      ? `${label}: Sleep is likely holding back morning energy. Fix rest before adding more tactics.`
      : lang === "ku"
        ? `${label}: Kêmasiya xewê dibe ku energiya sibê sînordar bike. Berî taktîkên nû, bingeha xewê rast bikin.`
        : `${label}: Uyku açığı sabah enerjisini baskılıyor olabilir. Yeni taktiklerden önce uyku temelini düzelt.`;
  }
  if ((stats.routine ?? 0) < 4 && (stats.tangibleRate ?? 100) < 40) {
    return lang === "en"
      ? `${label}: Routine and visible output are both low. Shrink goals to one or two daily wins.`
      : lang === "ku"
        ? `${label}: Rûtîn û encama berçav her du lawaz in. Armancan biçûk bikin — rojane 1–2 biserketin.`
        : `${label}: Rutin ve somut çıktı ikisi de düşük. Hedefleri küçült; günlük 1–2 net kazanıma odaklan.`;
  }
  return lang === "en"
    ? `${label}: No major break in the pattern, but you're not at peak either. Keep logging; the picture will sharpen.`
    : lang === "ku"
      ? `${label}: Şikestineke mezin nîne, lê li ser asta herî bilind jî nînî. Tomarê berdewam bike; dîmen zelaltir dibe.`
      : `${label}: Belirgin bir kırılma yok ama zirvede de değilsin. Kayıt tutmaya devam et; tablo netleşecek.`;
}

function localEntryReflection(entry: JournalEntry): string {
  const evening = getEveningMetrics(entry);
  const morning = getMorningMetrics(entry);
  const drift = dayDrift(entry);
  const tone =
    (evening.mood ?? 0) >= 4
      ? "Gün sonu genel olarak iyi kapanmış."
      : (evening.mood ?? 0) <= 2
        ? "Gün sonu zor geçmiş; enerji veya odak düşük kalmış olabilir."
        : "Gün nötr bandta kapanmış.";
  const driftNote =
    drift != null && drift <= -1
      ? "Sabahdan akşama ruh hali belirgin düşmüş."
      : drift != null && drift >= 1
        ? "Gün içinde toparlanma var; akşam daha iyi görünüyor."
        : "";
  const tip =
    (entry.sleepHours ?? 99) < 6
      ? `Uyku kısa kalmış (${entry.sleepHours ?? "?"} saat); sabah enerjisi (${morning.energy ?? "?"}/5) bundan etkilenmiş olabilir.`
      : entry.tangibleOutput === false && !entry.wins.trim()
        ? "Aktivite var ama somut çıktı izi zayıf — yoğunluk hissi yanıltıcı olabilir."
        : "Kayıtlar genel olarak tutarlı görünüyor.";
  const plan = entry.nextDay
    ? `Yarın için planı tek net adıma indir: "${entry.nextDay.slice(0, 90)}".`
    : "Yarın için ilk adımı henüz tanımlamamışsın — sabah tek cümlelik bir öncelik yaz.";
  return `${tone}${driftNote ? ` ${driftNote}` : ""} ${tip}\n\n${plan}`;
}

function localProjectCoach(project: Project): string {
  const risks: string[] = [];
  if (!project.audience) risks.push("hedef segment tamamen varsayımsal");
  if (!project.revenueModel) risks.push("değer yakalama modeli irrasyonel");
  if (!project.problem) risks.push("çözülen piyasa/sistem gerilimi tanımsız");
  if (!project.successMetric) risks.push("başarı kriteri ölçülemez");
  if (!project.deadline) risks.push("zaman kısıtı eksikliği eylemsizlik yaratıyor");
  const next =
    project.status === "idea"
      ? "Önce 5 hedef kişiyle kısa görüşme yap; çözüm kodlamadan önce problemi doğrula."
      : project.status === "planning"
        ? "Planı durdur; önümüzdeki hafta bitecek tek bir teslim tanımla ve üretime geç."
        : "En riskli varsayımı seç ve küçük bir testle kontrol et.";
  const riskText = risks.length
    ? `Dikkat: ${risks.join(", ")}.`
    : "Temel alanlar dolu görünüyor; şimdi test ve teslim aşamasındasın.";
  return `Yerel proje özeti\n\n${riskText}\n\nSonraki adım: ${next}`;
}

export function todayKeyLocal(): string {
  return dateKey();
}

export interface ExperimentSuggestion {
  hypothesis: string;
  metricLabel: string;
  unit: RoutineUnit;
  reason?: string;
  source: "ai" | "rule";
}

const LOCAL_EXPERIMENT_TEMPLATES: Record<
  ExperimentTrigger["id"],
  { hypothesis: string; metricLabel: string; unit: RoutineUnit; reason: string }[]
> = {
  morning_energy_mystery: [
    {
      hypothesis: "Uyku yeterli görünüyor ama sabah enerjisi düşük kalıyor — yatmadan önce ekran süresi etkili olabilir.",
      metricLabel: "Ekran süresi (yatmadan önce)",
      unit: "minutes",
      reason: "Mavi ışık ve uyarıcı içerik sabah toparlanmasını geciktirebilir.",
    },
    {
      hypothesis: "Sabah enerjisi beklediğinden düşük — son kafein saatini birkaç hafta izlemek faydalı olabilir.",
      metricLabel: "Kafein (son içim saati)",
      unit: "score",
      reason: "Geç kafein uyku kalitesini bozmadan sabah enerjisini düşürebilir.",
    },
    {
      hypothesis: "Akşam yemeği ağırlığı sabah enerjini etkiliyor olabilir — kısa süre ölçmeyi dene.",
      metricLabel: "Akşam yemeği ağırlığı",
      unit: "score",
      reason: "Geç veya ağır öğünler sabah dinlenmiş hissetmeyi zorlaştırabilir.",
    },
  ],
  day_collapse: [
    {
      hypothesis: "Gün içi ruh düşüşü belirgin — öğle sonrası kafein alışkanlığını izlemek mantıklı.",
      metricLabel: "Öğle sonrası kafein",
      unit: "score",
      reason: "Geç kafein öğleden sonra enerji dalgalanması yaratabilir.",
    },
    {
      hypothesis: "Gün ortasında çöküş var — gün içi hareket miktarını bir süre kaydet.",
      metricLabel: "Gün içi hareket",
      unit: "minutes",
      reason: "Kısa hareket molaları öğleden sonra odağı destekleyebilir.",
    },
    {
      hypothesis: "Öğle yemeği ağırlığı gün içi enerjini etkiliyor olabilir.",
      metricLabel: "Öğle yemeği",
      unit: "score",
      reason: "Ağır öğle yemeği öğleden sonra yavaşlama yaratabilir.",
    },
  ],
  focus_gap: [
    {
      hypothesis: "Rutinler yüksek ama akşam odağı düşük — derin çalışma süresini ölçmeyi dene.",
      metricLabel: "Derin çalışma",
      unit: "minutes",
      reason: "Odaklı blok süresi akşam yorgunluğunu açıklayabilir.",
    },
    {
      hypothesis: "Akşam odağı beklenenden düşük — bildirim kesintilerini birkaç hafta puanla.",
      metricLabel: "Bildirim kesintisi",
      unit: "score",
      reason: "Sık kesintiler gün sonu odak skorunu düşürebilir.",
    },
    {
      hypothesis: "Planlı molalar akşam odağını etkiliyor olabilir — kısa süre kaydet.",
      metricLabel: "Planlı molalar",
      unit: "score",
      reason: "Molaların düzeni gün sonu performansını şekillendirebilir.",
    },
  ],
  unexplained_mood_swing: [
    {
      hypothesis: "Akşam ruh hali dalgalı — gün içi stres tetikleyicilerini izlemek faydalı olabilir.",
      metricLabel: "Stres tetikleyicisi",
      unit: "score",
      reason: "Belirgin stres anları akşam ruh halini açıklayabilir.",
    },
    {
      hypothesis: "Ruh hali dalgalanması yüksek — sosyal etkileşim düzeyini bir süre ölç.",
      metricLabel: "Sosyal etkileşim",
      unit: "score",
      reason: "Sosyal yük veya yalnızlık akşam modunu etkileyebilir.",
    },
    {
      hypothesis: "Akşam rutinin ruh halini şekillendiriyor olabilir — kısa süre puanla.",
      metricLabel: "Akşam rutini",
      unit: "score",
      reason: "Kapanış ritüelleri gün sonu duygusal tonu belirleyebilir.",
    },
  ],
};

const LOCAL_EXPERIMENT_EN: typeof LOCAL_EXPERIMENT_TEMPLATES = {
  morning_energy_mystery: [
    {
      hypothesis: "Sleep looks fine but morning energy stays low — screen time before bed may matter.",
      metricLabel: "Screen time (before bed)",
      unit: "minutes",
      reason: "Try measuring this for a few weeks to see how morning mood and energy shift.",
    },
    {
      hypothesis: "Morning energy is lower than expected — tracking your last caffeine time may help.",
      metricLabel: "Caffeine (last intake)",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how morning mood and energy shift.",
    },
    {
      hypothesis: "Heavy dinner may be affecting morning energy — worth a short measurement window.",
      metricLabel: "Dinner heaviness",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how morning mood and energy shift.",
    },
  ],
  day_collapse: [
    {
      hypothesis: "Daytime mood drop is clear — afternoon caffeine habits may be involved.",
      metricLabel: "Afternoon caffeine",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how daytime mood shifts.",
    },
    {
      hypothesis: "Midday crash shows up — track daytime movement for a while.",
      metricLabel: "Daytime movement",
      unit: "minutes",
      reason: "Try measuring this for a few weeks to see how daytime mood shifts.",
    },
    {
      hypothesis: "Lunch heaviness may be affecting daytime energy.",
      metricLabel: "Lunch",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how daytime mood shifts.",
    },
  ],
  focus_gap: [
    {
      hypothesis: "Routines are high but evening focus is low — try measuring deep work time.",
      metricLabel: "Deep work",
      unit: "minutes",
      reason: "Try measuring this for a few weeks to see how evening focus shifts.",
    },
    {
      hypothesis: "Evening focus is lower than expected — score notification interruptions for a few weeks.",
      metricLabel: "Notification interruptions",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how evening focus shifts.",
    },
    {
      hypothesis: "Planned breaks may be shaping evening focus — log them briefly.",
      metricLabel: "Planned breaks",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how evening focus shifts.",
    },
  ],
  unexplained_mood_swing: [
    {
      hypothesis: "Evening mood is volatile — tracking daytime stress triggers may help.",
      metricLabel: "Stress trigger",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how evening mood shifts.",
    },
    {
      hypothesis: "Mood swings are high — measure social interaction for a while.",
      metricLabel: "Social interaction",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how evening mood shifts.",
    },
    {
      hypothesis: "Evening routine may be shaping mood — score it for a short period.",
      metricLabel: "Evening routine",
      unit: "score",
      reason: "Try measuring this for a few weeks to see how evening mood shifts.",
    },
  ],
};

const LOCAL_EXPERIMENT_KU: typeof LOCAL_EXPERIMENT_TEMPLATES = {
  morning_energy_mystery: [
    {
      hypothesis: "Xew baş xuya dike lê energiya sibê nizm dimîne — dema ekranê berî razanê dibe bandor bike.",
      metricLabel: "Dema ekranê (berî razanê)",
      unit: "minutes",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê di rojê de bibînî.",
    },
    {
      hypothesis: "Energiya sibê ji hêviyê nizmtir e — dema dawî ya kafeînê çend hefteyan bişopîne.",
      metricLabel: "Kafeîn (dema dawî)",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê di rojê de bibînî.",
    },
    {
      hypothesis: "Giraniya şîvê dibe ku energiya sibê bandor bike — demeke kurt bipîve.",
      metricLabel: "Giraniya şîvê",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê di rojê de bibînî.",
    },
  ],
  day_collapse: [
    {
      hypothesis: "Daketina ruhê di rojê de zelal e — kafeîna piştî nîvro dibe têkildar be.",
      metricLabel: "Kafeîna piştî nîvro",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê di rojê de bibînî.",
    },
    {
      hypothesis: "Di nîvro de çikîn heye — tevgera rojê demekê tomar bike.",
      metricLabel: "Tevgera rojê",
      unit: "minutes",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê di rojê de bibînî.",
    },
    {
      hypothesis: "Giraniya firavînê dibe ku energiya rojê bandor bike.",
      metricLabel: "Firavîn",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê di rojê de bibînî.",
    },
  ],
  focus_gap: [
    {
      hypothesis: "Rûtîn bilind in lê fokusa êvarê nizm e — dema kara kûr bipîve.",
      metricLabel: "Kara kûr",
      unit: "minutes",
      reason: "Vê çend hefteyan bipîve da ku guherîna fokusê bibînî.",
    },
    {
      hypothesis: "Fokusa êvarê ji hêviyê nizmtir e — qutbûnên agahdariyê çend hefteyan puan bike.",
      metricLabel: "Qutbûna agahdariyê",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna fokusê bibînî.",
    },
    {
      hypothesis: "Molayên plansaz dibe ku fokusa êvarê şekil bidin — kurt tomar bike.",
      metricLabel: "Molayên plansaz",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna fokusê bibînî.",
    },
  ],
  unexplained_mood_swing: [
    {
      hypothesis: "Rewşa ruhê ya êvarê guherbar e — tetîkerên stresa rojê bişopîne.",
      metricLabel: "Tetîkera stresê",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê bibînî.",
    },
    {
      hypothesis: "Guherîna ruhê bilind e — asta têkiliya civakî demekê bipîve.",
      metricLabel: "Têkiliya civakî",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê bibînî.",
    },
    {
      hypothesis: "Rûtîna êvarê dibe ku ruhê şekil bide — demeke kurt puan bike.",
      metricLabel: "Rûtîna êvarê",
      unit: "score",
      reason: "Vê çend hefteyan bipîve da ku guherîna rewşa ruhê bibînî.",
    },
  ],
};

function pickLocalExperiment(trigger: ExperimentTrigger, settings: Settings): ExperimentSuggestion {
  const lang = aiOutputLanguage(settings);
  const pool =
    lang === "en"
      ? LOCAL_EXPERIMENT_EN[trigger.id]
      : lang === "ku"
        ? LOCAL_EXPERIMENT_KU[trigger.id]
        : LOCAL_EXPERIMENT_TEMPLATES[trigger.id];
  const pick = pool[Math.floor(Math.random() * pool.length)]!;
  return { ...pick, source: "rule" };
}

function parseExperimentJson(raw: string): ExperimentSuggestion | null {
  const trimmed = raw.trim();
  const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return null;
  try {
    const parsed = JSON.parse(jsonMatch[0]) as {
      hypothesis?: string;
      metricLabel?: string;
      unit?: string;
      reason?: string;
    };
    const hypothesis = parsed.hypothesis?.trim();
    const metricLabel = parsed.metricLabel?.trim();
    const unit = parsed.unit === "minutes" ? "minutes" : "score";
    if (!hypothesis || !metricLabel) return null;
    return { hypothesis, metricLabel, unit, reason: parsed.reason?.trim(), source: "ai" };
  } catch {
    return null;
  }
}

export async function suggestExperiment(
  settings: Settings,
  entries: JournalEntry[],
  trigger: ExperimentTrigger
): Promise<ExperimentSuggestion | null> {
  const target = TRIGGER_TARGET[trigger.id];
  const compact = compactJournal(entries);

  if (!hasGrok(settings)) {
    await new Promise((r) => setTimeout(r, 200));
    return pickLocalExperiment(trigger, settings);
  }

  const prompt =
    `Context: ${trigger.context}\n` +
    `Target metric: ${target}\n` +
    `Last 14 days:\n${compact}\n\n` +
    `Task: Suggest exactly one new daily measurement field. Keep tone plain.\n` +
    `In "reason", write in the style of "Try measuring this for a few weeks so you can see how mood shifts during the day."\n` +
    `Use a human-readable metricLabel (not snake_case codes).\n\n` +
    `Return JSON only:\n` +
    `{"hypothesis":"...", "metricLabel":"...", "unit":"score|minutes", "reason":"..."}`;

  try {
    const text = await askGrok(
      settings,
      [{ role: "user", content: prompt }],
      {
        maxTokens: 400,
        temperature: 0.4,
        system:
          "You are the Cyllog experiment assistant. Be short and plain. Suggest exactly one new daily metric. Return only valid JSON.",
      }
    );
    const parsed = parseExperimentJson(text);
    if (parsed) return parsed;
    return pickLocalExperiment(trigger, settings);
  } catch {
    return pickLocalExperiment(trigger, settings);
  }
}

export async function generateExecutionPlan(
  settings: Settings,
  project: Project
): Promise<Partial<Project>> {
  const existing = project.sectionData ?? {};
  if (isExecutionPlanComplete(existing)) {
    return { sectionData: existing };
  }

  const finish = (partial: Record<string, string>) => ({
    sectionData: mergeTechIntoExecBuild(
      ensureAllExecutionFields({ ...existing, ...partial }, project)
    ),
  });

  if (!hasGrok(settings)) {
    await new Promise((r) => setTimeout(r, 300));
    return finish(localExecutionPlanFallback(project));
  }

  const system =
    `You are a Cyllog execution-plan specialist. Be concrete and actionable.\n` +
    `${EXECUTION_PLAN_RULES}\n` +
    `Return only valid JSON. sectionData must include exactly these keys: ${EXECUTION_FIELD_KEYS.join(", ")}.`;

  const fullPrompt =
    `${buildExecutionPlanPrompt(project)}\n\n` +
    `Task: Produce a DETAILED design & execution plan for ALL phases.\n` +
    `Critical: Fill ALL 6 keys (exec-summary, exec-discovery, exec-design, exec-build, exec-qa-launch, exec-tools).\n` +
    `Do not skip fields. Each field: Goal, How, Tools, Output, Duration. No roles/who.\n` +
    `Return JSON only:\n` +
    `{"sectionData":{\n${executionPlanSchemaSnippet()}\n}}`;

  let merged: Record<string, string> = { ...existing };

  try {
    const text = await askGrok(settings, [{ role: "user", content: fullPrompt }], {
      maxTokens: 4500,
      temperature: 0.35,
      system,
    });
    const parsed = parseExecutionPlanJson(text);
    if (parsed) merged = { ...merged, ...parsed };
  } catch {
    /* retry / fallback below */
  }

  let stillMissing = missingExecutionFields(merged);
  if (stillMissing.length > 0 && stillMissing.length < EXECUTION_FIELD_KEYS.length) {
    try {
      const retryPrompt =
        `${buildExecutionPlanPrompt(project)}\n\n` +
        `These fields were MISSING or too short: ${stillMissing.join(", ")}.\n` +
        `Fill ONLY these fields in detail. Do not rewrite other fields.\n` +
        `Each missing field at least 5 lines.\n` +
        `JSON only:\n{"sectionData":{\n${executionPlanSchemaSnippet(stillMissing)}\n}}`;
      const retryText = await askGrok(settings, [{ role: "user", content: retryPrompt }], {
        maxTokens: 2500,
        temperature: 0.3,
        system,
      });
      const retryParsed = parseExecutionPlanJson(retryText);
      if (retryParsed) {
        for (const key of stillMissing) {
          if (retryParsed[key]) merged[key] = retryParsed[key]!;
        }
      }
    } catch {
      /* ensureAllExecutionFields fills the rest */
    }
  }

  if (missingExecutionFields(merged).length === EXECUTION_FIELD_KEYS.length) {
    merged = { ...merged, ...localExecutionPlanFallback(project) };
  }

  return finish(merged);
}
