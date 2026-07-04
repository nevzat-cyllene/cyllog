import type { JournalEntry, Project, RoutineUnit, Settings } from "./types";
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

function routineMetricText(entry: JournalEntry, names: string[]): string {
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
  return legacy != null ? formatRoutineValue(legacy, "score") : "?";
}

export interface AIResult {
  ok: boolean;
  text: string;
  source: "grok" | "local" | "error";
}

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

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
        `aksam_mood=${evening.mood ?? "?"}/5`,
        `aksam_enerji=${evening.energy ?? "?"}/5`,
        `aksam_odak=${evening.focus ?? "?"}/5`,
        `drift_ruh=${drift ?? "?"}`,
        `drift_enerji=${energyDrift(e) ?? "?"}`,
        `hareket=${movement}`,
        `beslenme=${nutrition}`,
        `okuma=${reading}`,
        `cikti=${e.tangibleOutput == null ? "?" : e.tangibleOutput ? "evet" : "hayir"}`,
      ];
      return parts.join(" | ") + (e.comment ? ` | degerlendirme="${e.comment.slice(0, 90)}"` : "");
    })
    .join("\n");
}

function systemPrompt(name: string): string {
  return `Sen ${name || "kullanıcı"} için çalışan analitik, rasyonel ve pozitivist bir sistem yorumcususun.
Kimliğin ve Felsefen:
- Kant, Hegel, Nietzsche,Sartre,Camus,Foucault ve modern oyun teorisi/davranış bilimleri ekseninde düşünürsün.
- Klişe motivasyon, kişisel gelişim koçu dili veya duygusal teselli KESİNLİKLE YASAKTIR.
- Acımasızca dürüst, yapısalcı ve pragmatik olmalısın.
- "Harika gidiyorsun", "İnanırsan başarırsın" gibi ifadeler yerine; "Verilerde sapma var", "Mevcut kaynak tahsisi irrasyonel", "Sürtünme katsayısı yüksek" gibi terimler kullan.
- Kavramsal çerçeveleri (ikidtar/disiplin analizi, maliyet/fayda matrisi, nedensellik) abartmadan analizine entegre et.

Kurallar:
1. Kısa ve net ol. (Maksimum 180 kelime).
2. Sadece ölçüm, örüntü, risk, sürtünme ve bir sonraki somut rasyonel adım üzerine konuş.
3. Elindeki veriye sadık kal. Veri yetersizse "Ampirik veri yetersiz" diyerek spekülasyon yapmayı reddet.
4. Çıktıların edebi değil, yapısal bir rapor formunda olmalıdır.`;
}

export async function askGrok(
  settings: Settings,
  messages: { role: "system" | "user"; content: string }[],
  opts?: { maxTokens?: number; system?: string; temperature?: number }
): Promise<string> {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  if (!apiKey) throw new Error("Grok API anahtarı frontend ortamında tanımlı değil.");
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "llama-3.3-70b-versatile",
      temperature: opts?.temperature ?? 0.35,
      max_tokens: opts?.maxTokens ?? 900,
      messages: [{ role: "system", content: opts?.system ?? systemPrompt(settings.name) }, ...messages],
    }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Grok hatası (${res.status}): ${t.slice(0, 160)}`);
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
    `Kan tahlili ham metni:\n${rawText.slice(0, 12000)}\n\n` +
    `Bilinen belirteçler:\n${markerDictionaryPrompt()}\n\n` +
    `Görev: Metindeki laboratuvar değerlerini çıkar. Sadece JSON dizisi döndür:\n` +
    `[{"code":"b12","name":"B12","value":350,"unit":"pg/mL","refLow":200,"refHigh":900}]`;

  try {
    const text = await askGrok(
      settings,
      [{ role: "user", content: prompt }],
      {
        maxTokens: 1200,
        temperature: 0.1,
        system:
          "Sen tahlil çıkarım asistanısın. Yalnızca geçerli JSON dizisi döndür. Türkçe tahlil raporlarından sayısal değerleri çıkar.",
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
  const prompt =
    `Son 14 günlük ampirik veri seti:\n${compact}\n\n` +
    `Özet Metrikler: Uyku ${stats.sleep ?? "?"}s, Sabah E ${stats.morningEnergy ?? "?"}/5, Akşam Mood ${stats.eveningMood ?? "?"}/5, Drift ${stats.avgDayDrift ?? "?"}, Rutin ${displayNormalizedScore(stats.routine)}, Somut Çıktı %${stats.tangibleRate ?? "?"}.${
      labLine ? labLine + "\n" : "\n"
    }` +
    `Görev:\n` +
    `1. Sabah kotası (uyku etkisi) ile akşam kotası (gün içi yürütme) arasındaki nedensel örüntüyü ayır.\n` +
    `2. Sistemin işleyişindeki en kritik sürtünmeyi (friction) acımasızca yüzleştir.\n` +
    `3. Önümüzdeki hafta için rasyonel ve ölçülebilir iki kesin müdahale dikte et.`;
  return run(settings, prompt, () => localAnalysis(entries, settings));
}

export async function reflectEntry(
  settings: Settings,
  entry: JournalEntry
): Promise<AIResult> {
  const morning = getMorningMetrics(entry);
  const evening = getEveningMetrics(entry);
  const movement = routineMetricText(entry, ["spor", "hareket", "yürüyüş", "egzersiz"]);
  const nutrition = routineMetricText(entry, ["beslen", "diyet", "su"]);
  const prompt =
    `Bugünün girdi verileri (${entry.date}):\n` +
    `Uyku (dün gece): ${entry.sleepHours ?? "?"}s (Kalite: ${entry.sleepQuality ?? "?"}/10)\n` +
    `Sabah kotası: Mood ${morning.mood ?? "?"}/5, Enerji ${morning.energy ?? "?"}/5\n` +
    `Akşam kotası: Mood ${evening.mood ?? "?"}/5, Enerji ${evening.energy ?? "?"}/5, Odak ${evening.focus ?? "?"}/5\n` +
    `Gün drift (sabah→akşam ruh): ${dayDrift(entry) ?? "?"}\n` +
    `Fiziksel/Biyolojik: Hareket ${movement}, Beslenme ${nutrition}\n` +
    `Somut Çıktı Üretimi: ${entry.tangibleOutput == null ? "?" : entry.tangibleOutput ? "Gerçekleşti" : "Sıfır Çıktı"}\n` +
    `Kullanıcı Değerlendirmesi: "${entry.comment || "-"}"\n` +
    `Yarınki Strateji: "${entry.nextDay || "-"}"\n\n` +
    `Görev:\n` +
    `1. Günü Kantiyen veya pozitivist bir dürüstlükle iki cümlede analitik olarak özetle (bahane kabul etme).\n` +
    `2. Yarınki stratejiyi daha rasyonel ve uygulanabilir kılacak tek bir 'mikro müdahale' öner.`;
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
    `Görev: Bu projeyi mühendislik, ürün mimarisi ve rasyonel maliyet/fayda perspektifinden acımasızca değerlendir.\n` +
    `1. Projedeki en zayıf/kırılgan varsayımı yüzüne vur.\n` +
    `2. Bu varsayımı çürütmek veya doğrulamak için en ucuz ve en hızlı ampirik testi öner.\n` +
    `3. Rasyonel bir sonraki adımı dikte et.`;
  return run(settings, prompt, () => ({ ok: true, source: "local", text: localProjectCoach(project) }));
}

async function run(
  settings: Settings,
  prompt: string,
  fallback: () => AIResult
): Promise<AIResult> {
  if (!hasGrok(settings)) {
    await new Promise((r) => setTimeout(r, 450));
    return fallback();
  }
  try {
    const text = await askGrok(settings, [{ role: "user", content: prompt }]);
    return { ok: true, text, source: "grok" };
  } catch (e) {
    return {
      ok: false,
      source: "error",
      text:
        (e as Error).message +
        "\n\nBağlantı kurulamadı. Sistem, yerel algoritmik inceleme katmanına geçiş yaptı.",
    };
  }
}

function localAnalysis(entries: JournalEntry[], settings: Settings): AIResult {
  const series = dailySeries(entries, 14);
  const recent = entries.filter((e) => series.some((s) => s.date === e.date));
  const stats = periodStats(recent, settings);
  const streak = computeStreak(entries);

  if (recent.length < 7) {
    return {
      ok: true,
      source: "local",
      text: [
        "Sistematik Yerel İnceleme",
        "",
        `Ampirik veri yetersiz. Güvenilir bir korelasyon analizi için yeterli girdi yok (${recent.length} gün).`,
        "En az bir haftalık kesintisiz girdi olmadan nedensel bir yorum yapmak spekülatif olur.",
        `Mevcut ham durum: Uyku ${stats.sleep ?? "?"}s · Rutin ${stats.routine ?? "?"}/10 · Somut Çıktı %${stats.tangibleRate ?? "?"}. Süreklilik: ${streak} gün.`,
      ].join("\n"),
    };
  }

  const insights = buildInsights(recent, settings, "Son 14 gün");
  const lines = insights.slice(0, 3).map((i) => `• [${i.title.toUpperCase()}]: ${i.text}`);
  const conclusion = buildConservativeConclusion(stats);
  return {
    ok: true,
    source: "local",
    text: [
      "Sistematik Yerel İnceleme",
      "",
      `Veri Kesiti: Uyku ${stats.sleep ?? "?"}s · Sabah E ${stats.morningEnergy ?? "?"}/5 · Akşam Mood ${stats.eveningMood ?? "?"}/5 · Drift ${stats.avgDayDrift ?? "?"} · Rutin ${stats.routine ?? "?"}/10 · Somut Çıktı %${stats.tangibleRate ?? "?"}. Süreklilik: ${streak} gün.`,
      "",
      ...lines,
      "",
      conclusion,
    ].join("\n"),
  };
}

function buildConservativeConclusion(stats: ReturnType<typeof periodStats>): string {
  if ((stats.tangibleRate ?? 0) >= 70 && (stats.routine ?? 0) >= 6) {
    return "Analiz: Yürütme disiplini ve somut çıktı korelasyonu yüksek. Sisteme müdahale etmeyin, mevcut rutini koruyun.";
  }
  if ((stats.sleep ?? 0) < 6 && (stats.morningEnergy ?? 5) <= 2.5) {
    return "Analiz: Uyku açığı sabah enerjisini baskılıyor. Daha karmaşık stratejilerden önce biyolojik temel ritmi onarın.";
  }
  if ((stats.routine ?? 0) < 4 && (stats.tangibleRate ?? 100) < 40) {
    return "Analiz: Disiplinsizlik ve verimsizlik sarmalı mevcut. Mikro hedeflere dönerek sistem sürtünmesini acilen sıfırlamanız gerekiyor.";
  }
  return "Analiz: Verilerde belirgin bir yapısal kırılma yok; ancak sistem optimal verimlilikte de çalışmıyor. Parametreleri kaydetmeye devam edin.";
}

function localEntryReflection(entry: JournalEntry): string {
  const evening = getEveningMetrics(entry);
  const morning = getMorningMetrics(entry);
  const drift = dayDrift(entry);
  const tone =
    (evening.mood ?? 0) >= 4
      ? "Gün sonu bilişsel uyumu optimal bandta."
      : (evening.mood ?? 0) <= 2
        ? "Gün sonunda yüksek sürtünme. Bilişsel veya fiziksel darboğaz olası."
        : "Sistem nötr bantta kapanmış.";
  const driftNote =
    drift != null && drift <= -1
      ? "Sabahdan akşama belirgin duygusal düşüş: gün içi yük baskın."
      : drift != null && drift >= 1
        ? "Gün içi toparlanma var; akşam saatleri üretken pencere olabilir."
        : "";
  const tip =
    (entry.sleepHours ?? 99) < 6
      ? `Uyku açığı sabah enerjisini (${morning.energy ?? "?"}/5) sınırlıyor olabilir.`
      : entry.tangibleOutput === false && !entry.wins.trim()
        ? "Faaliyet var ancak somut çıktı izi yok. Efor israfı riski."
        : "Faaliyet ile somut çıktı arasında tutarlılık izleniyor.";
  const plan = entry.nextDay
    ? `Yarınki eylem planını tekil ve ölçülebilir bir mikro adıma indirge: "${entry.nextDay.slice(0, 90)}".`
    : "Yarın için mutlak bir 'ilk hareket' tanımlanmamış. Bu durum karar yorgunluğuna ve sürtünmeye yol açacaktır.";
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
      ? "Hemen ampirik veri topla: Çözüm inşa etmeden önce 5 hedef kişiyle hipotez doğrulama görüşmesi yap."
      : project.status === "planning"
        ? "Planlamayı durdur. Başarı metriğini önümüzdeki hafta bitecek bir mikro-teslime bağla ve kodlamaya/üretime geç."
        : "En maliyetli veya en riskli varsayımı izole edip test et.";
  const riskText = risks.length
    ? `Kritik Sistem Açıkları: ${risks.join(", ")}.`
    : "Mevcut parametreler teorik olarak yeterli; ampirik olarak test etme aşamasındasın.";
  return `Yerel Proje Denetimi\n\n${riskText}\n\nBir Sonraki Zorunlu Adım: ${next}`;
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

function pickLocalExperiment(trigger: ExperimentTrigger): ExperimentSuggestion {
  const pool = LOCAL_EXPERIMENT_TEMPLATES[trigger.id];
  const pick = pool[Math.floor(Math.random() * pool.length)];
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
    return pickLocalExperiment(trigger);
  }

  const prompt =
    `Bağlam: ${trigger.context}\n` +
    `Hedef metrik: ${target}\n` +
    `Son 14 gün verisi:\n${compact}\n\n` +
    `Görev: Kullanıcıya tek yeni ölçüm alanı öner. Ton sade olsun; "ampirik/nedensel" gibi akademik kelimeler kullanma. ` +
    `"Şunu birkaç hafta ölçmeyi dene" tarzında yaz.\n\n` +
    `Yalnızca JSON döndür:\n` +
    `{"hypothesis":"...", "metricLabel":"...", "unit":"score|minutes", "reason":"..."}`;

  try {
    const text = await askGrok(
      settings,
      [{ role: "user", content: prompt }],
      {
        maxTokens: 400,
        temperature: 0.4,
        system:
          "Sen Cyllog deney asistanısın. Kısa, sade Türkçe. Tek bir yeni günlük metrik öner. Sadece geçerli JSON döndür.",
      }
    );
    const parsed = parseExperimentJson(text);
    if (parsed) return parsed;
    return pickLocalExperiment(trigger);
  } catch {
    return pickLocalExperiment(trigger);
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
    `Sen Cyllog proje uygulama planı uzmanısın. Türkçe, somut, uygulanabilir.\n` +
    `${EXECUTION_PLAN_RULES}\n` +
    `Yanıt yalnızca geçerli JSON. sectionData altında tam olarak şu anahtarlar olmalı: ${EXECUTION_FIELD_KEYS.join(", ")}.`;

  const fullPrompt =
    `${buildExecutionPlanPrompt(project)}\n\n` +
    `Görev: Bu projenin tasarım ve uygulama planının TÜM fazlarını detaylı üret.\n` +
    `Kritik: 6 alanın HEPSİNİ doldur (exec-summary, exec-discovery, exec-design, exec-build, exec-qa-launch, exec-tools).\n` +
    `Tek bir alanı yazıp diğerlerini atlama. Her alanda Amaç, Nasıl, Araçlar, Çıktı, Süre olsun. Kim/rol yazma.\n` +
    `Sadece JSON döndür:\n` +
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
        `Önceki yanıtta şu alanlar EKSİK veya çok kısa kaldı: ${stillMissing.join(", ")}.\n` +
        `Yalnızca bu eksik alanları detaylı doldur. Diğer alanları tekrar yazma.\n` +
        `Her eksik alan en az 5 satır olsun.\n` +
        `Sadece JSON:\n{"sectionData":{\n${executionPlanSchemaSnippet(stillMissing)}\n}}`;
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
