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
  Upload,
  X,
} from "lucide-react";

import type {
  Project,
  ProjectCreateMeta,
  ProjectType,
  Settings,
} from "../lib/types";
import { Button, Card, Field, Input, Modal, Spinner, Textarea } from "./ui";

import {
  parseProjectFromFile,
  parseProjectFromText,
  parseProjectFromVoiceTranscript,
  ProjectRejectedError,
} from "../lib/projectImport";

import { PROJECT_IMPORT_ACCEPT } from "../lib/extractDocumentText";
import { hasGrok } from "../lib/ai";
import { transcribeAudio } from "../lib/speech";
import { useSpeechCapture } from "../hooks/useSpeechCapture";
import { VoiceCapturePanel } from "./VoiceCapturePanel";
import { PROJECT_TYPE_OPTIONS, TYPE_META } from "../lib/content";
import { projectGuide } from "../lib/projectGuides";
import { cn } from "../utils/cn";
import { useI18n } from "../lib/i18n/I18nContext";

export type WizardMethod = "voice" | "classic" | "file" | "paste";
type Phase = "idle" | "transcribing" | "ai" | "saving";

const METHODS: {
  id: WizardMethod;
  titleKey: string;
  descKey: string;
  icon: typeof Mic;
  recommended?: boolean;
}[] = [
  {
    id: "voice",
    titleKey: "project.createVoiceTitle",
    descKey: "project.createVoiceDesc",
    icon: Mic,
    recommended: true,
  },
  {
    id: "classic",
    titleKey: "project.createClassicTitle",
    descKey: "project.createClassicDesc",
    icon: FolderPlus,
  },
  {
    id: "file",
    titleKey: "project.createFileTitle",
    descKey: "project.createFileDesc",
    icon: Upload,
  },
  {
    id: "paste",
    titleKey: "project.createPasteTitle",
    descKey: "project.createPasteDesc",
    icon: ClipboardPaste,
  },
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
  onCreate: (
    partial: Partial<Project>,
    meta?: ProjectCreateMeta
  ) => void | Promise<void>;
}) {
  const { t } = useI18n();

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
            setError(
              e instanceof Error ? e.message : t("project.voiceTranscribeError")
            );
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
      setError(e instanceof Error ? e.message : t("project.voiceStartError"));
    }
  };

  const submitClassic = async () => {
    const cleanTitle = title.trim();

    if (!cleanTitle) {
      setError(t("project.nameRequired"));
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
      setError(t("project.selectFile"));
      return;
    }

    if (method === "paste" && !pasteText.trim()) {
      setError(t("project.pasteRequired"));
      return;
    }

    if (
      method === "voice" &&
      !voiceText.trim() &&
      !audioBlobRef.current &&
      !speech.listening
    ) {
      setError(t("project.voiceRequired"));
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
        throw new Error(t("project.invalidMethod"));
      }

      setPhase("saving");

      await onCreate(
        partial,
        method === "voice"
          ? {
              voiceRecording: audioBlobRef.current,
              voiceTranscript,
            }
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
        setError(e instanceof Error ? e.message : t("project.createFailed"));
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
      ? t("project.phaseTranscribing")
      : phase === "ai"
        ? t("project.phaseAi")
        : phase === "saving"
          ? t("project.phaseSaving")
          : "";

  const canSubmitAi =
    method === "file"
      ? !!file
      : method === "paste"
        ? !!pasteText.trim()
        : !!voiceText.trim() || !!audioBlobRef.current || speech.listening;

  const selectedMethod = METHODS.find((m) => m.id === method);

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      className={cn(
        "!min-h-0 overflow-hidden p-0 !max-h-[min(90dvh,820px)]",
        isVoiceForm && "!h-[min(90dvh,820px)]"
      )}
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 border-b border-line/50 px-6 pb-4 pt-3 sm:px-7 sm:pt-5">
          <div
            className="mx-auto mb-3 h-1 w-10 rounded-full bg-line2 sm:hidden"
            aria-hidden
          />

          {step === "form" && (
            <button
              type="button"
              onClick={goBack}
              disabled={busy}
              className="mb-3 flex items-center gap-1.5 text-[12px] font-medium text-muted hover:text-ink"
            >
              <ArrowLeft size={14} /> {t("project.chooseMethod")}
            </button>
          )}

          <div className="flex items-start gap-3 pr-8">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
              <FolderPlus size={18} />
            </span>

            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold leading-snug tracking-tight sm:text-xl">
                {step === "pick"
                  ? t("project.createTitle")
                  : selectedMethod
                    ? t(selectedMethod.titleKey as never)
                    : ""}
              </h2>

              {step === "pick" && (
                <p className="mt-2 max-w-prose text-[13px] leading-relaxed text-muted sm:text-[14px]">
                  {t("project.createSubtitle")}
                </p>
              )}
            </div>
          </div>
        </div>

        {step === "form" && rejectMessage && (
          <div className="shrink-0 border-b border-line/50 bg-panel/98 px-6 py-3 sm:px-7 sm:py-3.5">
            <ProjectRejectCard
              message={rejectMessage}
              onDismiss={() => setRejectMessage("")}
              t={t}
            />
          </div>
        )}

        <div
          className={cn(
            "min-h-0 flex-1 overscroll-contain px-6 sm:px-7",
            isVoiceForm
              ? "flex flex-col overflow-hidden py-2 sm:py-3"
              : "overflow-y-auto py-4 sm:py-5"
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
                        {t("project.recommended")}
                      </span>
                    )}

                    <span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-panel text-accent group-hover:bg-accent/10">
                      <Icon size={20} />
                    </span>

                    <span className="text-[14px] font-semibold text-ink">
                      {t(m.titleKey as never)}
                    </span>

                    <span className="mt-1 text-[12px] leading-relaxed text-faint">
                      {t(m.descKey as never)}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : method === "voice" ? (
            <VoiceCapturePanel
              fillHeight
              hero
              layout="create"
              voiceText={voiceText}
              onVoiceTextChange={setVoiceText}
              speech={speech}
              onToggleVoice={toggleVoice}
              busy={busy}
              hasRecording={hasRecording}
              intro={t("project.voiceIntro")}
            />
          ) : method === "classic" ? (
            <>
              <p className="mb-4 text-[13px] leading-relaxed text-faint">
                {t("project.classicIntro")}
              </p>

              <Card className="p-5 sm:p-6">
                <div className="grid gap-4 lg:grid-cols-2">
                  <Field label={t("project.nameLabel")}>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      onKeyDown={(e) =>
                        e.key === "Enter" &&
                        title.trim() &&
                        void submitClassic()
                      }
                      placeholder={t("project.namePlaceholder")}
                      disabled={busy}
                    />
                  </Field>

                  <Field label={t("project.typeLabel")}>
                    <ProjectTypeDropdown
                      value={type}
                      onChange={setType}
                      t={t}
                    />
                  </Field>
                </div>

                {guide && (
                  <div className="mt-5 rounded-2xl border border-line bg-canvas2/45 p-4">
                    <div className="text-[12px] font-semibold uppercase tracking-wide text-faint">
                      {t("project.selectedStructure")}
                    </div>

                    <div className="mt-1 text-sm font-medium text-ink">
                      {TYPE_META[type]}
                    </div>

                    <p className="mt-2 text-[13px] leading-relaxed text-muted">
                      {guide.intro}
                    </p>
                  </div>
                )}
              </Card>
            </>
          ) : method === "file" ? (
            <>
              <p className="mb-4 text-[13px] leading-relaxed text-faint">
                {t("project.fileIntro")}
              </p>

              <Field
                label={t("project.fileLabel")}
                hint={t("project.fileHint")}
              >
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

                  <p className="text-[13px] font-medium text-ink">
                    {t("project.fileDrop")}
                  </p>

                  <Button
                    variant="soft"
                    size="md"
                    className="mt-4"
                    onClick={() => fileRef.current?.click()}
                    disabled={busy}
                  >
                    <FileText size={15} /> {t("project.chooseFile")}
                  </Button>

                  {file && (
                    <p className="mt-3 max-w-full truncate text-[12px] text-muted">
                      {t("project.selectedFile")}:{" "}
                      <span className="font-medium text-ink">{file.name}</span>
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
                {t("project.pasteIntro")}
              </p>

              <Field label={t("project.textLabel")}>
                <Textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={12}
                  placeholder={t("project.textPlaceholder")}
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

          {displayError && !rejectMessage && (
            <p className="mt-3 text-[13px] leading-relaxed text-accent2">
              {displayError}
            </p>
          )}
        </div>

        {step === "form" && (
          <div className="shrink-0 border-t border-line/80 bg-panel px-6 py-3.5 shadow-[0_-14px_40px_-12px_rgba(2,8,23,.5)] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-7 sm:py-4">
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" size="md" onClick={close} disabled={busy}>
                {t("common.cancel")}
              </Button>

              {method === "classic" ? (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void submitClassic()}
                  disabled={busy || !title.trim()}
                >
                  <ArrowRight size={15} /> {t("project.continue")}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => void submitAi()}
                  disabled={busy || !canSubmitAi}
                >
                  {busy ? (
                    <Spinner />
                  ) : hasGrok(settings) ? (
                    <Sparkles size={15} />
                  ) : (
                    <FolderPlus size={15} />
                  )}

                  {busy ? t("project.preparing") : t("project.createButton")}
                </Button>
              )}
            </div>
          </div>
        )}

        {step === "pick" && (
          <div className="shrink-0 border-t border-line/80 bg-panel px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-14px_40px_-12px_rgba(2,8,23,.5)] sm:px-7 sm:py-4">
            <div className="flex justify-end">
              <Button variant="ghost" size="md" onClick={close}>
                {t("common.cancel")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function ProjectRejectCard({
  message,
  className,
  onDismiss,
  t,
}: {
  message: string;
  className?: string;
  onDismiss?: () => void;
  t: (key: never, params?: Record<string, string | number>) => string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-line2 bg-panel px-5 py-4 shadow-[0_22px_56px_-28px_rgba(2,8,23,.65)] ring-1 ring-white/[0.05] sm:py-5",
        className
      )}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500/70 via-rose-400/60 to-amber-400/50" />
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/[0.06] blur-2xl" />

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg text-faint transition-colors hover:bg-canvas2 hover:text-ink"
          aria-label={t("project.closeWarning" as never)}
        >
          <X size={16} />
        </button>
      )}

      <div className="relative flex items-start gap-4 pr-8">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-canvas2 text-[15px] font-semibold text-violet-300">
          ✦
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
            {t("project.rejectionLabel" as never)}
          </p>

          <p className="mt-1 text-[15px] font-semibold tracking-tight text-ink">
            {t("project.rejectionTitle" as never)}
          </p>

          <p className="mt-2.5 text-[14px] leading-[1.68] text-muted sm:text-[15px] sm:leading-[1.72]">
            {message}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <p className="text-[12px] leading-relaxed text-faint">
              {t("project.rejectionHint" as never)}
            </p>

            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="text-[12px] font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
              >
                {t("common.close" as never)}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProjectTypeDropdown({
  value,
  onChange,
  t,
}: {
  value: ProjectType;
  onChange: (value: ProjectType) => void;
  t: (key: never, params?: Record<string, string | number>) => string;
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
        <ChevronDown
          size={16}
          className={cn(
            "text-faint transition-transform",
            open && "rotate-180"
          )}
        />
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
                item === value
                  ? "bg-accent/10 text-ink"
                  : "text-muted hover:bg-panel2 hover:text-ink"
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
