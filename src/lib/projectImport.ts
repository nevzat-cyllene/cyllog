import type { Project, ProjectStatus, ProjectType, Settings } from "./types";
import { hasGrok, askGrok } from "./ai";
import { extractTextFromFile } from "./extractDocumentText";
import { EXECUTION_PLAN_RULES, executionPlanSchemaSnippet, mergeTechIntoExecBuild } from "./projectExecutionPlan";

const PROJECT_TYPES: ProjectType[] = [
  "saas", "app", "web", "product", "content", "creator", "writing", "research", "education",
  "lesson", "event", "workshop", "community", "health", "career", "finance",
  "home", "travel", "family", "nonprofit", "other",
];

const PROJECT_STATUSES: ProjectStatus[] = ["idea", "planning", "building", "launched", "paused"];

function extractJson(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start >= 0 && end > start) return raw.slice(start, end + 1);
  return raw.trim();
}

function pickEnum<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === "string" && allowed.includes(value as T) ? (value as T) : fallback;
}

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

const BANNED_REJECT_PHRASES =
  /\b(saçma|saçmalık|saçma-sapan|aptal|gerçekçi değil|gerçekçi görünmemektedir|değerlendirilemiyor|değerlendirilememektedir|absürt)\b/i;

const FALLBACK_REJECT_MESSAGES = [
  "En son böyle bir fikri bir turnuva tribününde duymuştum; hakem kural kitabını açmadan önce maç bitmişti. Önce çözülecek gerçek bir problem seçelim.",
  "Bu daha çok gece yarısı mesajlaşma enerjisi — proje dosyası değil. Net bir hedef ve ölçülebilir bir hipotezle yeniden konuşalım.",
  "Fikir ilginç; henüz bir yol haritasına dönüşecek kadar somut değil. Bir adım geri çekilip problemi netleştirmek iyi olur.",
  "Bunu bir festival salonunda duysam gülümserdim; yatırımcı masasında ise sessizlik olurdu. Ciddi bir ihtiyaç ve ölçülebilir hedefle tekrar gel.",
];

export class ProjectRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProjectRejectedError";
  }
}

function polishRejectMessage(raw: string): string {
  const trimmed = raw.replace(/\s+/g, " ").trim();
  if (!trimmed || BANNED_REJECT_PHRASES.test(trimmed) || trimmed.length > 340) {
    return FALLBACK_REJECT_MESSAGES[Math.floor(Math.random() * FALLBACK_REJECT_MESSAGES.length)];
  }
  return trimmed.replace(/\s*[🙂😅😂🤣✨🔥]+\s*$/u, "").trim();
}

function normalizeParsed(raw: Record<string, unknown>): Partial<Project> {
  const sectionData =
    raw.sectionData && typeof raw.sectionData === "object" && !Array.isArray(raw.sectionData)
      ? (raw.sectionData as Record<string, string>)
      : {};

  const milestones = Array.isArray(raw.milestones)
    ? raw.milestones
        .map((m) => {
          if (!m || typeof m !== "object") return null;
          const row = m as Record<string, unknown>;
          const title = asString(row.title);
          if (!title) return null;
          return { id: crypto.randomUUID(), title, done: Boolean(row.done) };
        })
        .filter(Boolean)
    : [];

  const budgetItems = Array.isArray(raw.budgetItems)
    ? raw.budgetItems
        .map((b) => {
          if (!b || typeof b !== "object") return null;
          const row = b as Record<string, unknown>;
          const label = asString(row.label);
          const amount = Number(row.amount);
          if (!label || Number.isNaN(amount)) return null;
          return {
            id: crypto.randomUUID(),
            label,
            amount,
            currency: asString(row.currency) || "₺",
          };
        })
        .filter(Boolean)
    : [];

  return {
    title: asString(raw.title) || "Yeni proje",
    tagline: asString(raw.tagline),
    pitch: asString(raw.pitch),
    description: asString(raw.description),
    type: pickEnum(raw.type, PROJECT_TYPES, "other"),
    status: pickEnum(raw.status, PROJECT_STATUSES, "planning"),
    progress: typeof raw.progress === "number" ? Math.min(100, Math.max(0, raw.progress)) : 0,
    problem: asString(raw.problem),
    solution: asString(raw.solution),
    audience: asString(raw.audience),
    revenueModel: asString(raw.revenueModel),
    successMetric: asString(raw.successMetric),
    assumptions: asString(raw.assumptions),
    positioning: asString(raw.positioning),
    notes: asString(raw.notes),
    deadline: asString(raw.deadline) || null,
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => asString(t).toLowerCase()).filter(Boolean) : [],
    milestones: milestones as Project["milestones"],
    budgetItems: budgetItems as Project["budgetItems"],
    sectionData: mergeTechIntoExecBuild(sectionData),
  };
}

function localParseProjectText(text: string): Partial<Project> {
  const trimmed = text.trim();
  const lines = trimmed.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const title = lines[0]?.slice(0, 120) || "Yeni proje";
  return {
    title,
    description: trimmed,
    notes: trimmed,
    status: "planning",
  };
}

const PROJECT_JSON_SCHEMA = `{
  "title": "string",
  "tagline": "string",
  "pitch": "string",
  "description": "string",
  "type": "saas|app|web|product|content|creator|writing|research|education|lesson|event|workshop|community|health|career|finance|home|travel|family|nonprofit|other",
  "status": "idea|planning|building|launched|paused",
  "progress": 0,
  "problem": "string",
  "solution": "string",
  "audience": "string",
  "revenueModel": "string",
  "successMetric": "string",
  "assumptions": "string",
  "positioning": "string",
  "notes": "string",
  "deadline": "YYYY-MM-DD veya boş string",
  "tags": ["string"],
  "milestones": [{"title":"string","done":false}],
  "budgetItems": [{"label":"string","amount":1000,"currency":"₺"}],
  "sectionData": {
    "market-size": "",
    "alternatives": "",
    "opportunity": "",
    "direct-competitors": "",
    "indirect-competitors": "",
    "benchmark-companies": "",
    "differentiation": "",
    "moat": "",
    "channels": "",
    "message": "",
    "campaign": "",
    "marketing-strategy": "",
    "primary-metric": "",
    "secondary-metrics": "",
    "risk-signals": "",
    "finance-notes": "",
    "materials": "",
    "market-references": "",
    "checklist": "",
    ${executionPlanSchemaSnippet()}
  },
  "importMeta": {
    "verdict": "accept | reject",
    "verdictSummary": "Kabul veya red gerekçesi (red ise kullanıcıya gösterilecek tek mesaj)"
  }
}`;

const GATEKEEPER_RULES = `ÖNCE CİDDİYET FİLTRESİ (zorunlu):
1. Fikri oku. Şunlardan biri varsa importMeta.verdict = "reject" yap ve PROJE OLUŞTURMA:
   - Şaka, troll, meme, absürt veya kasıtlı saçmalık (ör. olimpiyatlara bira devirme oyunu eklemek)
   - Yasadışı, etik dışı, tehlikeli veya kamu güvenliğine aykırı fikirler
   - Fiziksel/operasyonel olarak imkânsız veya ciddi niyet taşımayan "proje" kisvesinde laf oyunu
   - Kurumsal/itibar riski çok yüksek, saçma-sapan girişim maskesi
2. RED durumunda:
   - importMeta.verdictSummary: 2–3 fluent sentences in the OUTPUT LANGUAGE (max 300 chars).
   - Ton: ince, nüktedan mizah — Borges/Calvino tadında zekice, kuru; sinema diyaloğu keskinliği; asla keko veya emoji yağmuru.
   - Mizah en fazla bir cümle; geri kalanı net ve soğukkanlı.
   - Kullanıcıya gösterilir; KABA, küfür veya aşağılayıcı dil YOK.
   - YASAK: emoji, saçma, saçmalık, aptal, absürt, gerçekçi değil, değerlendirilemiyor, görünmemektedir.
   - Bürokratik/resmi dil YASAK. Gramer hatası YASAK.
   - Örnek ton: "Bunu en son bir turnuva tribününde duymuştum; hakem bile kural kitabını açmadı. Önce çözülecek gerçek bir problem seçelim."
   - Diğer alanları minimal bırak; title = "Değerlendirme: Red", notes = kısa gerekçe.
3. KABUL (importMeta.verdict = "accept") sadece gerçekten uygulanabilir, mantıklı, ciddi niyetli fikirlerde.
   - Şüphede kalırsan reject tercih et; saçma fikirlere uzman raporu yazma.`;

const DEEP_ANALYSIS_RULES = `KABUL edilen projeler için DERİN ANALİZ (zorunlu):
- sectionData["benchmark-companies"]: En az 5 GERÇEK firma/ürün adı tek tek; her biri için madde:
  • Firma adı
  • Ne iş yapar (1 cümle)
  • Tahmini çalışan ölçeği veya büyüklük (bilinmiyorsa "Tahmini/Varsayım:")
  • Pazar konumu / pay (tahmin ise işaretle)
  • Bu projeyle ilişkisi (rakip, alternatif, ilham)
- sectionData["direct-competitors"] ve ["indirect-competitors"]: Ayrıntılı rakip haritası; boş kalmasın.
- sectionData["marketing-strategy"]: Kanal + mesaj + kampanya bütünleşik strateji; bağlamdan kopma.
- sectionData["market-references"]: Benzer projeler, raporlar, örnek case'ler; mümkünse kaynak adı/URL.
- sectionData["materials"]: Ek kaynaklar, okuma listesi, sektör raporları.
- pitch ve description: neden değerli — somut, ölçülebilir; boş övgü yok.
- budgetItems: Her kalem SPESİFİK ve ayrı ad taşımalı (ör. "Sunucu/hosting (12 ay)", "UI tasarım", "İlk ay dijital reklam").
  YASAK: "5 kalem", "toplam bütçe", "diğer giderler" gibi belirsiz etiketler.
  Kullanıcı yalnızca toplam tutar söylediyse (ör. 58.000 ₺), projeye uygun 5–7 kaleme böl; tutarlar toplamı kabaca o rakama yakın olsun.
  Her amount gerçekçi tahmin; finance-notes içinde "Tahmini dağılım:" ile özetle.
- Tüm sayısal tahminlerde "Varsayım:" veya "Tahmini:" kullan; uydurma kesin veri verme.

${EXECUTION_PLAN_RULES}`;

const IMPORT_SYSTEM = `Sen Cyllog için kıdemli girişim stratejisti ve proje yapılandırma motorusun.
${GATEKEEPER_RULES}

${DEEP_ANALYSIS_RULES}

Genel kurallar:
- SADECE geçerli JSON döndür.
- Konuşmada/metinde açıkça geçen bilgileri doğru alanlara yerleştir.
- Eksik ama proje için gerekli bölümleri makul varsayımlarla tamamla (sadece accept durumunda).
- Uydurduğun varsayımları assumptions ve ilgili sectionData'da "Varsayım:" ile işaretle.
- Bütçe kalemleri için gerçekçi tahmini tutarlar öner.`;

const VOICE_IMPORT_SYSTEM = `Sen Türkiye ve global pazarlara hakim kıdemli ürün stratejisti, girişim danışmanı ve iş planı uzmanısın.
Kullanıcı proje fikrini sesli ve dağınık anlattı — ciddi fikirleri uzman raporuna dönüştürürsün; saçma fikirleri çekinmeden reddedersin.

${GATEKEEPER_RULES}

${DEEP_ANALYSIS_RULES}

KABUL durumunda ek kurallar:
- SADECE geçerli JSON döndür; markdown veya açıklama ekleme.
- Konuşmadaki her ipucunu doğru alana yerleştir; tekrarları birleştir, gürültüyü temizle.
- pitch: 3-5 cümle — fikri net özetle, neden değerli olduğunu somut anlat.
- description: 5-8 cümle — vizyon, hedef, yaklaşım ve ilk adımlar.
- problem, solution, audience, positioning: her biri en az 2-3 cümle, spesifik.
- sectionData içindeki TÜM anahtarlar dolu olsun (accept ise).
- milestones: en az 5 somut adım; ilk 2'si bu hafta yapılabilir olsun.
- budgetItems: en az 5 kalem; her kalemin label'ı ne için harcandığını açıkça söylesin (hosting, tasarım, pazarlama vb.).
  Toplam söylenmiş ama kalemler yoksa tutarı mantıklı kalemlere böl; belirsiz isim kullanma.
- tags: 4-6 ilgili etiket.
- assumptions: numaralı liste; her satırda "Varsayım:" ile başla.
- successMetric ve sectionData["primary-metric"]: ölçülebilir KPI'lar.
- Proje türünü (type) içeriğe göre en uygun şekilde seç.
- exec-* alanları accept durumunda mutlaka dolsun; milestones ile uyumlu olsun.

TON (accept): Deneyimli danışman raporu — detaylı, yapılandırılmış, güven verici.
TON (reject): Zarif, ince mizah — bir cümlelik nüktedan keskinlik; emoji veya hype yok; proje dosyası üretme.
YASAK: Kullanıcıya "saçma/gerçekçi değil" gibi kaba ifadeler; ciddi iş planı yazmak; içi boş övgü.`;

function buildImportPrompt(input: string, fromVoice: boolean): string {
  const voiceRules = fromVoice
    ? `
Bu metin SESLİ ANLATIM transkriptidir; dağınık, tekrarlı veya eksik olabilir.
Ana fikri çıkar ve Cyllog proje şablonunun TÜM kritik alanlarını uzman seviyesinde doldur:
amaç/vizyon, segment, pazar analizi (market-size, opportunity), rakip analizi (direct/indirect, differentiation, moat),
bütçe kalemleri, pazarlama (channels, message, campaign), metrikler (primary/secondary, risk-signals), yol haritası, tasarım planı (exec-*).
Konuşmada geçmeyen ama bu proje türü için zorunlu alanları sektör bilgisiyle üret; assumptions'da belirt.
sectionData alanlarının hiçbiri boş kalmasın.`
    : `
Metinde geçen amaç, vizyon, bütçe, pazar, rakip, pazarlama, metrik bilgilerini uygun alanlara dağıt.
Kabul edilen projelerde benchmark-companies, market-references ve marketing-strategy mutlaka dolsun.`;

  return `Aşağıdaki proje metnini Cyllog uygulaması için yapılandırılmış JSON'a dönüştür.
SADECE geçerli JSON döndür, markdown veya açıklama ekleme.

ÖNCE importMeta.verdict belirle (accept veya reject). Şaka, troll veya ciddiyetsiz fikirlerde reject zorunlu.
${voiceRules}

Şema:
${PROJECT_JSON_SCHEMA}

METİN:
${input.slice(0, 12000)}`;
}

function assertImportAccepted(parsed: Record<string, unknown>): void {
  const meta = parsed.importMeta;
  if (!meta || typeof meta !== "object") return;
  const row = meta as Record<string, unknown>;
  const verdict = asString(row.verdict).toLowerCase();
  if (verdict !== "reject") return;
  const summary =
    asString(row.verdictSummary) ||
    asString(parsed.notes) ||
    asString(parsed.pitch) ||
    "";
  throw new ProjectRejectedError(polishRejectMessage(summary));
}

function stripImportMeta(parsed: Record<string, unknown>): Record<string, unknown> {
  const { importMeta: _, ...rest } = parsed;
  return rest;
}

async function parseWithGrok(settings: Settings, input: string, fromVoice: boolean): Promise<Partial<Project>> {
  const raw = await askGrok(
    settings,
    [{ role: "user", content: buildImportPrompt(input, fromVoice) }],
    {
      maxTokens: fromVoice ? 6500 : 4000,
      system: fromVoice ? VOICE_IMPORT_SYSTEM : IMPORT_SYSTEM,
      temperature: fromVoice ? 0.45 : 0.4,
    }
  );
  try {
    const parsed = JSON.parse(extractJson(raw)) as Record<string, unknown>;
    assertImportAccepted(parsed);
    return normalizeParsed(stripImportMeta(parsed));
  } catch (e) {
    if (e instanceof SyntaxError) {
      return localParseProjectText(input);
    }
    throw e;
  }
}

export async function parseProjectFromText(settings: Settings, text: string): Promise<Partial<Project>> {
  const input = text.trim();
  if (!input) throw new Error("Metin boş olamaz.");

  if (!hasGrok(settings)) {
    return localParseProjectText(input);
  }

  return parseWithGrok(settings, input, false);
}

export async function parseProjectFromVoiceTranscript(
  settings: Settings,
  transcript: string,
  audioBlob?: Blob | null
): Promise<{ partial: Partial<Project>; transcript: string }> {
  let input = transcript.trim();
  if (!input && audioBlob) {
    const { transcribeAudio } = await import("./speech");
    input = await transcribeAudio(audioBlob);
  }
  if (!input) throw new Error("Konuşma metni boş. Lütfen tekrar kaydedin.");

  if (!hasGrok(settings)) {
    return { partial: localParseProjectText(input), transcript: input };
  }

  if (audioBlob && audioBlob.size > 0) {
    try {
      const { transcribeAudio } = await import("./speech");
      const whisperText = await transcribeAudio(audioBlob);
      if (whisperText.length > input.length * 0.6) {
        input = whisperText;
      } else if (!input.includes(whisperText) && whisperText.length > 20) {
        input = `${input}\n\n${whisperText}`.trim();
      }
    } catch {
      /* live transcript yeterli */
    }
  }

  return { partial: await parseWithGrok(settings, input, true), transcript: input };
}

export async function parseProjectFromFile(settings: Settings, file: File): Promise<Partial<Project>> {
  const text = await extractTextFromFile(file);
  return parseProjectFromText(settings, text);
}
