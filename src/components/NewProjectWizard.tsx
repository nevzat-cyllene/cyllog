import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  FileText,
  FolderPlus,
  Mic,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import type { Project, ProjectCreateMeta, Settings } from "../lib/types";
import { Button, Field, Input, Modal, Segmented, Spinner, Textarea } from "./ui";
import {
  parseProjectFromFile,
  parseProjectFromVoiceTranscript,
} from "../lib/projectImport";
import { PROJECT_IMPORT_ACCEPT } from "../lib/extractDocumentText";
import { hasGrok } from "../lib/ai";
import { formatRecordingDuration, transcribeAudio } from "../lib/speech";
import { useSpeechCapture } from "../hooks/useSpeechCapture";
import { cn } from "../utils/cn";

export type WizardMode = "voice" | "manual" | "file";

type Phase = "idle" | "transcribing" | "ai" | "saving";

export function NewProjectWizard({
  open,
  onClose,
  settings,
  initialMode = "voice",
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  initialMode?: WizardMode;
  onCreate: (partial: Partial<Project>, meta?: ProjectCreateMeta) => void | Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const audioBlobRef = useRef<Blob | null>(null);

  const [mode, setMode] = useState<WizardMode>(initialMode);
  const [title, setTitle] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [hasRecording, setHasRecording] = useState(false);

  const speech = useSpeechCapture();

  const reset = () => {
    setTitle("");
    setVoiceText("");
    setFile(null);
    setError("");
    setPhase("idle");
    setHasRecording(false);
    audioBlobRef.current = null;
    if (fileRef.current) fileRef.current.value = "";
    if (speech.listening) void speech.stop();
  };

  useEffect(() => {
    if (!open) {
      reset();
      return;
    }
    setMode(initialMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMode]);

  const close = () => {
    if (loading) return;
    reset();
    onClose();
  };

  const stopAndTranscribe = async () => {
    const blob = await speech.stop();
    if (blob && blob.size > 0) {
      audioBlobRef.current = blob;
      setHasRecording(true);
      if (!voiceText.trim() || speech.audioOnly) {
        setPhase("transcribing");
        try {
          const whisperText = await transcribeAudio(blob);
          setVoiceText(whisperText);
        } catch (e) {
          if (!voiceText.trim()) {
            setError(e instanceof Error ? e.message : "Ses metne çevrilemedi.");
          }
        } finally {
          setPhase("idle");
        }
      }
    }
  };

  const toggleVoice = async () => {
    setError("");
    if (speech.listening) {
      await stopAndTranscribe();
      return;
    }
    try {
      await speech.startListening(setVoiceText);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ses kaydı başlatılamadı.");
    }
  };

  const pickFile = (next: File | null) => {
    setFile(next);
    setError("");
  };

  const submitManual = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError("Proje adı gerekli.");
      return;
    }
    setLoading(true);
    setPhase("saving");
    try {
      await onCreate({
        title: cleanTitle,
        type: "other",
        pitch: "",
        description: "",
        problem: "",
        solution: "",
        audience: "",
        revenueModel: "",
        successMetric: "",
        assumptions: "",
        positioning: "",
        sectionData: {},
        logo: "",
        tagline: "",
        status: "idea",
        progress: 0,
        tags: [],
        milestones: [],
        links: [],
        attachments: [],
        budgetItems: [],
        notes: "",
      });
      reset();
      onClose();
    } finally {
      setLoading(false);
      setPhase("idle");
    }
  };

  const submitAi = async () => {
    if (mode === "file" && !file) {
      setError("Lütfen bir dosya seçin.");
      return;
    }
    if (mode === "voice" && !voiceText.trim() && !audioBlobRef.current && !speech.listening) {
      setError("Önce mikrofonla proje fikrini anlatın.");
      return;
    }

    setLoading(true);
    setError("");
    setPhase(mode === "voice" ? "ai" : "ai");

    try {
      if (speech.listening) {
        await stopAndTranscribe();
      }

      let partial: Partial<Project>;
      let voiceTranscript = voiceText;

      if (mode === "file" && file) {
        partial = await parseProjectFromFile(settings, file);
      } else if (mode === "voice") {
        const voiceResult = await parseProjectFromVoiceTranscript(
          settings,
          voiceText,
          audioBlobRef.current
        );
        partial = voiceResult.partial;
        voiceTranscript = voiceResult.transcript;
      } else {
        throw new Error("Geçersiz mod.");
      }

      setPhase("saving");
      await onCreate(
        partial,
        mode === "voice"
          ? { voiceRecording: audioBlobRef.current, voiceTranscript }
          : undefined
      );
      reset();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Proje oluşturulamadı.");
    } finally {
      setLoading(false);
      setPhase("idle");
    }
  };

  const canSubmit =
    mode === "manual"
      ? !!title.trim()
      : mode === "file"
        ? !!file
        : !!voiceText.trim() || !!audioBlobRef.current || speech.listening;

  const displayError = error || speech.error;
  const busy = loading || phase === "transcribing";

  const phaseLabel =
    phase === "transcribing"
      ? "Ses metne çevriliyor…"
      : phase === "ai"
        ? "AI proje taslağı hazırlıyor…"
        : phase === "saving"
          ? "Proje kaydediliyor…"
          : "";

  return (
    <Modal open={open} onClose={close} size="lg">
      <div className="px-5 pb-5 pt-6 sm:px-7">
        <div className="mb-1 flex items-center gap-2">
          <FolderPlus size={18} className="text-accent" />
          <h2 className="text-lg font-semibold">Yeni proje oluştur</h2>
        </div>
        <p className="mb-4 text-[13px] leading-relaxed text-faint">
          {mode === "voice"
            ? "Proje fikrini sesli anlatın — AI türü ve bölümleri doldurur, ses kaydı proje eklerine saklanır."
            : mode === "file"
              ? "PDF veya Word dosyasından proje taslağı oluşturun."
              : "Hızlıca isim verip boş proje açın."}
          {mode === "voice" && !hasGrok(settings) && (
            <span className="mt-1 block text-accent2">
              Mobilde canlı metin için Ayarlar&apos;da Groq API anahtarı tanımlayın.
            </span>
          )}
        </p>

        <Segmented<WizardMode>
          value={mode}
          onChange={(v) => {
            if (speech.listening) void speech.stop();
            setMode(v);
            setError("");
          }}
          options={[
            { value: "voice", label: "Sesle" },
            { value: "manual", label: "Hızlı" },
            { value: "file", label: "Dosya" },
          ]}
          className="mb-4 w-full"
        />

        {mode === "voice" ? (
          <Field
            label="Sesli anlatım"
            hint={
              speech.hasLiveRecognition
                ? "Konuşurken metin canlı akar"
                : "Mobilde kayıt bitince metin otomatik oluşturulur"
            }
          >
            <div className="flex flex-col items-center rounded-2xl border border-line bg-canvas2/40 px-4 py-6">
              <button
                type="button"
                onClick={() => void toggleVoice()}
                disabled={busy}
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
                <p className="mt-1 flex items-center gap-2 text-[12px] text-accent2">
                  <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent2" />
                  Kayıt: {formatRecordingDuration(speech.durationMs)}
                </p>
              )}
              {hasRecording && !speech.listening && (
                <p className="mt-2 flex items-center gap-1.5 text-[12px] text-accent">
                  <Check size={14} /> Ses kaydı alındı — proje eklerine eklenecek
                </p>
              )}
            </div>
            <Textarea
              value={voiceText}
              onChange={(e) => {
                speech.markManualEdit();
                setVoiceText(e.target.value);
              }}
              rows={8}
              placeholder={
                speech.audioOnly
                  ? "Kaydı durdurunca konuşmanız burada görünecek…"
                  : "Proje fikrini sesli anlatın… Metin burada görünecek."
              }
              className="mt-4 min-h-[160px] text-[13px] leading-relaxed"
              disabled={busy}
            />
          </Field>
        ) : mode === "manual" ? (
          <Field label="Proje adı" hint="Boş bir proje dosyası açılır; detayları sonra doldurursunuz">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && title.trim() && void submitManual()}
              placeholder="Projeniz için bir isim yazınız"
              disabled={busy}
            />
          </Field>
        ) : (
          <Field label="Proje dosyası" hint="PDF, Word (.docx), .txt, .md">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pickFile(e.dataTransfer.files?.[0] ?? null);
              }}
              className={cn(
                "flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-canvas2/40 px-4 py-8 text-center",
                busy && "pointer-events-none opacity-60"
              )}
            >
              <Upload size={28} className="mb-3 text-accent" />
              <p className="text-[13px] font-medium text-ink">Dosyayı sürükleyin veya seçin</p>
              <Button
                variant="soft"
                size="md"
                className="mt-4"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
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
                onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
              />
            </div>
          </Field>
        )}

        {phaseLabel && (
          <p className="mt-3 flex items-center gap-2 text-[12px] text-accent">
            <Spinner /> {phaseLabel}
          </p>
        )}
        {displayError && <p className="mt-3 text-[12px] text-accent2">{displayError}</p>}

        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <Button variant="ghost" size="md" onClick={close} disabled={busy}>
            Vazgeç
          </Button>
          {mode === "manual" ? (
            <Button variant="primary" size="md" onClick={() => void submitManual()} disabled={busy || !title.trim()}>
              <ArrowRight size={15} /> Devam et
            </Button>
          ) : (
            <Button variant="primary" size="md" onClick={() => void submitAi()} disabled={busy || !canSubmit}>
              {busy ? <Spinner /> : hasGrok(settings) ? <Sparkles size={15} /> : <FolderPlus size={15} />}
              {busy ? "Hazırlanıyor…" : "Projeyi oluştur"}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
