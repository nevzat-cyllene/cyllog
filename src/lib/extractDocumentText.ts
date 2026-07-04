const TEXT_EXTENSIONS = new Set(["txt", "md", "markdown", "csv", "rtf"]);

function extension(name: string): string {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1]! : "";
}

async function readPlainText(file: File): Promise<string> {
  const text = await file.text();
  if (!text.trim()) throw new Error("Dosya boş görünüyor.");
  return text.trim();
}

async function readDocx(file: File): Promise<string> {
  const mammoth = await import("mammoth");
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  const text = result.value.trim();
  if (!text) throw new Error("Word dosyasından metin çıkarılamadı.");
  return text;
}

async function readPdf(file: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  // vite-plugin-singlefile breaks `?url` worker assets; pin CDN worker to package version.
  const version = (pdfjs as { version?: string }).version || "4.10.38";
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${version}/build/pdf.worker.min.mjs`;

  const buffer = await file.arrayBuffer();
  const data = new Uint8Array(buffer);
  const doc = await pdfjs.getDocument({ data }).promise;
  const parts: string[] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();
    const line = content.items
      .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
      .join(" ")
      .trim();
    if (line) parts.push(line);
  }

  const text = parts.join("\n\n").trim();
  if (!text) {
    throw new Error(
      "PDF dosyasından metin çıkarılamadı (taranmış görüntü olabilir). e-Nabız'dan metin tabanlı PDF indir veya Manuel giriş kullan."
    );
  }
  return text;
}

export const PROJECT_IMPORT_ACCEPT =
  ".pdf,.doc,.docx,.txt,.md,.markdown,.rtf,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown";

export async function extractTextFromFile(file: File): Promise<string> {
  const ext = extension(file.name);
  const mime = (file.type || "").toLowerCase();

  if (TEXT_EXTENSIONS.has(ext) || mime.startsWith("text/")) {
    return readPlainText(file);
  }

  if (ext === "docx" || mime.includes("wordprocessingml")) {
    return readDocx(file);
  }

  if (ext === "doc") {
    try {
      return await readDocx(file);
    } catch {
      throw new Error("Eski .doc formatı okunamadı. Dosyayı .docx veya PDF olarak kaydedip tekrar deneyin.");
    }
  }

  if (ext === "pdf" || mime === "application/pdf") {
    return readPdf(file);
  }

  throw new Error(`Desteklenmeyen dosya türü (.${ext || "?"}). PDF, Word (.docx) veya metin dosyası yükleyin.`);
}
