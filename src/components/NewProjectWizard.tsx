import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardPaste,
  FileText,
  FolderPlus,
  Mic,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import type { Project, ProjectCreateMeta, ProjectType, Settings } from "../lib/types";
import { Button, Card, Field, Input, Modal, Spinner, Textarea } from "./ui";
import {
  parseProjectFromFile,
  parseProjectFromText,
  parseProjectFromVoiceTranscript,
  ProjectRejectedError,
} from "../lib/projectImport";
import { PROJECT_IMPORT_ACCEPT } from "../lib/extractDocumentText";
import { hasGrok } from "../lib/ai";
import { formatRecordingDuration, transcribeAudio } from "../lib/speech";
import { useSpeechCapture } from "../hooks/useSpeechCapture";
import { LiveTranscript } from "./LiveTranscript";
import { PROJECT_TYPE_OPTIONS, TYPE_META } from "../lib/content";
import { projectGuide } from "../lib/projectGuides";
import { cn } from "../utils/cn";

export type WizardMethod = "voice" | "classic" | "file" | "paste";

type Phase = "idle" | "transcribing" | "ai" | "saving";

const METHODS: {
  id: WizardMethod;
  title: string;
  desc: string;
  icon: typeof Mic;
  recommended?: boolean;
}[] = [
  { id: "voice", title: "Sesle anlat", desc: "Kayda bas, fikrini anlat — AI taslağı hazırlar", icon: Mic, recommended: true },
  { id: "classic", title: "Klasik oluştur", desc: "İsim ve tür seç, boş proje aç", icon: FolderPlus },
  { id: "file", title: "Dosyadan aktar", desc: "PDF veya Word dosyası yükle", icon: Upload },
  { id: "paste", title: "Metin yapıştır", desc: "Panodan metin + AI analizi", icon: ClipboardPaste },
];

export function NewProjectWizard({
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

  const [step, setStep] = useState<"pick" | "form">("pick");
  const [method, setMethod] = useState<WizardMethod | null>(null);
  const [type, setType] = useState<ProjectType>("other");
  const [title, setTitle] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [voiceText, setVoiceText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [rejectMessage, setRejectMessage] = useState("");
  const [hasRecording, setHasRecording] = useState(false);

  const speech = useSpeechCapture();
  const guide = method === "classic" ? projectGuide(type) : null;

  const reset = () => {
    setStep("pick");
    setMethod(null);
    setType("other");
    setTitle("");
    setPasteText("");
    setVoiceText("");
    setFile(null);
    setError("");
    setRejectMessage("");
    setPhase("idle");
    setHasRecording(false);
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

  const pickMethod = (m: WizardMethod) => {
    if (speech.listening) void speech.stop();
    setMethod(m);
    setStep("form");
    setError("");
    setRejectMessage("");
  };

  const goBack = () => {
    if (speech.listening) void speech.stop();
    setStep("pick");
    setError("");
    setRejectMessage("");
  };

  const stopAndTranscribe = async () => {
    const blob = await speech.stop();
    if (blob && blob.size > 0) {
      audioBlobRef.current = blob;
      setHasRecording(true);
      if (!voiceText.trim() || speech.useWhisperLive) {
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
    setRejectMessage("");
    if (speech.listening) {
      await stopAndTranscribe();
      return;
    }
    try {
      await speech.startListening(({ final }) => setVoiceText(final));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ses kaydı başlatılamadı.");
    }
  };

  const submitClassic = async () => {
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
        type,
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
    if (method === "file" && !file) {
      setError("Lütfen bir dosya seçin.");
      return;
    }
    if (method === "paste" && !pasteText.trim()) {
      setError("Lütfen proje metnini yapıştırın.");
      return;
    }
    if (method === "voice" && !voiceText.trim() && !audioBlobRef.current && !speech.listening) {
      setError("Önce kaydı başlatıp proje fikrini anlatın.");
      return;
    }

    setLoading(true);
    setError("");
    setRejectMessage("");
    setPhase("ai");

    try {
      if (speech.listening) {
        await stopAndTranscribe();
      }

      let partial: Partial<Project>;
      let voiceTranscript = voiceText;

      if (method === "file" && file) {
        partial = await parseProjectFromFile(settings, file);
      } else if (method === "paste") {
        partial = await parseProjectFromText(settings, pasteText);
      } else if (method === "voice") {
        const voiceResult = await parseProjectFromVoiceTranscript(
          settings,
          voiceText,
          audioBlobRef.current
        );
        partial = voiceResult.partial;
        voiceTranscript = voiceResult.transcript;
      } else {
        throw new Error("Geçersiz yöntem.");
      }

      setPhase("saving");
      await onCreate(
        partial,
        method === "voice"
          ? { voiceRecording: audioBlobRef.current, voiceTranscript }
          : undefined
      );
      reset();
      onClose();
    } catch (e) {
      if (e instanceof ProjectRejectedError) {
        setRejectMessage(e.message);
        setError("");
      } else {
        setRejectMessage("");
        setError(e instanceof Error ? e.message : "Proje oluşturulamadı.");
      }
    } finally {
      setLoading(false);
      setPhase("idle");
    }
  };

  const busy = loading || phase === "transcribing";
  const displayError = error || speech.error;
  const isVoiceForm = step === "form" && method === "voice";

  const phaseLabel =
    phase === "transcribing"
      ? "Ses metne çevriliyor…"
      : phase === "ai"
        ? "AI uzman danışman gibi detaylı proje taslağı hazırlıyor…"
        : phase === "saving"
          ? "Proje kaydediliyor…"
          : "";

  const canSubmitAi =
    method === "file"
      ? !!file
      : method === "paste"
        ? !!pasteText.trim()
        : !!voiceText.trim() || !!audioBlobRef.current || speech.listening;

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      className={cn(
        "!min-h-0 overflow-hidden p-0",
        isVoiceForm ? "!max-h-[min(96dvh,900px)]" : "!max-h-[min(90dvh,820px)]"
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-line/50 px-6 pb-4 pt-3 sm:px-7 sm:pt-5">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line2 sm:hidden" aria-hidden />
          {step === "form" && (
            <button
              type="button"
              onClick={goBack}
              disabled={busy}
              className="mb-3 flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink"
            >
              <ArrowLeft size={14} /> Yöntem seç
            </button>
          )}
          <div className="flex items-start gap-3 pr-8">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
              <FolderPlus size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold leading-snug tracking-tight sm:text-xl">
                {step === "pick" ? "Nasıl oluşturmak istersin?" : METHODS.find((m) => m.id === method)?.title}
              </h2>
              {step === "pick" && (
                <p className="mt-2 max-w-prose text-[13px] leading-relaxed text-muted sm:text-[14px]">
                  Sesle anlatabilir, klasik şekilde isim ve tür seçebilir, dosya yükleyebilir veya metin yapıştırabilirsin.
                </p>
              )}
            </div>
          </div>
        </div>

        <div
          className={cn(
            "min-h-0 flex-1 overscroll-contain px-6 py-4 sm:px-7 sm:py-5",
            isVoiceForm ? "flex flex-col overflow-hidden" : "overflow-y-auto"
          )}
        >
        {step === "pick" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {METHODS.map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => pickMethod(m.id)}
                    className="group relative flex flex-col items-start rounded-2xl border border-line bg-canvas2/40 p-4 text-left transition-all hover:border-accent/35 hover:bg-accent/5 sm:p-5"
                  >
                    {m.recommended && (
                      <span className="absolute right-3 top-3 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                        Önerilen
                      </span>
                    )}
                    <span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-panel text-accent group-hover:bg-accent/10">
                      <Icon size={20} />
                    </span>
                    <span className="text-[14px] font-semibold text-ink">{m.title}</span>
                    <span className="mt-1 text-[12px] leading-relaxed text-faint">{m.desc}</span>
                  </button>
                );
              })}
            </div>
        ) : method === "voice" ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <p className="mb-3 shrink-0 text-[13px] leading-relaxed text-faint">
              Anlatmaya başlamak için mikrofona dokun. Kayıt proje eklerine saklanır; AI türü ve bölümleri doldurur.
            </p>
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <div className="flex shrink-0 flex-col items-center rounded-2xl border border-line bg-canvas2/40 px-4 py-8 sm:py-9">
                <button
                  type="button"
                  onClick={() => void toggleVoice()}
                  disabled={busy}
                  aria-label={speech.listening ? "Kaydı durdur" : "Kaydı başlatmak için dokun"}
                  className={cn(
                    "grid h-20 w-20 place-items-center rounded-full border-2 transition-all duration-200 sm:h-[92px] sm:w-[92px]",
                    speech.listening
                      ? "border-red-500 bg-red-500 text-white shadow-[0_0_0_12px_rgba(239,68,68,.22)]"
                      : "border-line bg-panel2 text-muted hover:border-red-400/60 hover:bg-red-500/10 hover:text-red-500"
                  )}
                >
                  {speech.listening ? (
                    <Square size={30} fill="currentColor" className="text-white" />
                  ) : (
                    <Mic size={34} strokeWidth={2} />
                  )}
                </button>
                <p className="mt-4 text-center text-[15px] font-semibold text-ink">
                  {speech.listening ? "Kaydı durdurmak için dokun" : "Kaydı başlatmak için dokun"}
                </p>
                {!speech.listening && !hasRecording && (
                  <p className="mt-1.5 max-w-[260px] text-center text-[12px] leading-relaxed text-faint">
                    Mikrofona dokun, fikrini anlat; bitirince tekrar dokun.
                  </p>
                )}
                {speech.listening && (
                  <p className="mt-2 flex items-center gap-2 text-[12px] font-medium text-red-500">
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
                    Kayıt: {formatRecordingDuration(speech.durationMs)}
                  </p>
                )}
                {hasRecording && !speech.listening && (
                  <p className="mt-2 flex items-center gap-1.5 text-[12px] text-accent">
                    <Check size={14} /> Ses kaydı alındı
                  </p>
                )}
              </div>
              <LiveTranscript
                className="min-h-0 flex-1"
                fillHeight
                value={voiceText}
                interim={speech.liveInterim}
                listening={speech.listening}
                isTranscribingChunk={speech.isTranscribingChunk}
                onChange={(text) => {
                  speech.markManualEdit();
                  setVoiceText(text);
                }}
                placeholder="Kaydı başlattıktan sonra anlattıkların burada görünür…"
                disabled={busy}
              />
            </div>
          </div>
        ) : method === "classic" ? (
          <>
            <p className="mb-4 text-[13px] leading-relaxed text-faint">
              Proje adını ve türünü seç. Devam edince boş proje sunum ekranı açılır.
            </p>
            <Card className="p-5 sm:p-6">
              <div className="grid gap-4 lg:grid-cols-2">
                <Field label="Proje adı">
                  <Input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && title.trim() && void submitClassic()}
                    placeholder="Projeniz için bir isim yazınız"
                    disabled={busy}
                  />
                </Field>
                <Field label="Proje türü">
                  <ProjectTypeDropdown value={type} onChange={setType} />
                </Field>
              </div>
              {guide && (
                <div className="mt-5 rounded-2xl border border-line bg-canvas2/45 p-4">
                  <div className="text-[12px] font-semibold uppercase tracking-wide text-faint">Seçilen yapı</div>
                  <div className="mt-1 text-sm font-medium text-ink">{TYPE_META[type]}</div>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted">{guide.intro}</p>
                </div>
              )}
            </Card>
          </>
        ) : method === "file" ? (
          <>
            <p className="mb-4 text-[13px] leading-relaxed text-faint">
              PDF veya Word dosyasından AI ile proje taslağı oluşturun.
            </p>
            <Field label="Proje dosyası" hint="PDF, Word (.docx), .txt, .md">
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  setFile(e.dataTransfer.files?.[0] ?? null);
                  setError("");
                  setRejectMessage("");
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
                  onChange={(e) => {
                    setFile(e.target.files?.[0] ?? null);
                    setError("");
                    setRejectMessage("");
                  }}
                />
              </div>
            </Field>
          </>
        ) : method === "paste" ? (
          <>
            <p className="mb-4 text-[13px] leading-relaxed text-faint">
              Word, Notion veya e-postadan kopyaladığın metni yapıştır — AI proje alanlarına ayırır.
            </p>
            <Field label="Proje metni">
              <Textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={12}
                placeholder="Proje başlığı&#10;&#10;Amaç ve vizyon…&#10;Hedef kitle…&#10;Bütçe…"
                className="min-h-[200px] text-[13px] leading-relaxed"
                disabled={busy}
              />
            </Field>
          </>
        ) : null}

        {phaseLabel && (
          <p className="mt-3 flex items-center gap-2 text-[12px] text-accent">
            <Spinner /> {phaseLabel}
          </p>
        )}
        {rejectMessage && (
          <div className="mt-5 shrink-0 rounded-3xl border border-line/80 bg-gradient-to-b from-panel2/90 to-canvas2/50 px-5 py-6 shadow-soft sm:px-6 sm:py-7">
            <div className="flex items-start gap-3.5 sm:gap-4">
              <span className="text-[26px] leading-none sm:text-[28px]" aria-hidden>
                🙂
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold tracking-tight text-ink sm:text-base">
                  Bu fikir henüz proje dosyasına girmedi
                </p>
                <p className="mt-3 text-[15px] leading-[1.65] text-muted sm:text-[16px] sm:leading-[1.7]">
                  {rejectMessage}
                </p>
                <p className="mt-4 text-[13px] leading-relaxed text-faint">
                  Somut bir problem ve net bir hedefle yeniden deneyebilirsin.
                </p>
              </div>
            </div>
          </div>
        )}
        {displayError && !rejectMessage && (
          <p className="mt-3 text-[13px] leading-relaxed text-accent2">{displayError}</p>
        )}
        </div>

        {step === "form" && (
          <div className="shrink-0 border-t border-line/80 bg-panel px-6 py-3.5 shadow-[0_-14px_40px_-12px_rgba(2,8,23,.5)] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-7 sm:py-4">
            <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" size="md" onClick={close} disabled={busy}>
              Vazgeç
            </Button>
            {method === "classic" ? (
              <Button variant="primary" size="md" onClick={() => void submitClassic()} disabled={busy || !title.trim()}>
                <ArrowRight size={15} /> Devam et
              </Button>
            ) : (
              <Button variant="primary" size="md" onClick={() => void submitAi()} disabled={busy || !canSubmitAi}>
                {busy ? <Spinner /> : hasGrok(settings) ? <Sparkles size={15} /> : <FolderPlus size={15} />}
                {busy ? "Hazırlanıyor…" : "Projeyi oluştur"}
              </Button>
            )}
            </div>
          </div>
        )}

        {step === "pick" && (
          <div className="shrink-0 border-t border-line/80 bg-panel px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-14px_40px_-12px_rgba(2,8,23,.5)] sm:px-7 sm:py-4">
            <div className="flex justify-end">
            <Button variant="ghost" size="md" onClick={close}>
              Vazgeç
            </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function ProjectTypeDropdown({
  value,
  onChange,
}: {
  value: ProjectType;
  onChange: (value: ProjectType) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 w-full items-center justify-between rounded-xl border border-line bg-canvas2/90 px-3.5 text-left text-sm text-ink transition-all hover:border-accent/30 focus:border-accent/60 focus:ring-2 focus:ring-accent/15"
      >
        <span>{TYPE_META[value]}</span>
        <ChevronDown size={16} className={cn("text-faint transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-12 z-[110] max-h-[240px] overflow-y-auto rounded-2xl border border-line bg-panel p-1.5 shadow-[0_24px_80px_-34px_rgba(2,8,23,.65)]">
          {PROJECT_TYPE_OPTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                onChange(item);
                setOpen(false);
              }}
              className={cn(
                "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors",
                item === value ? "bg-accent/10 text-ink" : "text-muted hover:bg-panel2 hover:text-ink"
              )}
            >
              <span>{TYPE_META[item]}</span>
              {item === value && <Check size={14} className="text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
