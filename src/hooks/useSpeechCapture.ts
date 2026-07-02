import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_RECORDING_MS, pickRecorderMime } from "../lib/speech";

type SpeechRecognitionCtor = new () => SpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useSpeechCapture() {
  const [listening, setListening] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [error, setError] = useState("");

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedAtRef = useRef(0);
  const durationTimerRef = useRef<number | null>(null);
  const liveTranscriptRef = useRef("");
  const manualEditRef = useRef(false);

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

  const stop = useCallback((): Promise<Blob | null> => {
    setListening(false);
    stopRecognition();

    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === "inactive") {
      const blob = chunksRef.current.length
        ? new Blob(chunksRef.current, { type: recorder?.mimeType || "audio/webm" })
        : null;
      cleanupMedia();
      return Promise.resolve(blob);
    }

    return new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = chunksRef.current.length
          ? new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" })
          : null;
        cleanupMedia();
        resolve(blob);
      };
      try {
        recorder.stop();
      } catch {
        cleanupMedia();
        resolve(null);
      }
    });
  }, [cleanupMedia, stopRecognition]);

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

      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor && typeof MediaRecorder === "undefined") {
        throw new Error("Bu tarayıcı sesli girişi desteklemiyor.");
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        throw new Error("Mikrofon izni verilmedi.");
      }

      mediaStreamRef.current = stream;
      chunksRef.current = [];

      if (typeof MediaRecorder !== "undefined") {
        const mime = pickRecorderMime();
        const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        recorder.start(1000);
        mediaRecorderRef.current = recorder;
      }

      if (Ctor) {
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
            setError("Canlı tanıma kesildi; kayıt devam ediyor.");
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
        recognition.start();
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
    startListening,
    stop,
    markManualEdit,
    hasLiveRecognition: Boolean(getSpeechRecognitionCtor()),
  };
}
