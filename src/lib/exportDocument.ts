import type { JournalEntry, Project } from "./types";
import { TYPE_META, STATUS_META } from "./content";
import { formatLong, weekdayLong, MONTHS_TR } from "./date";

export interface ExportSection {
  heading?: string;
  lines: string[];
}

export function monthYearLabel(year: number, month: number): string {
  return `${MONTHS_TR[month - 1]} ${year}`;
}

export function filterJournalByMonth(entries: JournalEntry[], year: number, month: number): JournalEntry[] {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  return entries.filter((e) => e.date.startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date));
}

function val(v: string | number | null | undefined, suffix = ""): string {
  if (v == null || v === "") return "—";
  return `${v}${suffix}`;
}

function boolLabel(v: boolean | null | undefined): string {
  if (v == null) return "—";
  return v ? "Evet" : "Hayır";
}

export function buildJournalEntrySections(entries: JournalEntry[]): ExportSection[] {
  if (!entries.length) {
    return [{ lines: ["Bu ay için kayıt bulunamadı."] }];
  }

  return entries.map((e) => {
    const routineLines = e.routines
      .filter((r) => r.label.trim())
      .map((r) => `  • ${r.label}: ${r.value == null ? "—" : `${r.value}/10`}`);

    const lines = [
      `Uyku: ${val(e.sleepHours, " saat")} · Kalite: ${val(e.sleepQuality, "/10")}`,
      `Yatış: ${val(e.bedtime)} · Kalkış: ${val(e.wakeTime)}`,
      e.sleepNote ? `Uyku notu: ${e.sleepNote}` : "",
      `Ruh hali: ${val(e.mood, "/5")} · Enerji: ${val(e.energy, "/5")} · Odak: ${val(e.focus, "/5")}`,
      `Spor: ${val(e.sports, "/10")} · Beslenme: ${val(e.nutrition, "/10")} · Diksiyon: ${val(e.diction, "/10")}`,
      routineLines.length ? "Rutinler:" : "",
      ...routineLines,
      `Somut çıktı: ${boolLabel(e.tangibleOutput)}`,
      e.wins ? `Çıktı / kazanım: ${e.wins}` : "",
      e.comment ? `Değerlendirme: ${e.comment}` : "",
      e.nextDay ? `Yarın planı: ${e.nextDay}` : "",
      e.gratitude ? `Minnet: ${e.gratitude}` : "",
    ].filter(Boolean);

    return {
      heading: `${formatLong(e.date)} · ${weekdayLong(e.date)}`,
      lines,
    };
  });
}

export function buildJournalMonthDocument(entries: JournalEntry[], year: number, month: number): {
  title: string;
  sections: ExportSection[];
} {
  const monthEntries = filterJournalByMonth(entries, year, month);
  const label = monthYearLabel(year, month);
  return {
    title: `Cyllog Günlük — ${label}`,
    sections: [
      {
        lines: [
          `Dönem: ${label}`,
          `Kayıt sayısı: ${monthEntries.length}`,
          `Oluşturulma: ${new Date().toLocaleString("tr-TR")}`,
        ],
      },
      ...buildJournalEntrySections(monthEntries),
    ],
  };
}

export function buildProjectDocument(project: Project): { title: string; sections: ExportSection[] } {
  const sections: ExportSection[] = [
    {
      heading: "Özet",
      lines: [
        `Tür: ${TYPE_META[project.type] ?? project.type}`,
        `Durum: ${STATUS_META[project.status]?.label ?? project.status}`,
        `İlerleme: %${project.progress}`,
        project.tagline ? `Kısa bilgi: ${project.tagline}` : "",
        project.pitch ? `Pitch: ${project.pitch}` : "",
        project.deadline ? `Hedef tarih: ${formatLong(project.deadline)}` : "",
        `Bütçe: ${project.budget ?? "—"} ${project.currency} · Harcanan: ${project.spent ?? "—"}`,
      ].filter(Boolean) as string[],
    },
    {
      heading: "Amaç & vizyon",
      lines: [
        project.description ? `Açıklama: ${project.description}` : "",
        project.successMetric ? `Başarı ölçüsü: ${project.successMetric}` : "",
        project.positioning ? `Konumlandırma: ${project.positioning}` : "",
      ].filter(Boolean) as string[],
    },
    {
      heading: "Segment & ürün",
      lines: [
        project.problem ? `Problem: ${project.problem}` : "",
        project.solution ? `Çözüm: ${project.solution}` : "",
        project.audience ? `Hedef kitle: ${project.audience}` : "",
        project.revenueModel ? `Değer / gelir modeli: ${project.revenueModel}` : "",
        project.assumptions ? `Varsayımlar: ${project.assumptions}` : "",
      ].filter(Boolean) as string[],
    },
  ];

  if (project.milestones.length) {
    sections.push({
      heading: "Kilometre taşları",
      lines: project.milestones.map((m) => `${m.done ? "[✓]" : "[ ]"} ${m.title}`),
    });
  }

  if (project.budgetItems?.length) {
    sections.push({
      heading: "Bütçe kalemleri",
      lines: project.budgetItems.map((b) => `• ${b.label}: ${b.amount.toLocaleString("tr-TR")} ${b.currency}`),
    });
  }

  if (project.tags.length) {
    sections.push({ heading: "Etiketler", lines: [project.tags.join(", ")] });
  }

  if (project.links.length) {
    sections.push({
      heading: "Bağlantılar",
      lines: project.links.map((l) => `• ${l.label}: ${l.url}`),
    });
  }

  if (project.attachments.length) {
    sections.push({
      heading: "Ekler",
      lines: project.attachments.map((a) => `• [${a.kind}] ${a.title}${a.url ? ` — ${a.url}` : ""}`),
    });
  }

  const sectionData = project.sectionData ?? {};
  const extraKeys = Object.keys(sectionData).filter(
    (k) => !k.startsWith("section-name-") && !["hiddenSections", "customSections", "sectionCustomFields", "hiddenFields"].includes(k) && sectionData[k]?.trim()
  );
  if (extraKeys.length) {
    sections.push({
      heading: "Ek alanlar",
      lines: extraKeys.map((k) => `• ${k}: ${sectionData[k]}`),
    });
  }

  if (project.notes) {
    sections.push({ heading: "Notlar", lines: [project.notes] });
  }

  return {
    title: `Cyllog Proje — ${project.title || "İsimsiz proje"}`,
    sections,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sectionsToHtml(title: string, sections: ExportSection[]): string {
  const parts = [`<h1 style="font-family:Segoe UI,sans-serif;font-size:22px;">${escapeHtml(title)}</h1>`];
  for (const section of sections) {
    if (section.heading) {
      parts.push(`<h2 style="font-family:Segoe UI,sans-serif;font-size:16px;margin-top:20px;">${escapeHtml(section.heading)}</h2>`);
    }
    parts.push("<div style=\"font-family:Segoe UI,sans-serif;font-size:12px;line-height:1.55;\">");
    for (const line of section.lines) {
      parts.push(`<p style="margin:4px 0;">${escapeHtml(line).replace(/\n/g, "<br/>")}</p>`);
    }
    parts.push("</div>");
  }
  return parts.join("\n");
}

export async function downloadPdfDocument(title: string, sections: ExportSection[], filename: string): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 16;
  const pageWidth = doc.internal.pageSize.getWidth();
  const maxWidth = pageWidth - margin * 2;
  let y = margin;

  const ensureSpace = (height: number) => {
    if (y + height > 285) {
      doc.addPage();
      y = margin;
    }
  };

  const writeBlock = (text: string, opts?: { bold?: boolean; size?: number }) => {
    const size = opts?.size ?? 11;
    doc.setFontSize(size);
    doc.setFont("helvetica", opts?.bold ? "bold" : "normal");
    const wrapped = doc.splitTextToSize(text, maxWidth) as string[];
    for (const line of wrapped) {
      ensureSpace(size * 0.5);
      doc.text(line, margin, y);
      y += size * 0.45;
    }
  };

  writeBlock(title, { bold: true, size: 17 });
  y += 4;

  for (const section of sections) {
    if (section.heading) {
      y += 3;
      writeBlock(section.heading, { bold: true, size: 13 });
    }
    for (const line of section.lines) {
      if (line) writeBlock(line);
    }
  }

  doc.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export function downloadWordDocument(title: string, sections: ExportSection[], filename: string): void {
  const html = sectionsToHtml(title, sections);
  const doc = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body>${html}</body></html>`;
  const blob = new Blob(["\ufeff", doc], { type: "application/msword;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".doc") ? filename : `${filename}.doc`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function exportJournalMonth(
  entries: JournalEntry[],
  year: number,
  month: number,
  format: "pdf" | "word"
): Promise<void> {
  const doc = buildJournalMonthDocument(entries, year, month);
  const slug = `${year}-${String(month).padStart(2, "0")}`;
  const base = `cyllog-gunluk-${slug}`;
  if (format === "pdf") {
    await downloadPdfDocument(doc.title, doc.sections, `${base}.pdf`);
  } else {
    downloadWordDocument(doc.title, doc.sections, `${base}.doc`);
  }
}

export async function exportProject(project: Project, format: "pdf" | "word"): Promise<void> {
  const doc = buildProjectDocument(project);
  const slug = (project.title || "proje").replace(/[^\w\-ğüşıöçĞÜŞİÖÇ]+/gi, "-").slice(0, 40);
  const base = `cyllog-proje-${slug}`;
  if (format === "pdf") {
    await downloadPdfDocument(doc.title, doc.sections, `${base}.pdf`);
  } else {
    downloadWordDocument(doc.title, doc.sections, `${base}.doc`);
  }
}
