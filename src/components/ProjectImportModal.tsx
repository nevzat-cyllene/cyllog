import { useRef, useState } from "react";
import { FileText, FileUp, Sparkles, Upload } from "lucide-react";
import type { Project, Settings } from "../lib/types";
import { Button, Field, Modal, Segmented, Spinner, Textarea } from "./ui";
import { parseProjectFromFile, parseProjectFromText } from "../lib/projectImport";
import { PROJECT_IMPORT_ACCEPT } from "../lib/extractDocumentText";
import { hasGrok } from "../lib/ai";
import { cn } from "../utils/cn";

type ImportMode = "paste" | "file";

export function ProjectImportModal({
  open,
  onClose,
  settings,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onCreate: (partial: Partial<Project>) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<ImportMode>("file");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const reset = () => {
    setText("");
    setFile(null);
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  };

  const close = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const pickFile = (next: File | null) => {
    setFile(next);
    setError("");
  };

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    pickFile(e.target.files?.[0] ?? null);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    pickFile(e.dataTransfer.files?.[0] ?? null);
  };

  const submit = async () => {
    if (mode === "paste" && !text.trim()) {
      setError("Lütfen proje metnini yapıştırın veya dosya yükleyin.");
      return;
    }
    if (mode === "file" && !file) {
      setError("Lütfen PDF, Word veya metin dosyası seçin.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const partial =
        mode === "file" && file
          ? await parseProjectFromFile(settings, file)
          : await parseProjectFromText(settings, text);
      onCreate(partial);
      reset();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İçe aktarma başarısız.");
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = mode === "file" ? !!file : !!text.trim();

  return (
    <Modal open={open} onClose={close} size="lg">
      <div className="px-5 pb-5 pt-6 sm:px-7">
        <div className="mb-1 flex items-center gap-2">
          <FileUp size={18} className="text-accent" />
          <h2 className="text-lg font-semibold">Dosyadan veya metinden proje oluştur</h2>
        </div>
        <p className="mb-4 text-[13px] leading-relaxed text-faint">
          PDF, Word (.docx) veya metin dosyası yükleyin — ya da metni doğrudan yapıştırın.
          {hasGrok(settings)
            ? " AI içeriği inceleyip başlık, bölümler ve alanları yeni projeye yerleştirir."
            : " AI anahtarı tanımlı değilse içerik açıklama alanına kaydedilir."}
        </p>

        <Segmented<ImportMode>
          value={mode}
          onChange={(v) => {
            setMode(v);
            setError("");
          }}
          options={[
            { value: "file", label: "Dosya yükle" },
            { value: "paste", label: "Metin yapıştır" },
          ]}
          className="mb-4 w-full sm:w-auto"
        />

        {mode === "file" ? (
          <Field label="Proje dosyası" hint="PDF, Word (.docx), .txt, .md">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDrop}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-canvas2/40 px-4 py-10 text-center transition-colors",
                loading && "pointer-events-none opacity-60"
              )}
            >
              <Upload size={28} className="mb-3 text-accent" />
              <p className="text-[13px] font-medium text-ink">Dosyayı sürükleyin veya seçin</p>
              <p className="mt-1 text-[12px] text-faint">PDF · Word (.docx) · TXT · MD</p>
              <Button
                variant="soft"
                size="md"
                className="mt-4"
                onClick={() => fileRef.current?.click()}
                disabled={loading}
              >
                <FileText size={15} /> Dosya seç
              </Button>
              {file && (
                <p className="mt-3 max-w-full truncate text-[12px] text-muted">
                  Seçili: <span className="font-medium text-ink">{file.name}</span>
                </p>
              )}
              <input
                ref={fileRef}
                type="file"
                accept={PROJECT_IMPORT_ACCEPT}
                className="hidden"
                onChange={onFileInput}
              />
            </div>
          </Field>
        ) : (
          <Field label="Proje metni" hint="Word, Notion veya e-postadan kopyalayabilirsiniz">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={14}
              placeholder="Proje başlığı&#10;&#10;Amaç ve vizyon…&#10;Hedef kitle…&#10;Bütçe…&#10;Pazarlama planı…"
              className="min-h-[240px] font-mono text-[12.5px]"
              disabled={loading}
            />
          </Field>
        )}

        {error && <p className="mt-3 text-[12px] text-accent2">{error}</p>}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="md" onClick={close} disabled={loading}>
            İptal
          </Button>
          <Button variant="primary" size="md" onClick={submit} disabled={loading || !canSubmit}>
            {loading ? <Spinner /> : hasGrok(settings) ? <Sparkles size={15} /> : <FileUp size={15} />}
            {loading ? "İnceleniyor…" : "Projeyi oluştur"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
