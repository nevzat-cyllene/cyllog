import type { JournalEntry, Project, Settings } from "./types";
import {
  buildInsights,
  computeStreak,
  dailySeries,
  namedRoutineValue,
  periodStats,
} from "./insights";
import { dateKey } from "./date";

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
      const movement = namedRoutineValue(e, ["spor", "hareket", "yürüyüş", "egzersiz"]);
      const nutrition = namedRoutineValue(e, ["beslen", "diyet", "su"]);
      const reading = namedRoutineValue(e, ["kitap", "okuma", "reading"]);
      const parts = [
        e.date,
        `uyku=${e.sleepHours ?? "?"}s`,
        `kalite=${e.sleepQuality ?? "?"}/10`,
        `mood=${e.mood ?? "?"}/5`,
        `enerji=${e.energy ?? "?"}/5`,
        `odak=${e.focus ?? "?"}/5`,
        `hareket=${movement ?? "?"}/10`,
        `beslenme=${nutrition ?? "?"}/10`,
        `okuma=${reading ?? "?"}/10`,
        `cikti=${e.tangibleOutput == null ? "?" : e.tangibleOutput ? "evet" : "hayir"}`,
      ];
      return parts.join(" | ") + (e.comment ? ` | degerlendirme="${e.comment.slice(0, 90)}"` : "");
    })
    .join("\n");
}

function systemPrompt(name: string): string {
  return `Sen ${name || "kullanıcı"} için çalışan analitik, rasyonel ve pozitivist bir sistem yorumcususun.
Kimliğin ve Felsefen:
- Kant, Hegel, Foucault ve modern oyun teorisi/davranış bilimleri ekseninde düşünürsün.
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
  const prompt =
    `Son 14 günlük ampirik veri seti:\n${compact}\n\n` +
    `Özet Metrikler: Uyku ${stats.sleep ?? "?"}s, Mood ${stats.mood ?? "?"}/5, Enerji ${stats.energy ?? "?"}/5, Rutin Uyumu ${stats.routine ?? "?"}/10, Somut Çıktı Oranı %${stats.tangibleRate ?? "?"}.\n\n` +
    `Görev:\n` +
    `1. Bu verilerdeki en baskın davranışsal veya yapısal örüntüyü teşhis et (Oyun teorisi veya yapısalcı bir perspektifle).\n` +
    `2. Sistemin işleyişindeki en kritik sürtünmeyi (friction) acımasızca yüzleştir.\n` +
    `3. Önümüzdeki hafta için rasyonel ve ölçülebilir iki kesin müdahale (düzeltme) dikte et.`;
  return run(settings, prompt, () => localAnalysis(entries, settings));
}

export async function reflectEntry(
  settings: Settings,
  entry: JournalEntry
): Promise<AIResult> {
  const movement = namedRoutineValue(entry, ["spor", "hareket", "yürüyüş", "egzersiz"]);
  const nutrition = namedRoutineValue(entry, ["beslen", "diyet", "su"]);
  const prompt =
    `Bugünün girdi verileri (${entry.date}):\n` +
    `Uyku: ${entry.sleepHours ?? "?"}s (Kalite: ${entry.sleepQuality ?? "?"}/10)\n` +
    `Mental Durum: Mood ${entry.mood ?? "?"}/5, Enerji ${entry.energy ?? "?"}/5, Odak ${entry.focus ?? "?"}/5\n` +
    `Fiziksel/Biyolojik: Hareket ${movement ?? "?"}/10, Beslenme ${nutrition ?? "?"}/10\n` +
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
      `Veri Kesiti: Uyku ${stats.sleep ?? "?"}s · Mood ${stats.mood ?? "?"}/5 · Rutin ${stats.routine ?? "?"}/10 · Somut Çıktı %${stats.tangibleRate ?? "?"}. Süreklilik: ${streak} gün.`,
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
  if ((stats.sleep ?? 0) < 6 && (stats.energy ?? 5) <= 2.5) {
    return "Analiz: Uyku açığı ve enerji düşüklüğü arasında nedensel bir bağ görünüyor. Daha karmaşık stratejilerden önce biyolojik temel ritmi onarın.";
  }
  if ((stats.routine ?? 0) < 4 && (stats.tangibleRate ?? 100) < 40) {
    return "Analiz: Disiplinsizlik ve verimsizlik sarmalı mevcut. Mikro hedeflere dönerek sistem sürtünmesini acilen sıfırlamanız gerekiyor.";
  }
  return "Analiz: Verilerde belirgin bir yapısal kırılma yok; ancak sistem optimal verimlilikte de çalışmıyor. Parametreleri kaydetmeye devam edin.";
}

function localEntryReflection(entry: JournalEntry): string {
  const tone =
    (entry.mood ?? 0) >= 4
      ? "Bilişsel kapasite ve sistem uyumu optimal seviyede."
      : (entry.mood ?? 0) <= 2
        ? "Sistemde yüksek sürtünme tespit edildi. Bilişsel veya fiziksel bir darboğaz söz konusu."
        : "Sistem nötr bantta rölantide çalışıyor.";
  const tip =
    (entry.sleepHours ?? 99) < 6
      ? "Uyku açığı rasyonel karar alma yetinizi kısıtlıyor."
      : entry.tangibleOutput === false
        ? "Faaliyet var ancak somut bir çıktıya dönüşmemiş. Efor israfı riski yüksek."
        : "Faaliyet ile somut çıktı üretimi arasında tutarlılık var.";
  const plan = entry.nextDay
    ? `Yarınki eylem planını tekil ve ölçülebilir bir mikro adıma indirge: "${entry.nextDay.slice(0, 90)}".`
    : "Yarın için mutlak bir 'ilk hareket' tanımlanmamış. Bu durum karar yorgunluğuna ve sürtünmeye yol açacaktır.";
  return `${tone} ${tip}\n\n${plan}`;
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
