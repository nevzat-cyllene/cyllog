import { ChevronDown, Sparkles, X } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import type { VoiceUpdateChange } from "../lib/voiceUpdateChanges";
import { cn } from "../utils/cn";

type VoiceHighlightContextValue = {
  getChange: (fieldId: string) => VoiceUpdateChange | undefined;
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;
  markSeen: (id: string) => void;
};

const VoiceHighlightContext = createContext<VoiceHighlightContextValue | null>(null);

export function VoiceHighlightProvider({
  children,
  changes,
  expandedId,
  setExpandedId,
  markSeen,
}: {
  children: ReactNode;
  changes: VoiceUpdateChange[];
  expandedId: string | null;
  setExpandedId: (id: string | null) => void;
  markSeen: (id: string) => void;
}) {
  const getChange = (fieldId: string) => changes.find((c) => c.id === fieldId);

  return (
    <VoiceHighlightContext.Provider value={{ getChange, expandedId, setExpandedId, markSeen }}>
      {children}
    </VoiceHighlightContext.Provider>
  );
}

export function useVoiceFieldHighlight(fieldId?: string) {
  const ctx = useContext(VoiceHighlightContext);
  if (!ctx || !fieldId) return null;
  return ctx.getChange(fieldId) ?? null;
}

export function VoiceFieldWrap({ fieldId, children }: { fieldId?: string; children: ReactNode }) {
  const ctx = useContext(VoiceHighlightContext);
  if (!ctx || !fieldId) return <>{children}</>;
  const change = ctx.getChange(fieldId);
  if (!change) return <>{children}</>;
  return (
    <VoiceChangeHighlight
      change={change}
      expanded={ctx.expandedId === fieldId}
      onToggle={() => ctx.setExpandedId(ctx.expandedId === fieldId ? null : fieldId)}
      onDismiss={() => ctx.markSeen(fieldId)}
    >
      {children}
    </VoiceChangeHighlight>
  );
}

export function VoiceUpdateBanner({
  changes,
  onJump,
  onDismissAll,
}: {
  changes: VoiceUpdateChange[];
  onJump: (change: VoiceUpdateChange) => void;
  onDismissAll: () => void;
}) {
  if (!changes.length) return null;

  return (
    <div className="mb-5 animate-in fade-in slide-in-from-top-1 rounded-2xl border border-amber-500/35 bg-gradient-to-r from-amber-500/12 via-amber-400/8 to-transparent px-4 py-3.5 shadow-[0_16px_48px_-32px_rgba(245,158,11,.45)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-amber-800 dark:text-amber-100">
            <Sparkles size={15} className="shrink-0 text-amber-600 dark:text-amber-400" />
            Sesli güncelleme uygulandı
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-amber-900/75 dark:text-amber-200/75">
            {changes.length} alan değişti — sarı işaretli bölümlere dokun, ne eklendiğini gör.
          </p>
        </div>
        <button
          type="button"
          onClick={onDismissAll}
          className="shrink-0 rounded-lg p-1 text-amber-300/70 transition-colors hover:bg-amber-500/15 hover:text-amber-100"
          aria-label="Tümünü kapat"
        >
          <X size={16} />
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {changes.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onJump(c)}
            className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-900 dark:text-amber-100 transition-colors hover:border-amber-400/50 hover:bg-amber-500/20"
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function VoiceChangeHighlight({
  change,
  expanded,
  onToggle,
  onDismiss,
  children,
}: {
  change: VoiceUpdateChange;
  expanded: boolean;
  onToggle: () => void;
  onDismiss: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative rounded-2xl border transition-all duration-200",
        expanded
          ? "border-amber-500/40 bg-amber-500/[0.08] shadow-[0_12px_40px_-28px_rgba(245,158,11,.35)]"
          : "border-amber-500/25 bg-amber-500/[0.05]"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left"
      >
        <span className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-amber-400">
          <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,.6)]" />
          {change.kind === "added" ? "Yeni eklendi" : "Güncellendi"}
          <span className="font-medium normal-case tracking-normal text-amber-800/90 dark:text-amber-200/80">· {change.label}</span>
        </span>
        <ChevronDown size={14} className={cn("shrink-0 text-amber-400/80 transition-transform", expanded && "rotate-180")} />
      </button>

      {expanded && (
        <div className="border-t border-amber-500/20 px-3 pb-3 pt-2.5">
          <p className="mb-2 text-[11px] font-medium text-amber-700 dark:text-amber-300/90">Sesli nottan gelen</p>
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-amber-950/90 dark:text-amber-50/90">{change.detail}</p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className="mt-3 text-[11px] font-medium text-amber-400/90 underline-offset-2 hover:text-amber-300 hover:underline"
          >
            Tamam, gördüm
          </button>
        </div>
      )}

      <div className={cn("px-1 pb-1", expanded && "border-t border-amber-500/15 pt-1")}>{children}</div>
    </div>
  );
}

export function VoiceSectionDot() {
  return (
    <span
      className="ml-auto h-2 w-2 shrink-0 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,.55)]"
      title="Sesli güncelleme"
    />
  );
}
