import { useCallback, useEffect, useRef, useState } from "react";
import { hasSpeechRecognition, MAX_RECORDING_MS, pickRecorderMime } from "../lib/speech";

type SpeechRecognitionCtor = new () => SpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** iOS ve bazı mobil tarayıcılarda eşzamanlı SR + MediaRecorder çakışır. */
export function shouldUseAudioOnlyCapture(): boolean {
  return isIOSDevice() || !hasSpeechRecognition();
}

export function useSpeechCapture() {
  const [listening, setListening] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState("");
  const [audioOnly, setAudioOnly] = useState(shouldUseAudioOnlyCapture());

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const durationTimerRef = useRef<number | null>(null);
  const liveTranscriptRef = useRef("");
  const manualEditRef = useRef(false);
  const mimeTypeRef = useRef("audio/webm");

  const cleanupMedia = useCallback(() => {
    if (durationTimerRef.current !== null) {
      window.clearInterval(durationTimerRef.current);
      durationTimerRef.current = null;
    }
    mediaRecorderRef.current = null;
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) track.stop();
      mediaStreamRef.current = null;
    }
    chunksRef.current = [];
  }, []);

  const stopRecognition = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      /* ignore */
    }
    recognitionRef.current = null;
  }, []);

  const buildBlob = useCallback((): Blob | null => {
    if (!chunksRef.current.length) return null;
    return new Blob(chunksRef.current, { type: mimeTypeRef.current || "audio/webm" });
  }, []);

  const stop = useCallback((): Promise<Blob | null> => {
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

  const startListening = useCallback(
    async (onTranscript: (text: string) => void) => {
      setError("");
      manualEditRef.current = false;
      liveTranscriptRef.current = "";
      onTranscript("");

      const useAudioOnly = shouldUseAudioOnlyCapture();
      setAudioOnly(useAudioOnly);

      if (typeof MediaRecorder === "undefined" && useAudioOnly) {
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

      if (typeof MediaRecorder !== "undefined") {
        const mime = pickRecorderMime();
        mimeTypeRef.current = mime || (isIOSDevice() ? "audio/mp4" : "audio/webm");
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        mimeTypeRef.current = recorder.mimeType || mimeTypeRef.current;

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };

        try {
          if (isIOSDevice()) {
            recorder.start();
          } else {
            recorder.start(500);
          }
        } catch {
          recorder.start();
        }
        mediaRecorderRef.current = recorder;
      }

      const Ctor = getSpeechRecognitionCtor();
      if (Ctor && !useAudioOnly) {
        const recognition = new Ctor();
        recognition.lang = "tr-TR";
        recognition.continuous = true;
        recognition.interimResults = true;

        recognition.onresult = (event: SpeechRecognitionEvent) => {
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
          const combined = `${liveTranscriptRef.current} ${interim}`.trim();
          onTranscript(combined);
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          if (event.error === "not-allowed") {
            setError("Mikrofon izni reddedildi.");
          } else if (event.error !== "aborted" && event.error !== "no-speech") {
            setError("Canlı tanıma kesildi; ses kaydı devam ediyor.");
          }
        };

        recognition.onend = () => {
          if (recognitionRef.current === recognition && mediaRecorderRef.current?.state === "recording") {
            try {
              recognition.start();
            } catch {
              /* ignore restart race */
            }
          }
        };

        recognitionRef.current = recognition;
        try {
          recognition.start();
        } catch {
          setAudioOnly(true);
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
    [stop]
  );

  const markManualEdit = useCallback(() => {
    manualEditRef.current = true;
  }, []);

  return {
    listening,
    durationMs,
    error,
    audioOnly,
    startListening,
    stop,
    markManualEdit,
    hasLiveRecognition: Boolean(getSpeechRecognitionCtor()) && !shouldUseAudioOnlyCapture(),
  };
}
