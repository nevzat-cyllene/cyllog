import { useEffect, useRef, useState } from "react";
import { FileText, FileUp, Mic, Sparkles, Square, Upload } from "lucide-react";
import type { Project, ProjectCreateMeta, Settings } from "../lib/types";
import { Button, Field, Modal, Segmented, Spinner, Textarea } from "./ui";
import {
  parseProjectFromFile,
  parseProjectFromText,
  parseProjectFromVoiceTranscript,
} from "../lib/projectImport";
import { PROJECT_IMPORT_ACCEPT } from "../lib/extractDocumentText";
import { hasGrok } from "../lib/ai";
import { formatRecordingDuration } from "../lib/speech";
import { useSpeechCapture } from "../hooks/useSpeechCapture";
import { cn } from "../utils/cn";

type ImportMode = "paste" | "file" | "voice";

export function ProjectImportModal({
  open,
  onClose,
  settings,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onCreate: (partial: Partial<Project>, meta?: ProjectCreateMeta) => void | Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const audioBlobRef = useRef<Blob | null>(null);
  const [mode, setMode] = useState<ImportMode>("file");
  const [text, setText] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const speech = useSpeechCapture();

  const reset = () => {
    setText("");
    setVoiceText("");
    setFile(null);
    setError("");
    audioBlobRef.current = null;
    if (fileRef.current) fileRef.current.value = "";
    if (speech.listening) void speech.stop();
  };

  useEffect(() => {
    if (!open) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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

  const toggleVoice = async () => {
    setError("");
    if (speech.listening) {
      const blob = await speech.stop();
      audioBlobRef.current = blob;
      return;
    }
    try {
      await speech.startListening(setVoiceText);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ses kaydı başlatılamadı.");
    }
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
    if (mode === "voice" && !voiceText.trim() && !audioBlobRef.current) {
      setError("Önce mikrofonla proje fikrini anlatın.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      if (speech.listening) {
        audioBlobRef.current = await speech.stop();
      }

      let partial: Partial<Project>;
      let voiceTranscript = voiceText;

      if (mode === "file" && file) {
        partial = await parseProjectFromFile(settings, file);
      } else if (mode === "voice") {
        const voiceResult = await parseProjectFromVoiceTranscript(settings, voiceText, audioBlobRef.current);
        partial = voiceResult.partial;
        voiceTranscript = voiceResult.transcript;
      } else {
        partial = await parseProjectFromText(settings, text);
      }

      await onCreate(
        partial,
        mode === "voice"
          ? { voiceRecording: audioBlobRef.current, voiceTranscript }
          : undefined
      );
      reset();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "İçe aktarma başarısız.");
    } finally {
      setLoading(false);
    }
  };

  const canSubmit =
    mode === "file" ? !!file : mode === "voice" ? !!voiceText.trim() || !!audioBlobRef.current : !!text.trim();

  const displayError = error || speech.error;

  return (
    <Modal open={open} onClose={close} size="lg">
      <div className="px-5 pb-5 pt-6 sm:px-7">
        <div className="mb-1 flex items-center gap-2">
          <FileUp size={18} className="text-accent" />
          <h2 className="text-lg font-semibold">Dosyadan, metinden veya sesle proje oluştur</h2>
        </div>
        <p className="mb-4 text-[13px] leading-relaxed text-faint">
          PDF/Word yükleyin, metin yapıştırın veya proje fikrini sesli anlatın.
          {hasGrok(settings)
            ? " AI içeriği inceleyip eksik bölümleri doldurarak sağlam bir proje taslağı oluşturur."
            : " AI anahtarı tanımlı değilse içerik açıklama alanına kaydedilir."}
        </p>

        <Segmented<ImportMode>
          value={mode}
          onChange={(v) => {
            if (speech.listening) void speech.stop();
            setMode(v);
            setError("");
          }}
          options={[
            { value: "file", label: "Dosya" },
            { value: "paste", label: "Metin" },
            { value: "voice", label: "Sesli" },
          ]}
          className="mb-4 w-full"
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
        ) : mode === "paste" ? (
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
        ) : (
          <Field
            label="Sesli anlatım"
            hint={
              speech.hasLiveRecognition
                ? "Konuşurken metin canlı akar; kayıt proje eklerine saklanır"
                : "Kayıt sonrası metin oluşturulur; ses dosyası proje eklerine saklanır"
            }
          >
            <div className="flex flex-col items-center rounded-2xl border border-line bg-canvas2/40 px-4 py-6">
              <button
                type="button"
                onClick={() => void toggleVoice()}
                disabled={loading}
                className={cn(
                  "grid h-20 w-20 place-items-center rounded-full border-2 transition-all",
                  speech.listening
                    ? "border-accent2 bg-accent2/15 text-accent2 shadow-[0_0_0_8px_rgba(248,113,113,.12)]"
                    : "border-accent/40 bg-accent/10 text-accent hover:border-accent hover:bg-accent/15"
                )}
              >
                {speech.listening ? <Square size={28} fill="currentColor" /> : <Mic size={32} />}
              </button>
              <p className="mt-3 text-[13px] font-medium text-ink">
                {speech.listening ? "Kaydı durdur" : "Konuşmaya başla"}
              </p>
              {speech.listening && (
                <p className="mt-1 text-[12px] text-accent2">
                  Kayıt: {formatRecordingDuration(speech.durationMs)}
                </p>
              )}
            </div>
            <Textarea
              value={voiceText}
              onChange={(e) => {
                speech.markManualEdit();
                setVoiceText(e.target.value);
              }}
              rows={10}
              placeholder="Proje fikrini sesli anlatın… Metin burada görünecek."
              className="mt-4 min-h-[200px] text-[13px] leading-relaxed"
              disabled={loading}
            />
          </Field>
        )}

        {displayError && <p className="mt-3 text-[12px] text-accent2">{displayError}</p>}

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
