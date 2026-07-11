import type { Project, Settings } from "./types";
import { hasGrok, askGrok } from "./ai";

function asString(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function extractJsonObject(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1].trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start >= 0 && end > start) return raw.slice(start, end + 1);
  return raw.trim();
}

/** Known sectionData keys → which project section they belong to. */
export const SECTION_DATA_KEYS: Record<string, { sectionId: string; label: string }> = {
  "finance-notes": { sectionId: "finance", label: "Finansal notlar" },
  "market-size": { sectionId: "market", label: "Pazar büyüklüğü" },
  alternatives: { sectionId: "market", label: "Mevcut alternatifler" },
  opportunity: { sectionId: "market", label: "Fırsat penceresi" },
  "benchmark-companies": { sectionId: "competitors", label: "Pazar oyuncuları" },
  "direct-competitors": { sectionId: "competitors", label: "Doğrudan rakipler" },
  "indirect-competitors": { sectionId: "competitors", label: "Dolaylı rakipler" },
  differentiation: { sectionId: "competitors", label: "Farklılaşma" },
  moat: { sectionId: "competitors", label: "Savunulabilirlik" },
  "marketing-strategy": { sectionId: "marketing", label: "Pazarlama stratejisi" },
  channels: { sectionId: "marketing", label: "Kanal stratejisi" },
  message: { sectionId: "marketing", label: "Mesaj / yaratıcı açı" },
  campaign: { sectionId: "marketing", label: "Deneme kampanyası" },
  "primary-metric": { sectionId: "metrics", label: "Birincil metrik" },
  "secondary-metrics": { sectionId: "metrics", label: "İkincil sinyaller" },
  "risk-signals": { sectionId: "metrics", label: "Risk göstergeleri" },
  "market-references": { sectionId: "materials", label: "Kaynaklar" },
  materials: { sectionId: "materials", label: "Gerekli kaynaklar" },
  checklist: { sectionId: "materials", label: "Kontrol listesi" },
  "exec-summary": { sectionId: "execution", label: "Yürütme özeti" },
  "exec-discovery": { sectionId: "execution", label: "Keşif & araştırma" },
  "exec-design": { sectionId: "execution", label: "Tasarım (UX/UI)" },
  "exec-build": { sectionId: "execution", label: "Geliştirme / üretim" },
  "exec-qa-launch": { sectionId: "execution", label: "Test & lansman" },
  "exec-tools": { sectionId: "execution", label: "Araç envanteri" },
};

/** Top-level aliases the model sometimes invents → real sectionData key. */
const TOP_LEVEL_SECTION_ALIASES: Record<string, string> = {
  channels: "channels",
  channel: "channels",
  message: "message",
  campaign: "campaign",
  "marketing-strategy": "marketing-strategy",
  marketing: "marketing-strategy",
  pazarlama: "marketing-strategy",
  "market-size": "market-size",
  alternatives: "alternatives",
  opportunity: "opportunity",
  "direct-competitors": "direct-competitors",
  "indirect-competitors": "indirect-competitors",
  differentiation: "differentiation",
  moat: "moat",
  materials: "materials",
  checklist: "checklist",
};

const SECTION_PREFERRED_FIELDS: Record<string, string[]> = {
  marketing: ["marketing-strategy", "channels", "message", "campaign"],
  market: ["market-size", "alternatives", "opportunity"],
  competitors: [
    "benchmark-companies",
    "direct-competitors",
    "indirect-competitors",
    "differentiation",
    "moat",
  ],
  metrics: ["primary-metric", "secondary-metrics", "risk-signals"],
  materials: ["market-references", "materials", "checklist"],
  finance: ["finance-notes"],
  execution: [
    "exec-summary",
    "exec-discovery",
    "exec-design",
    "exec-build",
    "exec-qa-launch",
    "exec-tools",
  ],
  notes: [],
  vision: [],
  segment: [],
};

const TEXT_FIELDS = [
  "title",
  "tagline",
  "pitch",
  "description",
  "problem",
  "solution",
  "audience",
  "revenueModel",
  "successMetric",
  "assumptions",
  "positioning",
  "notes",
] as const;

const VISION_TEXT = ["description", "successMetric", "positioning", "pitch", "tagline"] as const;
const SEGMENT_TEXT = ["problem", "solution", "audience", "revenueModel", "assumptions"] as const;

export function projectSnapshotForAi(project: Project): Record<string, unknown> {
  return {
    title: project.title,
    tagline: project.tagline,
    pitch: project.pitch,
    description: project.description,
    type: project.type,
    status: project.status,
    progress: project.progress,
    problem: project.problem,
    solution: project.solution,
    audience: project.audience,
    revenueModel: project.revenueModel,
    successMetric: project.successMetric,
    assumptions: project.assumptions,
    positioning: project.positioning,
    notes: project.notes,
    deadline: project.deadline,
    tags: project.tags,
    milestones: project.milestones.map((m) => ({ title: m.title, done: m.done })),
    budgetItems: project.budgetItems.map((b) => ({
      label: b.label,
      amount: b.amount,
      currency: b.currency,
    })),
    sectionData: project.sectionData ?? {},
  };
}

function mergeTextField(
  existing: string,
  incoming: string,
  mode: "replace" | "append"
): string | undefined {
  const next = incoming.trim();
  if (!next) return undefined;
  const prev = existing.trim();
  if (!prev) return next;
  if (mode === "append") {
    if (prev.includes(next.slice(0, Math.min(48, next.length)))) return undefined;
    return `${prev}\n\n${next}`;
  }
  if (prev === next) return undefined;
  return next;
}

function preferredSectionDataKeys(activeSection?: string): string[] {
  if (!activeSection) return [];
  if (activeSection.startsWith("custom_")) return [activeSection];
  return SECTION_PREFERRED_FIELDS[activeSection] ?? [];
}

function sectionLabelForPrompt(activeSection?: string): string {
  if (!activeSection) return "";
  const map: Record<string, string> = {
    vision: "Vizyon",
    segment: "Bağlam / segment",
    market: "Pazar analizi",
    competitors: "Rakipler",
    finance: "Finans",
    marketing: "Pazarlama & reklam",
    metrics: "Metrikler",
    materials: "Materyaller",
    execution: "Tasarım & uygulama planı",
    ops: "Yürütme / yol haritası",
    notes: "Notlar",
    media: "Belge & döküman",
  };
  if (activeSection.startsWith("custom_")) return "Özel bölüm";
  return map[activeSection] ?? activeSection;
}

/** Lift mistaken top-level keys into sectionData before merge. */
function normalizeAiPatch(raw: Record<string, unknown>): Partial<Project> {
  const sectionData: Record<string, string> = {};
  if (raw.sectionData && typeof raw.sectionData === "object" && !Array.isArray(raw.sectionData)) {
    for (const [k, v] of Object.entries(raw.sectionData as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) sectionData[k] = v.trim();
    }
  }

  for (const [alias, realKey] of Object.entries(TOP_LEVEL_SECTION_ALIASES)) {
    const v = raw[alias];
    if (typeof v === "string" && v.trim() && !sectionData[realKey]) {
      sectionData[realKey] = v.trim();
    }
  }

  const patch: Partial<Project> = {};
  for (const key of TEXT_FIELDS) {
    const v = raw[key];
    if (typeof v === "string" && v.trim()) (patch as Record<string, unknown>)[key] = v.trim();
  }

  if (Object.keys(sectionData).length) patch.sectionData = sectionData;

  if (Array.isArray(raw.milestones)) patch.milestones = raw.milestones as Project["milestones"];
  if (Array.isArray(raw.budgetItems)) patch.budgetItems = raw.budgetItems as Project["budgetItems"];
  if (Array.isArray(raw.tags)) patch.tags = raw.tags as string[];
  if (typeof raw.progress === "number") patch.progress = raw.progress;
  if (typeof raw.status === "string") patch.status = raw.status as Project["status"];
  if (typeof raw.deadline === "string") patch.deadline = raw.deadline;

  return patch;
}

export function mergeAiPatchIntoProject(
  existing: Project,
  patch: Partial<Project>,
  opts?: { appendSectionData?: boolean }
): Partial<Project> {
  const out: Partial<Project> = {};
  const appendSection = opts?.appendSectionData !== false;

  for (const key of TEXT_FIELDS) {
    const incoming = patch[key];
    if (typeof incoming !== "string") continue;
    const mode = key === "notes" ? "append" : "replace";
    const merged = mergeTextField(String(existing[key] ?? ""), incoming, mode);
    if (merged !== undefined) (out as Record<string, unknown>)[key] = merged;
  }

  if (patch.sectionData && typeof patch.sectionData === "object") {
    const sectionData = { ...(existing.sectionData ?? {}) };
    let changed = false;
    for (const [key, value] of Object.entries(patch.sectionData)) {
      if (typeof value !== "string" || !value.trim()) continue;
      const mode = appendSection ? "append" : "replace";
      const merged = mergeTextField(sectionData[key] ?? "", value, mode);
      if (merged !== undefined) {
        sectionData[key] = merged;
        changed = true;
      }
    }
    if (changed) out.sectionData = sectionData;
  }

  if (patch.milestones?.length) {
    const known = new Set(existing.milestones.map((m) => m.title.toLowerCase()));
    const added = patch.milestones
      .filter((m) => m.title.trim() && !known.has(m.title.toLowerCase()))
      .map((m) => ({ id: crypto.randomUUID(), title: m.title.trim(), done: Boolean(m.done) }));
    if (added.length) out.milestones = [...existing.milestones, ...added];
  }

  if (patch.budgetItems?.length) {
    const known = new Set(existing.budgetItems.map((b) => b.label.toLowerCase()));
    const added = patch.budgetItems
      .filter((b) => b.label.trim() && !known.has(b.label.toLowerCase()))
      .map((b) => ({
        id: crypto.randomUUID(),
        label: b.label.trim(),
        amount: b.amount,
        currency: b.currency || "₺",
      }));
    if (added.length) out.budgetItems = [...existing.budgetItems, ...added];
  }

  if (patch.tags?.length) {
    const tags = [...new Set([...existing.tags, ...patch.tags.map((t) => t.toLowerCase()).filter(Boolean)])];
    if (tags.length !== existing.tags.length) out.tags = tags;
  }

  if (typeof patch.progress === "number" && patch.progress !== existing.progress) {
    out.progress = Math.min(100, Math.max(0, patch.progress));
  }

  if (patch.status && patch.status !== existing.status) out.status = patch.status;
  if (patch.deadline && patch.deadline !== existing.deadline) out.deadline = patch.deadline;

  return out;
}

function fallbackPatchForSection(
  project: Project,
  input: string,
  activeSection?: string
): Partial<Project> {
  const stamp = `[Sesli not ${new Date().toLocaleDateString("tr-TR")}]\n${input}`;
  const preferred = preferredSectionDataKeys(activeSection);

  if (activeSection?.startsWith("custom_")) {
    return {
      sectionData: {
        ...(project.sectionData ?? {}),
        [activeSection]: mergeTextField(project.sectionData?.[activeSection] ?? "", stamp, "append") ?? stamp,
      },
    };
  }

  if (preferred.length) {
    const key = preferred[0]!;
    return {
      sectionData: {
        [key]: stamp,
      },
    };
  }

  if (activeSection === "vision") {
    return { description: stamp };
  }
  if (activeSection === "segment") {
    return { problem: stamp };
  }
  if (activeSection === "notes" || !activeSection) {
    return { notes: stamp };
  }

  return { notes: stamp };
}

const UPDATE_SYSTEM = `You are a senior project editor for Cyllog.
The user already has a filled project file and sent a new VOICE NOTE (any language).

Task: Produce a DELTA patch — only fields that should change from this voice note.
RULES:
- NEVER delete or empty valuable existing content.
- Prefer appending new spoken ideas into the right fields (do not wipe old text).
- Put marketing/channel/campaign/message content ONLY under sectionData keys:
  marketing-strategy, channels, message, campaign.
- Put market analysis under: market-size, alternatives, opportunity.
- Put competitors under: benchmark-companies, direct-competitors, indirect-competitors, differentiation, moat.
- Put metrics under: primary-metric, secondary-metrics, risk-signals.
- Put execution plan under: exec-summary, exec-discovery, exec-design, exec-build, exec-qa-launch, exec-tools.
- Do NOT invent top-level keys like "marketing" or "channels" — use sectionData.
- If ACTIVE_SECTION is set, strongly prefer updating that section's fields unless the user clearly talks about another topic.
- Do NOT use importMeta / verdict.
- updateMeta.summary: one sentence in the OUTPUT LANGUAGE describing what changed.
- Return ONLY valid JSON with changed fields + updateMeta.`;

function buildUpdatePrompt(project: Project, voiceText: string, activeSection?: string): string {
  const preferred = preferredSectionDataKeys(activeSection);
  const label = sectionLabelForPrompt(activeSection);
  const sectionHint = activeSection
    ? `\nACTIVE_SECTION: ${activeSection} (${label})` +
      (preferred.length
        ? `\nPREFERRED_SECTION_DATA_KEYS: ${preferred.join(", ")}`
        : activeSection === "vision"
          ? `\nPREFERRED_TOP_LEVEL: ${VISION_TEXT.join(", ")}`
          : activeSection === "segment"
            ? `\nPREFERRED_TOP_LEVEL: ${SEGMENT_TEXT.join(", ")}`
            : activeSection === "notes"
              ? `\nPREFERRED_TOP_LEVEL: notes`
              : "") +
      `\nUser is currently viewing this section — map the voice note here unless they clearly mean another section.`
    : "";

  const schemaHint = `
Known sectionData keys (use only these for section content):
${Object.keys(SECTION_DATA_KEYS).join(", ")}`;

  return `MEVCUT PROJE (bağlam — sadece değişen alanları döndür):
${JSON.stringify(projectSnapshotForAi(project), null, 2)}
${sectionHint}
${schemaHint}

YENİ SESLİ NOT:
${voiceText.slice(0, 8000)}

Örnek delta yanıt:
{"sectionData":{"channels":"Yeni kanal fikri…"},"updateMeta":{"summary":"Kanal stratejisine sesli not eklendi."}}

Sadece değişen alanları JSON olarak döndür; updateMeta.summary ekle.`;
}

function parseAiProjectPatch(raw: Record<string, unknown>): { patch: Partial<Project>; summary: string } {
  const meta = raw.updateMeta;
  const summary =
    meta && typeof meta === "object" ? asString((meta as Record<string, unknown>).summary) : "";

  const patch = normalizeAiPatch(raw);
  return { patch, summary: summary || "Proje sesli notla güncellendi." };
}

async function resolveTranscript(
  transcript: string,
  audioBlob?: Blob | null
): Promise<string> {
  let input = transcript.trim();
  if (!input && audioBlob) {
    const { transcribeAudio } = await import("./speech");
    input = await transcribeAudio(audioBlob);
  }
  if (!input) throw new Error("Konuşma metni boş. Lütfen tekrar kaydedin.");

  if (audioBlob && audioBlob.size > 0) {
    try {
      const { transcribeAudio } = await import("./speech");
      const whisperText = await transcribeAudio(audioBlob);
      if (whisperText.length > input.length * 0.6) input = whisperText;
      else if (!input.includes(whisperText) && whisperText.length > 20) {
        input = `${input}\n\n${whisperText}`.trim();
      }
    } catch {
      /* live transcript yeterli */
    }
  }
  return input;
}

export type VoiceUpdateOptions = {
  /** Section the user is currently viewing (e.g. "marketing"). */
  activeSection?: string;
};

export async function applyVoiceUpdateToProject(
  settings: Settings,
  project: Project,
  transcript: string,
  audioBlob?: Blob | null,
  opts?: VoiceUpdateOptions
): Promise<{ patch: Partial<Project>; transcript: string; summary: string }> {
  const input = await resolveTranscript(transcript, audioBlob);
  const activeSection = opts?.activeSection;

  if (!hasGrok(settings)) {
    const patch = mergeAiPatchIntoProject(project, fallbackPatchForSection(project, input, activeSection));
    const where = sectionLabelForPrompt(activeSection) || "Notlar";
    return { patch, transcript: input, summary: `${where} alanına sesli girdi eklendi.` };
  }

  const raw = await askGrok(
    settings,
    [{ role: "user", content: buildUpdatePrompt(project, input, activeSection) }],
    { maxTokens: 3500, system: UPDATE_SYSTEM, temperature: 0.3 }
  );

  try {
    const parsed = JSON.parse(extractJsonObject(raw)) as Record<string, unknown>;
    const { patch: aiPatch, summary } = parseAiProjectPatch(parsed);
    let patch = mergeAiPatchIntoProject(project, aiPatch, { appendSectionData: true });

    if (!Object.keys(patch).length) {
      patch = mergeAiPatchIntoProject(project, fallbackPatchForSection(project, input, activeSection), {
        appendSectionData: true,
      });
      return {
        patch,
        transcript: input,
        summary: summary || `${sectionLabelForPrompt(activeSection) || "Notlar"} alanına eklendi.`,
      };
    }
    return { patch, transcript: input, summary };
  } catch {
    const patch = mergeAiPatchIntoProject(project, fallbackPatchForSection(project, input, activeSection), {
      appendSectionData: true,
    });
    return {
      patch,
      transcript: input,
      summary: `${sectionLabelForPrompt(activeSection) || "Notlar"} alanına sesli not eklendi.`,
    };
  }
}
