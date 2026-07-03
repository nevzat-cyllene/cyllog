import type { Project } from "./types";

export interface VoiceUpdateChange {
  id: string;
  sectionId: string;
  label: string;
  kind: "updated" | "added";
  preview: string;
  /** Eklenen kısım (append) veya kısa özet */
  detail: string;
}

const TEXT_FIELD_META: Record<string, { sectionId: string; label: string }> = {
  title: { sectionId: "vision", label: "Proje adı" },
  tagline: { sectionId: "vision", label: "Kısa bilgi" },
  pitch: { sectionId: "vision", label: "Özet" },
  description: { sectionId: "vision", label: "Uzun açıklama" },
  successMetric: { sectionId: "vision", label: "Başarı ölçüsü" },
  positioning: { sectionId: "vision", label: "Konumlandırma" },
  problem: { sectionId: "segment", label: "Problem" },
  solution: { sectionId: "segment", label: "Çözüm" },
  audience: { sectionId: "segment", label: "Hedef kitle" },
  revenueModel: { sectionId: "segment", label: "Değer / gelir" },
  assumptions: { sectionId: "segment", label: "Kritik varsayımlar" },
  notes: { sectionId: "notes", label: "Notlar" },
};

const SECTION_DATA_META: Record<string, { sectionId: string; label: string }> = {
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
  "exec-roles": { sectionId: "execution", label: "Roller & sorumluluklar" },
  "exec-tools": { sectionId: "execution", label: "Araç envanteri" },
};

function clip(text: string, max = 320): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max).trim()}…`;
}

function addedSnippet(before: string, after: string): string {
  const prev = before.trim();
  const next = after.trim();
  if (!prev) return next;
  if (next.startsWith(prev)) return next.slice(prev.length).trim() || next;
  return next;
}

function resolveSectionDataMeta(
  key: string,
  project: Project
): { sectionId: string; label: string } {
  if (SECTION_DATA_META[key]) return SECTION_DATA_META[key];
  if (key.startsWith("custom_")) return { sectionId: key, label: "Özel alan" };
  const customFields = Array.isArray(project.sectionData?.sectionCustomFields)
    ? (project.sectionData!.sectionCustomFields as { id: string; sectionId: string; label: string }[])
    : [];
  const custom = customFields.find((f) => f.id === key);
  if (custom) return { sectionId: custom.sectionId, label: custom.label };
  return { sectionId: "notes", label: key };
}

export function computeVoiceUpdateChanges(before: Project, patch: Partial<Project>): VoiceUpdateChange[] {
  const changes: VoiceUpdateChange[] = [];

  for (const [key, meta] of Object.entries(TEXT_FIELD_META)) {
    const field = key as keyof Project;
    if (!(field in patch)) continue;
    const after = String(patch[field] ?? "");
    const prev = String(before[field] ?? "");
    if (after.trim() === prev.trim()) continue;
    const detail = addedSnippet(prev, after);
    changes.push({
      id: key,
      sectionId: meta.sectionId,
      label: meta.label,
      kind: prev.trim() ? "updated" : "added",
      preview: clip(after),
      detail: clip(detail, 480),
    });
  }

  if (patch.sectionData) {
    for (const [key, value] of Object.entries(patch.sectionData)) {
      if (typeof value !== "string") continue;
      const prev = before.sectionData?.[key] ?? "";
      if (value.trim() === String(prev).trim()) continue;
      const meta = resolveSectionDataMeta(key, before);
      const detail = addedSnippet(String(prev), value);
      changes.push({
        id: key,
        sectionId: meta.sectionId,
        label: meta.label,
        kind: String(prev).trim() ? "updated" : "added",
        preview: clip(value),
        detail: clip(detail, 480),
      });
    }
  }

  if (patch.milestones?.length) {
    const known = new Set(before.milestones.map((m) => m.title.toLowerCase()));
    const added = patch.milestones.filter((m) => m.title.trim() && !known.has(m.title.toLowerCase()));
    if (added.length) {
      changes.push({
        id: "milestones",
        sectionId: "ops",
        label: "Kilometretaşları",
        kind: "added",
        preview: added.map((m) => m.title).join(", "),
        detail: added.map((m) => `• ${m.title}`).join("\n"),
      });
    }
  }

  if (patch.budgetItems?.length) {
    const known = new Set(before.budgetItems.map((b) => b.label.toLowerCase()));
    const added = patch.budgetItems.filter((b) => b.label.trim() && !known.has(b.label.toLowerCase()));
    if (added.length) {
      changes.push({
        id: "budgetItems",
        sectionId: "finance",
        label: "Bütçe kalemleri",
        kind: "added",
        preview: added.map((b) => `${b.label} (${b.amount} ${b.currency})`).join(", "),
        detail: added.map((b) => `• ${b.label}: ${b.amount} ${b.currency}`).join("\n"),
      });
    }
  }

  if (patch.tags?.length && patch.tags.length > before.tags.length) {
    const added = patch.tags.filter((t) => !before.tags.includes(t));
    if (added.length) {
      changes.push({
        id: "tags",
        sectionId: "ops",
        label: "Etiketler",
        kind: "added",
        preview: added.join(", "),
        detail: added.map((t) => `• ${t}`).join("\n"),
      });
    }
  }

  if (typeof patch.progress === "number" && patch.progress !== before.progress) {
    changes.push({
      id: "progress",
      sectionId: "ops",
      label: "İlerleme",
      kind: "updated",
      preview: `%${patch.progress}`,
      detail: `%${before.progress} → %${patch.progress}`,
    });
  }

  if (patch.status && patch.status !== before.status) {
    changes.push({
      id: "status",
      sectionId: "ops",
      label: "Durum",
      kind: "updated",
      preview: patch.status,
      detail: `${before.status} → ${patch.status}`,
    });
  }

  if (patch.deadline && patch.deadline !== before.deadline) {
    changes.push({
      id: "deadline",
      sectionId: "finance",
      label: "Hedef tarih",
      kind: "updated",
      preview: patch.deadline,
      detail: `${before.deadline ?? "—"} → ${patch.deadline}`,
    });
  }

  return changes;
}

export function sectionsWithChanges(changes: VoiceUpdateChange[], seenIds: Set<string>): Set<string> {
  return new Set(changes.filter((c) => !seenIds.has(c.id)).map((c) => c.sectionId));
}
