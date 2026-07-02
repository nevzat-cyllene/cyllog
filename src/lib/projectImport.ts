import type { Project, ProjectStatus, ProjectType, Settings } from "./types";
import { hasGrok, askGrok } from "./ai";
import { extractTextFromFile } from "./extractDocumentText";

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
    sectionData,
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
    "differentiation": "",
    "moat": "",
    "channels": "",
    "message": "",
    "campaign": "",
    "primary-metric": "",
    "secondary-metrics": "",
    "risk-signals": "",
    "finance-notes": "",
    "materials": "",
    "checklist": ""
  }
}`;

const IMPORT_SYSTEM = `Sen Cyllog için proje yapılandırma motorusun.
Kurallar:
- SADECE geçerli JSON döndür.
- Konuşmada/metinde açıkça geçen bilgileri doğru alanlara yerleştir.
- Eksik ama proje için gerekli bölümleri makul varsayımlarla tamamla.
- Uydurduğun veya çıkardığın varsayımları assumptions alanında ve ilgili sectionData metinlerinde "Varsayım:" ile işaretle.
- Bütçe kalemleri için gerçekçi tahmini tutarlar öner.`;

const VOICE_IMPORT_SYSTEM = `Sen Türkiye ve global pazarlara hakim kıdemli ürün stratejisti, girişim danışmanı ve iş planı uzmanısın.
Kullanıcı proje fikrini sesli ve dağınık anlattı — sen onu sanki bir uzman danışman saatlerce çalışıp hazırlamış gibi derin, uygulanabilir ve güven verici bir Cyllog proje dosyasına dönüştürürsün.

KURALLAR:
- SADECE geçerli JSON döndür; markdown veya açıklama ekleme.
- Konuşmadaki her ipucunu doğru alana yerleştir; tekrarları birleştir, gürültüyü temizle.
- pitch: 3-5 cümle — fikri net özetle, neden değerli olduğunu somut anlat, kullanıcıyı cesaretlendir ama boş slogan kullanma.
- description: 5-8 cümle — vizyon, hedef, yaklaşım ve ilk adımlar; profesyonel ama sıcak ton.
- problem, solution, audience, positioning: her biri en az 2-3 cümle, spesifik.
- sectionData içindeki TÜM anahtarlar dolu olsun; her biri en az 2 cümle (pazar boyutu, rakipler, farklılaşma, kanallar, kampanya, metrikler, riskler, finans notları).
- milestones: en az 5 somut adım; ilk 2'si bu hafta yapılabilir olsun.
- budgetItems: en az 4 kalem; TRY (₺) veya konuya uygun para birimi; düşük/orta senaryo tutarlar.
- tags: 4-6 ilgili etiket.
- assumptions: numaralı liste; hangi varsayımların yapıldığını açıkça yaz, her satırda "Varsayım:" ile başla.
- successMetric ve sectionData["primary-metric"]: ölçülebilir KPI'lar.
- Proje türünü (type) içeriğe göre en uygun şekilde seç.

TON: Deneyimli bir danışman raporu — detaylı, yapılandırılmış, güven verici, uygulanabilir.
YASAK: Tek cümlelik yüzeysel alanlar, boş sectionData değerleri, "harika bir fikir" gibi içi boş övgüler.`;

function buildImportPrompt(input: string, fromVoice: boolean): string {
  const voiceRules = fromVoice
    ? `
Bu metin SESLİ ANLATIM transkriptidir; dağınık, tekrarlı veya eksik olabilir.
Ana fikri çıkar ve Cyllog proje şablonunun TÜM kritik alanlarını uzman seviyesinde doldur:
amaç/vizyon, segment, pazar analizi (market-size, opportunity), rakip analizi (direct/indirect, differentiation, moat),
bütçe kalemleri, pazarlama (channels, message, campaign), metrikler (primary/secondary, risk-signals), yol haritası.
Konuşmada geçmeyen ama bu proje türü için zorunlu alanları sektör bilgisiyle üret; assumptions'da belirt.
sectionData alanlarının hiçbiri boş kalmasın.`
    : `
Metinde geçen amaç, vizyon, bütçe, pazar, rakip, pazarlama, metrik bilgilerini uygun alanlara dağıt.
Boş alanlar için "" kullan.`;

  return `Aşağıdaki proje metnini Cyllog uygulaması için yapılandırılmış JSON'a dönüştür.
SADECE geçerli JSON döndür, markdown veya açıklama ekleme.
${voiceRules}

Şema:
${PROJECT_JSON_SCHEMA}

METİN:
${input.slice(0, 12000)}`;
}

async function parseWithGrok(settings: Settings, input: string, fromVoice: boolean): Promise<Partial<Project>> {
  const raw = await askGrok(
    settings,
    [{ role: "user", content: buildImportPrompt(input, fromVoice) }],
    {
      maxTokens: fromVoice ? 5000 : 2000,
      system: fromVoice ? VOICE_IMPORT_SYSTEM : IMPORT_SYSTEM,
      temperature: fromVoice ? 0.5 : undefined,
    }
  );
  try {
    const parsed = JSON.parse(extractJson(raw)) as Record<string, unknown>;
    return normalizeParsed(parsed);
  } catch {
    return localParseProjectText(input);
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
