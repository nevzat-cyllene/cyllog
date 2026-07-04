import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bot, RefreshCw, Sparkles } from "lucide-react";
import type { AIResult } from "../lib/ai";
import { Button, Card, Spinner } from "./ui";
import { cn } from "../utils/cn";

const SOURCE_LABEL: Record<AIResult["source"], { text: string; cls: string }> = {
  grok: { text: "Grok AI", cls: "text-accent" },
  local: { text: "Yerel analiz", cls: "text-info" },
  error: { text: "Hata", cls: "text-accent2" },
};

export function AIPanel({
  title,
  description,
  actionLabel,
  run,
  accent = "var(--color-accent)",
  autoRun = false,
  initialResult = null,
  onResult,
  idleMessage,
  runKey = "auto",
}: {
  title: string;
  description?: string;
  actionLabel?: ReactNode;
  run: () => Promise<AIResult>;
  accent?: string;
  /** Zamanı geldiyse otomatik çalıştır; buton gösterme */
  autoRun?: boolean;
  /** Önceki haftadan/önbellekten gelen sonuç */
  initialResult?: AIResult | null;
  onResult?: (r: AIResult) => void;
  /** autoRun kapalı ve sonuç yokken (ör. veri yetersiz) */
  idleMessage?: string;
  /** Aynı anahtar için bir kez çalıştır (ör. hafta kodu) */
  runKey?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AIResult | null>(initialResult);
  const ranForKey = useRef<string | null>(null);
  const resultKey = initialResult?.text ?? "";

  useEffect(() => {
    setResult(initialResult);
  }, [resultKey]);

  useEffect(() => {
    if (!autoRun) return;
    if (initialResult?.text) return;
    if (ranForKey.current === runKey) return;
    ranForKey.current = runKey;
    void execute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRun, resultKey, runKey]);

  const execute = async () => {
    setLoading(true);
    try {
      const r = await run();
      setResult(r);
      onResult?.(r);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="relative overflow-hidden p-5">
      <div
        className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-10 blur-2xl"
        style={{ background: accent }}
      />
      <div className="flex items-start gap-3">
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
          style={{ background: `color-mix(in srgb, ${accent} 16%, transparent)`, color: accent }}
        >
          <Sparkles size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            {title}
            <Bot size={14} className="text-faint" />
          </h3>
          {description && <p className="mt-0.5 text-[12px] text-muted">{description}</p>}
        </div>
      </div>

      {!result && !loading && !autoRun && actionLabel && (
        <Button variant="soft" size="md" className="mt-4 w-full" onClick={() => void execute()}>
          <Sparkles size={15} /> {actionLabel}
        </Button>
      )}

      {!result && !loading && !autoRun && !actionLabel && idleMessage && (
        <p className="mt-4 text-[13px] text-muted">{idleMessage}</p>
      )}

      {loading && (
        <div className="mt-4 flex items-center gap-2 text-[13px] text-muted">
          <Spinner /> Otomatik analiz ediliyor…
        </div>
      )}

      {result && (
        <div className="mt-4 animate-fade">
          <div className="flex items-center justify-between">
            <span
              className={cn(
                "inline-flex items-center gap-1 text-[11px] font-medium",
                SOURCE_LABEL[result.source].cls
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {SOURCE_LABEL[result.source].text}
              {autoRun && <span className="text-faint"> · otomatik</span>}
            </span>
            <button
              type="button"
              onClick={() => void execute()}
              className="inline-flex items-center gap-1 text-[11px] text-faint hover:text-ink"
            >
              <RefreshCw size={12} /> Yenile
            </button>
          </div>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-ink/90">
            {result.text}
          </pre>
        </div>
      )}
    </Card>
  );
}
