import type { ProjectAttachment } from "./types";

const WHISPER_ENDPOINT = "https://api.groq.com/openai/v1/audio/transcriptions";
const WHISPER_MODEL = "whisper-large-v3-turbo";
export const MAX_RECORDING_MS = 5 * 60 * 1000;
export const WHISPER_CHUNK_MS = 3000;

export function hasSpeechRecognition(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    (window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as Window & { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
  );
}

export function hasMediaRecorder(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined";
}

export async function transcribeAudio(blob: Blob, filename?: string): Promise<string> {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  if (!apiKey) throw new Error("Grok API anahtarı tanımlı değil.");

  const form = new FormData();
  form.append("file", blob, filename ?? audioBlobFilename(blob));
  form.append("model", WHISPER_MODEL);
  // Dil zorlanmaz: konuşulan dil otomatik algılanır (UI dili ile karıştırılmaz).
  form.append("response_format", "json");

  const res = await fetch(WHISPER_ENDPOINT, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!res.ok) {
    const t = await res.text().catch(() => "");
    throw new Error(`Ses tanıma hatası (${res.status}): ${t.slice(0, 160)}`);
  }

  const json = (await res.json()) as { text?: string };
  const text = json.text?.trim();
  if (!text) throw new Error("Ses kaydından metin çıkarılamadı.");
  return text;
}

/** Kayıt sırasında biriken tam ses dosyasını metne çevirir. Kısmi webm dilimleri API'de geçersizdir. */
export async function transcribeAudioChunk(blob: Blob): Promise<string> {
  if (blob.size < 800) return "";
  return transcribeAudio(blob);
}

export function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** Kayıt sırasında canlı metin: SR + MediaRecorder Chrome'da çakışır (1 cümle sonra SR ölür). */
export function shouldUseWhisperLive(): boolean {
  return true;
}

export function pickRecorderMime(): string | undefined {
  const isIOS = isIOSDevice();
  const candidates = isIOS
    ? ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"]
    : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return undefined;
}

export function audioBlobFilename(blob: Blob): string {
  const t = blob.type || "";
  if (t.includes("mp4") || t.includes("m4a")) return "recording.m4a";
  if (t.includes("ogg")) return "recording.ogg";
  return "recording.webm";
}

export function formatRecordingDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function voiceFileExtension(mime: string): string {
  if (mime.includes("mp4") || mime.includes("m4a")) return "m4a";
  if (mime.includes("ogg")) return "ogg";
  return "webm";
}

/** Ses kaydını Supabase Storage'a yükler; proje attachments dizisine eklenmek üzere döner. */
export async function buildVoiceAttachment(
  projectId: string,
  blob: Blob,
  transcript: string
): Promise<ProjectAttachment> {
  const mime = blob.type || "audio/webm";
  const ext = voiceFileExtension(mime);
  const file = new File([blob], `cyllog-sesli-anlatim.${ext}`, { type: mime });

  let url = "";
  let storagePath: string | undefined;
  let sizeKb = Math.round(blob.size / 102.4) / 10;
  let mimeType = mime;

  if (blob.size > 0) {
    try {
      const { uploadProjectFile } = await import("./supabase");
      const uploaded = await uploadProjectFile(file, projectId);
      url = uploaded.url;
      storagePath = uploaded.storagePath;
      sizeKb = uploaded.sizeKb;
      mimeType = uploaded.mimeType;
    } catch {
      /* çevrimdışı veya upload hatası: transkript yine de saklanır */
    }
  }

  return {
    id: crypto.randomUUID(),
    kind: "audio",
    title: "Sesli anlatım kaydı",
    url,
    storagePath,
    content: transcript.trim(),
    mimeType,
    sizeKb: blob.size > 0 ? sizeKb : null,
    createdAt: new Date().toISOString(),
  };
}
