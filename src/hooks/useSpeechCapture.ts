import { useCallback, useEffect, useRef, useState } from "react";
import {
  isIOSDevice,
  MAX_RECORDING_MS,
  pickRecorderMime,
  shouldUseWhisperLive,
  transcribeAudioChunk,
  WHISPER_CHUNK_MS,
} from "../lib/speech";

type SpeechRecognitionCtor = new () => SpeechRecognition;

export type TranscriptUpdate = {
  final: string;
  interim: string;
};

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: unknown;
  };
  return w.SpeechRecognition ?? (w.webkitSpeechRecognition as SpeechRecognitionCtor | undefined) ?? null;
}

export function useSpeechCapture() {
  const [listening, setListening] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState("");
  const [liveInterim, setLiveInterim] = useState("");
  const [isTranscribingChunk, setIsTranscribingChunk] = useState(false);
  const [useWhisperLive, setUseWhisperLive] = useState(shouldUseWhisperLive());

  const listeningRef = useRef(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const srGotResultRef = useRef(false);
  const srWatchdogRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const transcribedChunkCountRef = useRef(0);
  const startedAtRef = useRef(0);
  const durationTimerRef = useRef<number | null>(null);
  const whisperTimerRef = useRef<number | null>(null);
  const liveTranscriptRef = useRef("");
  const manualEditRef = useRef(false);
  const mimeTypeRef = useRef("audio/webm");
  const onTranscriptRef = useRef<((update: TranscriptUpdate) => void) | null>(null);
  const whisperBusyRef = useRef(false);

  const emitTranscript = useCallback((final: string, interim = "") => {
    setLiveInterim(interim);
    onTranscriptRef.current?.({ final, interim });
  }, []);

  const cleanupMedia = useCallback(() => {
    if (durationTimerRef.current !== null) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    if (whisperTimerRef.current !== null) {
      window.clearInterval(whisperTimerRef.current);
      whisperTimerRef.current = null;
    }
    if (srWatchdogRef.current !== null) {
      window.clearTimeout(srWatchdogRef.current);
      srWatchdogRef.current = null;
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) track.stop();
      mediaStreamRef.current = null;
    }
    chunksRef.current = [];
    transcribedChunkCountRef.current = 0;
    whisperBusyRef.current = false;
    setIsTranscribingChunk(false);
    setLiveInterim("");
  }, []);

  const stopRecognition = useCallback(() => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    try {
      rec?.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const buildBlob = useCallback((): Blob | null => {
    if (!chunksRef.current.length) return null;
    return new Blob(chunksRef.current, { type: mimeTypeRef.current || "audio/webm" });
  }, []);

  const buildNewChunksBlob = useCallback((): Blob | null => {
    const newChunks = chunksRef.current.slice(transcribedChunkCountRef.current);
    if (!newChunks.length) return null;
    return new Blob(newChunks, { type: mimeTypeRef.current || "audio/webm" });
  }, []);

  const runWhisperChunk = useCallback(async () => {
    if (whisperBusyRef.current || manualEditRef.current) return;
    const blob = buildNewChunksBlob();
    if (!blob || blob.size < 400) return;

    whisperBusyRef.current = true;
    setIsTranscribingChunk(true);
    try {
      const piece = await transcribeAudioChunk(blob);
      if (piece && !manualEditRef.current) {
        liveTranscriptRef.current = `${liveTranscriptRef.current} ${piece}`.trim();
        transcribedChunkCountRef.current = chunksRef.current.length;
        emitTranscript(liveTranscriptRef.current, "");
      }
    } catch {
      /* ignore chunk errors */
    } finally {
      whisperBusyRef.current = false;
      setIsTranscribingChunk(false);
    }
  }, [buildNewChunksBlob, emitTranscript]);

  const runWhisperChunkRef = useRef(runWhisperChunk);
  runWhisperChunkRef.current = runWhisperChunk;

  const startWhisperInterval = useCallback(() => {
    if (whisperTimerRef.current !== null) return;
    setUseWhisperLive(true);

    const tick = () => {
      const recorder = mediaRecorderRef.current;
      if (recorder?.state === "recording") {
        try {
          recorder.requestData();
        } catch {
          /* ignore */
        }
        void runWhisperChunkRef.current();
      }
    };

    window.setTimeout(tick, 2500);
    whisperTimerRef.current = window.setInterval(tick, WHISPER_CHUNK_MS);
  }, []);

  const stop = useCallback((): Promise<Blob | null> => {
    listeningRef.current = false;
    setListening(false);
    stopRecognition();

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      const blob = buildBlob();
      cleanupMedia();
      return Promise.resolve(blob);
    }

    return new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = buildBlob();
        cleanupMedia();
        resolve(blob);
      };
      try {
        if (recorder.state === "recording") {
          try {
            recorder.requestData();
          } catch {
            /* ignore */
          }
          recorder.stop();
        } else {
          cleanupMedia();
          resolve(buildBlob());
        }
      } catch {
        cleanupMedia();
        resolve(buildBlob());
      }
    });
  }, [buildBlob, cleanupMedia, stopRecognition]);

  useEffect(() => {
    return () => {
      void stop();
    };
  }, [stop]);

  const startMediaRecorder = useCallback((stream: MediaStream) => {
    if (typeof MediaRecorder === "undefined") return;

    const mime = pickRecorderMime();
    mimeTypeRef.current = mime || (isIOSDevice() ? "audio/mp4" : "audio/webm");
    const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
    mimeTypeRef.current = recorder.mimeType || mimeTypeRef.current;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };

    try {
      recorder.start(500);
    } catch {
      recorder.start();
    }
    mediaRecorderRef.current = recorder;
  }, []);

  const startSpeechRecognition = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return false;

    const recognition = new Ctor();
    recognition.lang = "tr-TR";
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      srGotResultRef.current = true;
      if (manualEditRef.current) return;
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript ?? "";
        if (event.results[i].isFinal) {
          liveTranscriptRef.current = `${liveTranscriptRef.current} ${piece}`.trim();
        } else {
          interim += piece;
        }
      }
      emitTranscript(liveTranscriptRef.current, interim.trim());
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        recognitionRef.current = null;
        startWhisperInterval();
      }
      /* aborted / no-speech / network: onend tekrar başlatır */
    };

    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      if (listeningRef.current) {
        try {
          recognition.start();
        } catch {
          recognitionRef.current = null;
          startWhisperInterval();
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      return true;
    } catch {
      recognitionRef.current = null;
      return false;
    }
  }, [emitTranscript, startWhisperInterval]);

  const startListening = useCallback(
    async (onTranscript: (update: TranscriptUpdate) => void) => {
      setError("");
      manualEditRef.current = false;
      srGotResultRef.current = false;
      liveTranscriptRef.current = "";
      onTranscriptRef.current = onTranscript;
      emitTranscript("", "");

      const whisperLive = shouldUseWhisperLive();
      setUseWhisperLive(whisperLive);

      if (typeof MediaRecorder === "undefined") {
        throw new Error("Bu tarayıcı ses kaydını desteklemiyor.");
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
        });
      } catch {
        throw new Error("Mikrofon izni verilmedi.");
      }

      mediaStreamRef.current = stream;
      chunksRef.current = [];
      transcribedChunkCountRef.current = 0;

      listeningRef.current = true;
      startMediaRecorder(stream);

      if (whisperLive) {
        startWhisperInterval();
      } else {
        // İzin alındıktan sonra başlat: Chrome'da SR + getUserMedia sırası ters olursa SR sessizce ölüyor.
        const srOk = startSpeechRecognition();
        if (!srOk) {
          startWhisperInterval();
        } else {
          // 7 sn içinde hiç sonuç gelmezse SR çalışmıyor demektir; Whisper'a düş.
          srWatchdogRef.current = window.setTimeout(() => {
            if (listeningRef.current && !srGotResultRef.current) {
              stopRecognition();
              startWhisperInterval();
            }
          }, 7000);
        }
      }

      startedAtRef.current = Date.now();
      setDurationMs(0);
      setListening(true);

      durationTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startedAtRef.current;
        setDurationMs(elapsed);
        if (elapsed >= MAX_RECORDING_MS) {
          void stop();
        }
      }, 250);
    },
    [emitTranscript, startMediaRecorder, startSpeechRecognition, startWhisperInterval, stop, stopRecognition]
  );

  const markManualEdit = useCallback(() => {
    manualEditRef.current = true;
    setLiveInterim("");
  }, []);

  return {
    listening,
    durationMs,
    error,
    liveInterim,
    isTranscribingChunk,
    useWhisperLive,
    startListening,
    stop,
    markManualEdit,
    hasLiveRecognition: !shouldUseWhisperLive(),
  };
}
