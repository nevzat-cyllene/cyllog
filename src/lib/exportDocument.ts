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
  const parts = [
    `<h1 style="font-family:'Segoe UI',Arial,sans-serif;font-size:22px;font-weight:600;margin:0 0 12px;color:#111;">${escapeHtml(title)}</h1>`,
  ];
  for (const section of sections) {
    if (section.heading) {
      parts.push(
        `<h2 style="font-family:'Segoe UI',Arial,sans-serif;font-size:16px;font-weight:600;margin:22px 0 8px;color:#111;">${escapeHtml(section.heading)}</h2>`
      );
    }
    parts.push('<div style="font-family:\'Segoe UI\',Arial,sans-serif;font-size:13px;line-height:1.6;color:#222;">');
    for (const line of section.lines) {
      parts.push(`<p style="margin:5px 0;">${escapeHtml(line).replace(/\n/g, "<br/>")}</p>`);
    }
    parts.push("</div>");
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
          children: [new TextRun({ text: section.heading, bold: true, size: 32 })],
          spacing: { before: 280, after: 120 },
        })
      );
    }
    for (const line of section.lines) {
      if (!line) continue;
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
