import type { Project, ProjectType } from "./types";
import { STATUS_META, TYPE_META } from "./content";
import { formatLong } from "./date";
import { projectGuide } from "./projectGuides";
import { executionFieldDefs } from "./projectExecutionPlan";
import type { ExportSection } from "./exportTypes";

type SectionDef = { id: string; label: string };

function insertExecutionSection(sections: SectionDef[]): SectionDef[] {
  const execution: SectionDef = { id: "execution", label: "Tasarım & uygulama planı" };
  const opsIdx = sections.findIndex((s) => s.id === "ops");
  if (opsIdx === -1) return [...sections, execution];
  return [...sections.slice(0, opsIdx), execution, ...sections.slice(opsIdx)];
}

function ensureMediaSection(sections: SectionDef[]): SectionDef[] {
  const media: SectionDef = { id: "media", label: "Belge & döküman" };
  const withLabel = sections.map((s) => (s.id === "media" ? media : s));
  if (withLabel.some((s) => s.id === "media")) return withLabel;
  const notesIdx = withLabel.findIndex((s) => s.id === "notes");
  if (notesIdx === -1) return [...withLabel, media];
  return [...withLabel.slice(0, notesIdx), media, ...withLabel.slice(notesIdx)];
}

function projectSectionDefs(type: ProjectType): SectionDef[] {
  return ensureMediaSection(insertExecutionSection(projectSectionDefsBase(type)));
}

function projectSectionDefsBase(type: ProjectType): SectionDef[] {
  if (["saas", "app"].includes(type)) {
    return [
      { id: "vision", label: "Proje amacı" },
      { id: "segment", label: "Segment & ürün" },
      { id: "market", label: "Pazar analizi" },
      { id: "competitors", label: "Rakip analizi" },
      { id: "finance", label: "Bütçe & finansman" },
      { id: "marketing", label: "Pazarlama & reklam" },
      { id: "ops", label: "Yol haritası" },
      { id: "metrics", label: "Metrikler" },
      { id: "notes", label: "Notlar" },
    ];
  }
  if (type === "web") {
    return [
      { id: "vision", label: "Amaç" },
      { id: "segment", label: "Ziyaretçi & akış" },
      { id: "market", label: "Pazar / benzer siteler" },
      { id: "marketing", label: "CTA & tanıtım" },
      { id: "finance", label: "Bütçe" },
      { id: "ops", label: "Sayfa planı" },
      { id: "metrics", label: "Dönüşüm metrikleri" },
      { id: "notes", label: "Notlar" },
    ];
  }
  if (type === "writing") {
    return [
      { id: "vision", label: "Tez & amaç" },
      { id: "segment", label: "Okuyucu & yaklaşım" },
      { id: "market", label: "Alan / benzer eserler" },
      { id: "ops", label: "Bölüm planı & yazım" },
      { id: "marketing", label: "Yayın & tanıtım" },
      { id: "materials", label: "Kaynakça & araştırma" },
      { id: "metrics", label: "Yazım ritmi & hedefler" },
      { id: "notes", label: "Notlar" },
    ];
  }
  if (["creator", "content"].includes(type)) {
    return [
      { id: "vision", label: "İçerik amacı" },
      { id: "segment", label: "Kitle & format" },
      { id: "marketing", label: "Dağıtım kanalları" },
      { id: "finance", label: "Gelir / sponsor" },
      { id: "ops", label: "İçerik takvimi" },
      { id: "metrics", label: "Performans" },
      { id: "notes", label: "Notlar" },
    ];
  }
  if (["event", "workshop", "lesson", "education"].includes(type)) {
    return [
      { id: "vision", label: "Etkinlik amacı" },
      { id: "segment", label: "Katılımcı & akış" },
      { id: "ops", label: "Program planı" },
      { id: "finance", label: "Bütçe / kaynak" },
      { id: "marketing", label: "Duyuru & katılım" },
      { id: "materials", label: "Materyaller" },
      { id: "metrics", label: "Başarı ölçümü" },
      { id: "notes", label: "Notlar" },
    ];
  }
  if (type === "travel") {
    return [
      { id: "vision", label: "Seyahat amacı" },
      { id: "segment", label: "Rota & katılımcı" },
      { id: "ops", label: "Günlük plan" },
      { id: "finance", label: "Bütçe" },
      { id: "materials", label: "Rezervasyonlar" },
      { id: "metrics", label: "Kontrol listesi" },
      { id: "notes", label: "Notlar" },
    ];
  }
  return [
    { id: "vision", label: "Amaç & vizyon" },
    { id: "segment", label: "Bağlam" },
    { id: "finance", label: "Bütçe" },
    { id: "ops", label: "Yürütme" },
    { id: "notes", label: "Notlar" },
  ];
}

function asArray<T>(value: unknown, guard: (v: unknown) => v is T): T[] {
  return Array.isArray(value) ? value.filter(guard) : [];
}

function hiddenSections(project: Project): string[] {
  return asArray(project.sectionData?.hiddenSections as unknown, (v): v is string => typeof v === "string");
}

function hiddenFields(project: Project): string[] {
  return asArray(project.sectionData?.hiddenFields as unknown, (v): v is string => typeof v === "string");
}

function customSections(project: Project): SectionDef[] {
  return asArray(project.sectionData?.customSections as unknown, (v): v is SectionDef => {
    return !!v && typeof v === "object" && typeof (v as SectionDef).id === "string" && typeof (v as SectionDef).label === "string";
  });
}

function sectionCustomFields(project: Project): { id: string; sectionId: string; label: string }[] {
  return asArray(project.sectionData?.sectionCustomFields as unknown, (v): v is { id: string; sectionId: string; label: string } => {
    return !!v && typeof v === "object" && typeof (v as { id: string }).id === "string" && typeof (v as { sectionId: string }).sectionId === "string" && typeof (v as { label: string }).label === "string";
  });
}

function sectionLabel(project: Project, section: SectionDef): string {
  return project.sectionData?.[`section-name-${section.id}`]?.trim() || section.label;
}

function extra(project: Project, key: string): string {
  return project.sectionData?.[key]?.trim() ?? "";
}

function isFieldHidden(project: Project, fieldId: string): boolean {
  return hiddenFields(project).includes(fieldId);
}

function textLines(value: string): string[] {
  return value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function subsection(label: string, value: string) {
  const lines = textLines(value);
  if (!lines.length) return null;
  return { heading: label, lines };
}

function fieldSubsections(
  project: Project,
  fields: { id: string; label: string; value: string }[]
) {
  return fields
    .filter((f) => !isFieldHidden(project, f.id))
    .map((f) => subsection(f.label, f.value))
    .filter((s): s is { heading: string; lines: string[] } => !!s);
}

function customFieldSubsections(project: Project, sectionId: string) {
  return sectionCustomFields(project)
    .filter((f) => f.sectionId === sectionId)
    .map((f) => subsection(f.label, extra(project, f.id)))
    .filter((s): s is { heading: string; lines: string[] } => !!s);
}

function exportSection(heading: string, subsections: { heading: string; lines: string[] }[]): ExportSection | null {
  if (!subsections.length) return null;
  return { heading, subsections };
}

function buildOverviewSection(project: Project): ExportSection {
  const lines = [
    project.tagline ? `Kısa bilgi: ${project.tagline}` : "",
    project.pitch ? `Pitch: ${project.pitch}` : "",
    `Tür: ${TYPE_META[project.type] ?? project.type}`,
    `Durum: ${STATUS_META[project.status]?.label ?? project.status}`,
    `İlerleme: %${project.progress}`,
    project.deadline ? `Hedef tarih: ${formatLong(project.deadline)}` : "",
    `Bütçe: ${project.budget ?? "—"} ${project.currency} · Harcanan: ${project.spent ?? "—"}`,
  ].filter(Boolean);

  return { heading: "Özet", lines };
}

function buildVisionSection(project: Project): ExportSection | null {
  const label = projectSectionDefs(project.type).find((s) => s.id === "vision")?.label ?? "Amaç & vizyon";
  const subs = [
    ...fieldSubsections(project, [
      { id: "description", label: "Uzun açıklama", value: project.description },
      { id: "successMetric", label: "Başarı ölçüsü", value: project.successMetric },
      { id: "positioning", label: "Konumlandırma & alternatifler", value: project.positioning },
    ]),
    ...customFieldSubsections(project, "vision"),
  ];
  return exportSection(sectionLabel(project, { id: "vision", label }), subs);
}

function buildSegmentSection(project: Project): ExportSection | null {
  const guide = projectGuide(project.type);
  const label =
    projectSectionDefs(project.type).find((s) => s.id === "segment")?.label ?? guide.segmentTitle;
  const subs = [
    ...fieldSubsections(project, [
      { id: "problem", label: guide.problemLabel, value: project.problem },
      { id: "solution", label: guide.solutionLabel, value: project.solution },
      { id: "audience", label: guide.audienceLabel, value: project.audience },
      { id: "revenueModel", label: guide.valueLabel, value: project.revenueModel },
      { id: "assumptions", label: "Kritik varsayımlar", value: project.assumptions },
    ]),
    ...customFieldSubsections(project, "segment"),
  ];
  return exportSection(sectionLabel(project, { id: "segment", label }), subs);
}

function buildFinanceSection(project: Project): ExportSection | null {
  const subs = [...customFieldSubsections(project, "finance")];

  if (project.deadline) {
    const block = subsection("Hedef tarih", formatLong(project.deadline));
    if (block) subs.unshift(block);
  }

  const items = project.budgetItems ?? [];
  if (items.length) {
    const lines = items.flatMap((item) => {
      const detail = extra(project, `budget-detail-${item.id}`);
      const main = `• ${item.label}: ${item.amount.toLocaleString("tr-TR")} ${item.currency}`;
      return detail ? [main, `  ${detail}`] : [main];
    });
    subs.push({ heading: "Bütçe kalemleri", lines });
  }

  const financeNotes = subsection("Gelir Modeli & Finansal Notlar", extra(project, "finance-notes"));
  if (financeNotes) subs.push(financeNotes);

  const label = projectSectionDefs(project.type).find((s) => s.id === "finance")?.label ?? "Bütçe & finansman";
  return exportSection(sectionLabel(project, { id: "finance", label }), subs);
}

function buildKeyedSection(
  project: Project,
  sectionId: string,
  defaultLabel: string,
  fields: { id: string; label: string }[]
): ExportSection | null {
  const subs = [
    ...fieldSubsections(
      project,
      fields.map((f) => ({ ...f, value: extra(project, f.id) }))
    ),
    ...customFieldSubsections(project, sectionId),
  ];
  return exportSection(sectionLabel(project, { id: sectionId, label: defaultLabel }), subs);
}

function buildExecutionSection(project: Project): ExportSection | null {
  const defs = executionFieldDefs(project.type);
  const subs = [
    ...defs
      .map((d) => subsection(d.label, extra(project, d.key)))
      .filter((s): s is { heading: string; lines: string[] } => !!s),
    ...customFieldSubsections(project, "execution"),
  ];
  const label =
    projectSectionDefs(project.type).find((s) => s.id === "execution")?.label ??
    "Tasarım & uygulama planı";
  return exportSection(sectionLabel(project, { id: "execution", label }), subs);
}

function buildOpsSection(project: Project): ExportSection | null {
  const subs = [...customFieldSubsections(project, "ops")];

  const status = subsection("Durum", STATUS_META[project.status]?.label ?? project.status);
  if (status) subs.unshift(status);

  const progress = subsection("İlerleme", `%${project.progress}`);
  if (progress) subs.unshift(progress);

  if (project.milestones.length) {
    subs.push({
      heading: "Kilometre taşları",
      lines: project.milestones.map((m) => `${m.done ? "[✓]" : "[ ]"} ${m.title}`),
    });
  }

  const processTasks = asArray(
    project.sectionData?.processTasks as unknown,
    (v): v is { id: string; title: string; done: boolean } =>
      !!v && typeof v === "object" && typeof (v as { title?: unknown }).title === "string"
  );
  if (processTasks.length) {
    subs.push({
      heading: "Süreç panosu",
      lines: processTasks.map((t) => `${t.done ? "[✓]" : "[ ]"} ${t.title}`),
    });
  }

  if (project.tags.length) {
    subs.push({ heading: "Etiketler", lines: [project.tags.join(", ")] });
  }

  const label = projectSectionDefs(project.type).find((s) => s.id === "ops")?.label ?? "Yol haritası";
  return exportSection(sectionLabel(project, { id: "ops", label }), subs);
}

function buildMediaSection(project: Project): ExportSection | null {
  const subs = [...customFieldSubsections(project, "media")];

  if (project.links.length) {
    subs.push({
      heading: "Bağlantılar",
      lines: project.links.map((l) => `• ${l.label}: ${l.url}`),
    });
  }

  if (project.attachments.length) {
    subs.push({
      heading: "Ekler",
      lines: project.attachments.map((a) => {
        const body = a.content?.trim() || a.url?.trim();
        return body ? `• [${a.kind}] ${a.title}: ${body}` : `• [${a.kind}] ${a.title}`;
      }),
    });
  }

  const label =
    projectSectionDefs(project.type).find((s) => s.id === "media")?.label ?? "Belge & döküman";
  return exportSection(sectionLabel(project, { id: "media", label }), subs);
}

function buildNotesSection(project: Project): ExportSection | null {
  const subs = [
    ...fieldSubsections(project, [{ id: "notes", label: "Notlar", value: project.notes }]),
    ...customFieldSubsections(project, "notes"),
  ];
  const label = projectSectionDefs(project.type).find((s) => s.id === "notes")?.label ?? "Notlar";
  return exportSection(sectionLabel(project, { id: "notes", label }), subs);
}

function buildCustomSection(project: Project, section: SectionDef): ExportSection | null {
  const subs = [
    ...fieldSubsections(project, [{ id: section.id, label: section.label, value: extra(project, section.id) }]),
    ...customFieldSubsections(project, section.id),
  ];
  return exportSection(section.label, subs);
}

function buildAiSection(project: Project): ExportSection | null {
  const subs = customFieldSubsections(project, "ai");
  if (!subs.length) return null;
  return exportSection(sectionLabel(project, { id: "ai", label: "Cyllog Analizi" }), subs);
}

function buildSectionExport(project: Project, section: SectionDef): ExportSection | null {
  if (section.id.startsWith("custom_")) return buildCustomSection(project, section);

  switch (section.id) {
    case "vision":
      return buildVisionSection(project);
    case "segment":
      return buildSegmentSection(project);
    case "market":
      return buildKeyedSection(project, "market", section.label, [
        { id: "market-size", label: "Pazar / bağlam büyüklüğü" },
        { id: "alternatives", label: "Mevcut alternatifler" },
        { id: "opportunity", label: "Fırsat penceresi" },
      ]);
    case "competitors":
      return buildKeyedSection(project, "competitors", section.label, [
        { id: "benchmark-companies", label: "Pazar oyuncuları (benchmark)" },
        { id: "direct-competitors", label: "Doğrudan rakipler" },
        { id: "indirect-competitors", label: "Dolaylı rakipler" },
        { id: "differentiation", label: "Farklılaşma" },
        { id: "moat", label: "Savunulabilirlik" },
      ]);
    case "finance":
      return buildFinanceSection(project);
    case "marketing":
      return buildKeyedSection(project, "marketing", section.label, [
        { id: "marketing-strategy", label: "Pazarlama stratejisi (bütünleşik)" },
        { id: "channels", label: "Kanal stratejisi" },
        { id: "message", label: "Mesaj / yaratıcı açı" },
        { id: "campaign", label: "Deneme kampanyası" },
      ]);
    case "execution":
      return buildExecutionSection(project);
    case "ops":
      return buildOpsSection(project);
    case "metrics":
      return buildKeyedSection(project, "metrics", section.label, [
        { id: "primary-metric", label: "Birincil metrik" },
        { id: "secondary-metrics", label: "İkincil sinyaller" },
        { id: "risk-signals", label: "Risk göstergeleri" },
      ]);
    case "materials":
      return buildKeyedSection(project, "materials", section.label, [
        { id: "market-references", label: "Kaynaklar ve benzer örnekler" },
        { id: "materials", label: "Gerekli kaynaklar" },
        { id: "checklist", label: "Kontrol listesi" },
      ]);
    case "media":
      return buildMediaSection(project);
    case "notes":
      return buildNotesSection(project);
    case "ai":
      return buildAiSection(project);
    default:
      return null;
  }
}

function allExportSections(project: Project): SectionDef[] {
  const hidden = hiddenSections(project);
  const base = projectSectionDefs(project.type).filter((s) => !hidden.includes(s.id));
  const labeledBase = base.map((s) => ({ id: s.id, label: sectionLabel(project, s) }));
  const custom = customSections(project);
  const withoutAi = labeledBase.filter((s) => s.id !== "ai");
  const aiSection = labeledBase.find((s) => s.id === "ai") ?? { id: "ai", label: sectionLabel(project, { id: "ai", label: "Cyllog Analizi" }) };
  if (hidden.includes("ai")) return [...withoutAi, ...custom];
  return [...withoutAi, aiSection, ...custom];
}

export function buildProjectDocument(project: Project): { title: string; sections: ExportSection[] } {
  const sections: ExportSection[] = [buildOverviewSection(project)];

  for (const section of allExportSections(project)) {
    const block = buildSectionExport(project, section);
    if (block) sections.push(block);
  }

  return {
    title: `Cyllog Proje — ${project.title || "İsimsiz proje"}`,
    sections,
  };
}
