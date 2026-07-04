import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { VOICE_PROMPT_IDEAS } from "../lib/voicePromptIdeas";
import { cn } from "../utils/cn";

const CHAR_MS = 28;
const HOLD_MS = 2800;
const FADE_MS = 520;

type Phase = "typing" | "hold" | "out";

export function VoiceIdeaCarousel({ paused = false, hero = false }: { paused?: boolean; hero?: boolean }) {
  const [ideaIndex, setIdeaIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("typing");
  const [visible, setVisible] = useState(true);

  const idea = VOICE_PROMPT_IDEAS[ideaIndex % VOICE_PROMPT_IDEAS.length];
  const displayed = idea.text.slice(0, charIndex);

  useEffect(() => {
    if (paused) return;

    if (phase === "typing") {
      if (charIndex < idea.text.length) {
        const t = window.setTimeout(() => setCharIndex((c) => c + 1), CHAR_MS);
        return () => window.clearTimeout(t);
      }
      const t = window.setTimeout(() => setPhase("hold"), 120);
      return () => window.clearTimeout(t);
    }

    if (phase === "hold") {
      const t = window.setTimeout(() => {
        setPhase("out");
        setVisible(false);
      }, HOLD_MS);
      return () => window.clearTimeout(t);
    }

    if (phase === "out") {
      const t = window.setTimeout(() => {
        setIdeaIndex((i) => (i + 1) % VOICE_PROMPT_IDEAS.length);
        setCharIndex(0);
        setPhase("typing");
        setVisible(true);
      }, FADE_MS);
      return () => window.clearTimeout(t);
    }
  }, [paused, phase, charIndex, idea.text.length]);

  useEffect(() => {
    if (!paused) return;
    setPhase("typing");
    setCharIndex(0);
    setVisible(true);
  }, [paused]);

  return (
    <div className={cn("flex w-full flex-col items-center px-2 sm:px-4", hero ? "h-full justify-center gap-4 py-2" : "gap-4 py-2")}>
      <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-400/80">
        <Sparkles size={12} className="shrink-0" />
        <span>Örnek fikir</span>
        <span className="rounded-full border border-blue-400/20 bg-blue-500/10 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-blue-300">
          {idea.tag}
        </span>
      </div>

      <div
        className={cn(
          "voice-idea-text relative w-full text-center transition-all duration-500 ease-out",
          hero ? "min-h-[14rem] max-w-none sm:min-h-[16rem]" : "max-w-[min(100%,36rem)] min-h-[5.5rem] sm:min-h-[6rem]",
          visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        )}
        aria-live="polite"
        aria-atomic="true"
      >
        <p
          className={cn(
            "font-medium tracking-[0.01em]",
            hero ? "text-[15px] leading-[1.8] sm:text-[16px] sm:leading-[1.85]" : "text-[15px] leading-[1.72] sm:text-[16px] sm:leading-[1.78]"
          )}
        >
          <span className="text-faint">“</span>
          <span className="voice-idea-gradient">{displayed}</span>
          {phase === "typing" && (
            <span className="voice-idea-cursor ml-0.5 inline-block h-[1.05em] w-0.5 translate-y-[2px] bg-blue-400 align-middle" aria-hidden />
          )}
          <span className="text-faint">{charIndex >= idea.text.length ? "”" : ""}</span>
        </p>
      </div>

      {!hero && (
        <p className="max-w-[280px] text-center text-[11px] leading-relaxed text-faint">
          Cyllog bunu proje dosyasına dönüştürür — amaç, ölçüm ve yapı birlikte kurulur.
        </p>
      )}

      <div className="flex shrink-0 gap-1" aria-hidden>
        {VOICE_PROMPT_IDEAS.map((item, i) => (
          <span
            key={item.id}
            className={cn(
              "h-1 rounded-full transition-all duration-300",
              i === ideaIndex % VOICE_PROMPT_IDEAS.length ? "w-4 bg-blue-400/70" : "w-1 bg-line2"
            )}
          />
        ))}
      </div>
    </div>
  );
}
