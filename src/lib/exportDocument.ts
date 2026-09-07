import type { JournalEntry, Project } from "./types";
import { resolveRoutineUnit } from "./content";
import { formatRoutineValue } from "./routineUnits";
import { getEveningMetrics, getMorningMetrics } from "./journalCheckIns";
import type { AppLanguage } from "./types";
import { formatLong, weekdayLong, monthNames } from "./date";
import { buildProjectDocument } from "./projectExport";
import type { ExportSection } from "./exportTypes";

export type { ExportSection, ExportSubsection } from "./exportTypes";
export { buildProjectDocument };

export function monthYearLabel(year: number, month: number, lang: AppLanguage = "tr"): string {
  return `${monthNames(lang)[month - 1]} ${year}`;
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
      .filter((r) => r.label.trim() && r.value != null)
      .map((r) => `  • ${r.label}: ${formatRoutineValue(r.value!, resolveRoutineUnit(r.label, r.unit))}`);

    const morning = getMorningMetrics(e);
    const evening = getEveningMetrics(e);
    const hasSleepTiming = Boolean(e.bedtime || e.wakeTime);
    const lines = [
      `Uyku: ${val(e.sleepHours, " saat")} · Kalite: ${val(e.sleepQuality, "/10")}`,
      hasSleepTiming ? `Yatış: ${val(e.bedtime)} · Kalkış: ${val(e.wakeTime)}` : "",
      e.sleepNote ? `Uyku notu: ${e.sleepNote}` : "",
      `Sabah: ruh ${val(morning.mood, "/5")} · enerji ${val(morning.energy, "/5")}`,
      `Akşam: ruh ${val(evening.mood, "/5")} · enerji ${val(evening.energy, "/5")} · odak ${val(evening.focus ?? null, "/5")}`,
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function sectionsToHtml(title: string, sections: ExportSection[]): string {
  const parts = [
    `<h1 style="font-family:'Segoe UI',Arial,sans-serif;font-size:22px;font-weight:600;margin:0 0 12px;color:#111;">${escapeHtml(title)}</h1>`,
  ];
  for (const section of sections) {
    if (section.heading) {
      parts.push(
        `<h2 style="font-family:'Segoe UI',Arial,sans-serif;font-size:17px;font-weight:700;margin:24px 0 10px;color:#111;">${escapeHtml(section.heading)}</h2>`
      );
    }
    if (section.subsections?.length) {
      for (const sub of section.subsections) {
        parts.push(
          `<h3 style="font-family:'Segoe UI',Arial,sans-serif;font-size:14px;font-weight:600;margin:16px 0 6px;color:#222;">${escapeHtml(sub.heading)}</h3>`
        );
        parts.push('<div style="font-family:\'Segoe UI\',Arial,sans-serif;font-size:13px;line-height:1.6;color:#333;margin-bottom:10px;">');
        for (const line of sub.lines) {
          parts.push(`<p style="margin:4px 0;">${escapeHtml(line).replace(/\n/g, "<br/>")}</p>`);
        }
        parts.push("</div>");
      }
    }
    if (section.lines?.length) {
      parts.push('<div style="font-family:\'Segoe UI\',Arial,sans-serif;font-size:13px;line-height:1.6;color:#222;">');
      for (const line of section.lines) {
        parts.push(`<p style="margin:5px 0;">${escapeHtml(line).replace(/\n/g, "<br/>")}</p>`);
      }
      parts.push("</div>");
    }
  }
  return parts.join("\n");
}

async function buildDocxParagraphs(title: string, sections: ExportSection[]) {
  const { Paragraph, TextRun } = await import("docx");
  const children = [
    new Paragraph({
      children: [new TextRun({ text: title, bold: true, size: 44 })],
      spacing: { after: 240 },
    }),
  ];

  for (const section of sections) {
    if (section.heading) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: section.heading, bold: true, size: 34 })],
          spacing: { before: 320, after: 140 },
        })
      );
    }
    if (section.subsections?.length) {
      for (const sub of section.subsections) {
        children.push(
          new Paragraph({
            children: [new TextRun({ text: sub.heading, bold: true, size: 28 })],
            spacing: { before: 200, after: 80 },
          })
        );
        for (const line of sub.lines) {
          children.push(
            new Paragraph({
              children: [new TextRun({ text: line, size: 24 })],
              spacing: { after: 80 },
            })
          );
        }
      }
    }
    for (const line of section.lines ?? []) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 24 })],
          spacing: { after: 100 },
        })
      );
    }
  }

  return children;
}

export async function downloadPdfDocument(title: string, sections: ExportSection[], filename: string): Promise<void> {
  const [{ jsPDF }, html2canvasMod] = await Promise.all([import("jspdf"), import("html2canvas")]);
  const html2canvas = html2canvasMod.default;

  const container = window.document.createElement("div");
  container.setAttribute("lang", "tr");
  Object.assign(container.style, {
    position: "fixed",
    left: "0",
    top: "0",
    width: "794px",
    padding: "48px 56px",
    boxSizing: "border-box",
    fontFamily: "'Segoe UI', Arial, sans-serif",
    fontSize: "13px",
    lineHeight: "1.6",
    color: "#111111",
    background: "#ffffff",
    visibility: "hidden",
    pointerEvents: "none",
    zIndex: "-1",
  } as CSSStyleDeclaration);
  container.innerHTML = sectionsToHtml(title, sections);
  window.document.body.appendChild(container);

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      backgroundColor: "#ffffff",
      useCORS: true,
      logging: false,
      width: 794,
      windowWidth: 794,
      onclone: (_doc, cloned) => {
        cloned.style.visibility = "visible";
        cloned.style.position = "static";
        cloned.style.left = "0";
        cloned.style.top = "0";
        cloned.style.opacity = "1";
        cloned.style.background = "#ffffff";
        cloned.style.color = "#111111";
      },
    });

    if (!canvas.width || !canvas.height) {
      throw new Error("PDF oluşturulamadı: içerik boş.");
    }

    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 12;
    const contentWidth = pageWidth - margin * 2;
    const imgData = canvas.toDataURL("image/png");
    const imgHeight = (canvas.height * contentWidth) / canvas.width;
    const printableHeight = pageHeight - margin * 2;

    let offsetY = 0;
    let page = 0;

    while (offsetY < imgHeight) {
      if (page > 0) pdf.addPage();
      pdf.addImage(imgData, "PNG", margin, margin - offsetY, contentWidth, imgHeight);
      offsetY += printableHeight;
      page += 1;
    }

    pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
  } finally {
    window.document.body.removeChild(container);
  }
}

export async function downloadWordDocument(title: string, sections: ExportSection[], filename: string): Promise<void> {
  const { Document, Packer } = await import("docx");

  const docx = new Document({
    sections: [{ children: await buildDocxParagraphs(title, sections) }],
  });

  const blob = await Packer.toBlob(docx);
  const url = URL.createObjectURL(blob);
  const a = window.document.createElement("a");
  a.href = url;
  const base = filename.replace(/\.(docx?|DOCX?)$/i, "");
  a.download = `${base}.docx`;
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
    await downloadWordDocument(doc.title, doc.sections, `${base}.docx`);
  }
}

export async function exportProject(project: Project, format: "pdf" | "word"): Promise<void> {
  const doc = buildProjectDocument(project);
  const slug = (project.title || "proje").replace(/[^\w\-ğüşıöçĞÜŞİÖÇ]+/gi, "-").slice(0, 40);
  const base = `cyllog-proje-${slug}`;
  if (format === "pdf") {
    await downloadPdfDocument(doc.title, doc.sections, `${base}.pdf`);
  } else {
    await downloadWordDocument(doc.title, doc.sections, `${base}.docx`);
  }
}
