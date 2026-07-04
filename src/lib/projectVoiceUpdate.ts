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

export function mergeAiPatchIntoProject(existing: Project, patch: Partial<Project>): Partial<Project> {
  const out: Partial<Project> = {};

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
      const merged = mergeTextField(sectionData[key] ?? "", value, "replace");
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

const UPDATE_SYSTEM = `You are a senior project editor for Cyllog.
The user already has a filled project file and sent a new VOICE NOTE (transcript may be in any language).

Task: Map the voice note into the correct project fields.
RULES:
- NEVER delete or empty valuable existing content.
- Fields not mentioned in the voice note: keep as-is (repeat existing text).
- If a field evolves: write clear, merged, up-to-date text (synthesize old + new when needed).
- You may add milestones, tags, budget items, exec-* fields, or sectionData keys.
- Do not rename schema fields.
- Do NOT use importMeta / verdict.
- updateMeta.summary: one sentence in the OUTPUT LANGUAGE (see system language rules) describing what changed.
- Return ONLY valid JSON.`;

function buildUpdatePrompt(project: Project, voiceText: string): string {
  return `MEVCUT PROJE (koru + güncelle):
${JSON.stringify(projectSnapshotForAi(project), null, 2)}

YENİ SESLİ NOT:
${voiceText.slice(0, 8000)}

Güncellenmiş projenin tamamını JSON olarak döndür. Şemaya uy; updateMeta.summary ekle.`;
}

function parseAiProjectPatch(raw: Record<string, unknown>): { patch: Partial<Project>; summary: string } {
  const meta = raw.updateMeta;
  const summary =
    meta && typeof meta === "object" ? asString((meta as Record<string, unknown>).summary) : "";

  const { updateMeta: _, importMeta: __, ...rest } = raw;
  const patch = rest as Partial<Project>;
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

export async function applyVoiceUpdateToProject(
  settings: Settings,
  project: Project,
  transcript: string,
  audioBlob?: Blob | null
): Promise<{ patch: Partial<Project>; transcript: string; summary: string }> {
  const input = await resolveTranscript(transcript, audioBlob);

  if (!hasGrok(settings)) {
    const patch = mergeAiPatchIntoProject(project, {
      notes: `${project.notes}\n\n[Sesli not ${new Date().toLocaleDateString("tr-TR")}]\n${input}`.trim(),
    });
    return { patch, transcript: input, summary: "Notlar alanına sesli girdi eklendi." };
  }

  const raw = await askGrok(
    settings,
    [{ role: "user", content: buildUpdatePrompt(project, input) }],
    { maxTokens: 5500, system: UPDATE_SYSTEM, temperature: 0.35 }
  );

  try {
    const parsed = JSON.parse(extractJsonObject(raw)) as Record<string, unknown>;
    const { patch: aiPatch, summary } = parseAiProjectPatch(parsed);
    const patch = mergeAiPatchIntoProject(project, aiPatch);
    if (!Object.keys(patch).length) {
      const notes = mergeTextField(
        project.notes,
        `[Sesli not ${new Date().toLocaleDateString("tr-TR")}]\n${input}`,
        "append"
      );
      if (notes) patch.notes = notes;
    }
    return { patch, transcript: input, summary };
  } catch {
    const patch = mergeAiPatchIntoProject(project, {
      notes: `${project.notes}\n\n[Sesli not]\n${input}`.trim(),
    });
    return { patch, transcript: input, summary: "Sesli not notlara eklendi." };
  }
}
