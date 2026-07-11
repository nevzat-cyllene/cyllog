import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Project, Settings } from "../lib/types";
import { applyVoiceUpdateToProject } from "../lib/projectVoiceUpdate";
import type { VoiceUpdateChange } from "../lib/voiceUpdateChanges";
import { computeVoiceUpdateChanges } from "../lib/voiceUpdateChanges";
import { buildVoiceAttachment, transcribeAudio } from "../lib/speech";
import { useSpeechCapture } from "../hooks/useSpeechCapture";
import { VoiceCapturePanel } from "./VoiceCapturePanel";
import { Button, Modal, Spinner } from "./ui";

type Phase = "idle" | "transcribing" | "ai" | "saving";

export function ProjectVoiceUpdateModal({
  open,
  onClose,
  project,
  settings,
  activeSection,
  sectionLabel,
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  project: Project;
  settings: Settings;
  /** Section the user is viewing — voice note is biased here. */
  activeSection?: string;
  sectionLabel?: string;
  onApply: (
    patch: Partial<Project>,
    attachment?: Awaited<ReturnType<typeof buildVoiceAttachment>>,
    changes?: VoiceUpdateChange[]
  ) => void | Promise<void>;
}) {
  const speech = useSpeechCapture();
  const audioBlobRef = useRef<Blob | null>(null);
  const [voiceText, setVoiceText] = useState("");
  const [hasRecording, setHasRecording] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [summary, setSummary] = useState("");

  const reset = () => {
    setVoiceText("");
    setHasRecording(false);
    setPhase("idle");
    setError("");
    setSummary("");
    audioBlobRef.current = null;
    if (speech.listening) void speech.stop();
  };

  useEffect(() => {
    if (!open) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const busy = phase !== "idle" || speech.listening;

  const stopAndTranscribe = async () => {
    const blob = await speech.stop();
    if (blob && blob.size > 0) {
      audioBlobRef.current = blob;
      setHasRecording(true);
      if (!voiceText.trim() || speech.useWhisperLive) {
        setPhase("transcribing");
        try {
          setVoiceText(await transcribeAudio(blob));
        } catch (e) {
          if (!voiceText.trim()) setError(e instanceof Error ? e.message : "Ses metne çevrilemedi.");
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
      await speech.startListening(({ final }) => setVoiceText(final));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ses kaydı başlatılamadı.");
    }
  };

  const submit = async () => {
    if (!voiceText.trim() && !audioBlobRef.current && !speech.listening) {
      setError("Önce kaydı başlatıp notunu anlat.");
      return;
    }

    setError("");
    setSummary("");
    setPhase("ai");

    try {
      if (speech.listening) await stopAndTranscribe();

      const result = await applyVoiceUpdateToProject(
        settings,
        project,
        voiceText,
        audioBlobRef.current,
        { activeSection }
      );

      setPhase("saving");
      let attachment: Awaited<ReturnType<typeof buildVoiceAttachment>> | undefined;
      if (audioBlobRef.current && audioBlobRef.current.size > 0) {
        attachment = await buildVoiceAttachment(project.id, audioBlobRef.current, result.transcript);
      }

      const changes = computeVoiceUpdateChanges(project, result.patch);
      await onApply(result.patch, attachment, changes);
      setSummary(result.summary);
      reset();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Güncelleme yapılamadı.");
    } finally {
      setPhase("idle");
    }
  };

  const phaseLabel =
    phase === "transcribing"
      ? "Ses metne çevriliyor…"
      : phase === "ai"
        ? "AI proje dosyasına uygun alanları güncelliyor…"
        : phase === "saving"
          ? "Kaydediliyor…"
          : "";

  return (
    <Modal open={open} onClose={() => !busy && onClose()} size="lg" className="!h-[min(90dvh,820px)] !max-h-[min(90dvh,820px)] overflow-hidden p-0">
      <div className="flex h-full min-h-0 flex-col">
        <div className="shrink-0 border-b border-line/50 px-6 pb-4 pt-3 sm:px-7 sm:pt-5">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line2 sm:hidden" aria-hidden />
          <h2 className="pr-8 text-lg font-semibold tracking-tight sm:text-xl">Sesle güncelle</h2>
          <p className="mt-2 max-w-prose text-[13px] leading-relaxed text-muted sm:text-[14px]">
            {sectionLabel
              ? `Şu an “${sectionLabel}” bölümündesin — fikrini söyle, buraya eklenir. Başka bir konudan bahsedersen AI onu da doğru alana yazar.`
              : "Aklına geleni söyle — AI mevcut projede doğru alanları günceller veya ekler; yapıyı bozmaz."}
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-6 py-2 sm:px-7 sm:py-3">
          <VoiceCapturePanel
            fillHeight
            layout="update"
            voiceText={voiceText}
            onVoiceTextChange={setVoiceText}
            speech={speech}
            onToggleVoice={toggleVoice}
            busy={phase !== "idle"}
            hasRecording={hasRecording}
          />
          {phaseLabel && (
            <p className="mt-3 flex items-center gap-2 text-[12px] text-blue-400">
              <Spinner /> {phaseLabel}
            </p>
          )}
          {summary && <p className="mt-3 text-[13px] text-muted">{summary}</p>}
          {error && <p className="mt-3 text-[13px] leading-relaxed text-accent2">{error}</p>}
        </div>

        <div className="shrink-0 border-t border-line/80 bg-panel px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-7 sm:py-4">
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="md" onClick={onClose} disabled={phase !== "idle"}>
              Vazgeç
            </Button>
            <Button variant="primary" size="md" onClick={() => void submit()} disabled={phase !== "idle"}>
              {phase !== "idle" ? <Spinner /> : <Sparkles size={15} />}
              {phase !== "idle" ? "İşleniyor…" : "Projeye uygula"}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
