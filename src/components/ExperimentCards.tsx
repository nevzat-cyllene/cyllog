import { FlaskConical, Sparkles, TrendingUp, X } from "lucide-react";
import type { TrackingExperiment } from "../lib/types";
import { Badge, Button, Card } from "./ui";
import { cn } from "../utils/cn";

export function ExperimentSuggestionCard({
  experiment,
  onAccept,
  onDismiss,
}: {
  experiment: TrackingExperiment;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  return (
    <Card interactive={false} className="border-violet/25 bg-violet/5 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet/25 bg-violet/10">
          <Sparkles size={18} className="text-violet" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-ink">Cyllog&apos;un önerisi</h3>
            <Badge className="border-violet/20 text-violet">14 gün deney</Badge>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-muted sm:text-sm">{experiment.hypothesis}</p>
          <p className="mt-2 text-[12px] text-faint">
            Yeni alan: <span className="font-medium text-ink">{experiment.metricLabel}</span>
            {experiment.reason ? ` · ${experiment.reason}` : ""}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button size="sm" variant="primary" className="w-full sm:w-auto" onClick={onAccept}>
              <FlaskConical size={15} /> 14 gün ölç
            </Button>
            <Button size="sm" variant="soft" className="w-full sm:w-auto" onClick={onDismiss}>
              <X size={15} /> İlgimi çekmiyor
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function ExperimentProgressRow({
  experiment,
  day,
  dataPoints,
}: {
  experiment: TrackingExperiment;
  day: number;
  dataPoints: number;
}) {
  const pct = Math.min(100, (day / experiment.durationDays) * 100);
  return (
    <div className="rounded-xl border border-line/60 bg-canvas2/35 px-3 py-2.5 sm:px-4 sm:py-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <span className="flex items-center gap-1.5 font-medium text-ink">
          <FlaskConical size={14} className="text-violet" />
          Deney: {experiment.metricLabel}
        </span>
        <span className="text-muted">
          Gün {day}/{experiment.durationDays} · {dataPoints} veri noktası
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-gradient-to-r from-violet to-accent transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function ExperimentResultCard({
  experiment,
  onKeep,
  onDrop,
}: {
  experiment: TrackingExperiment;
  onKeep: () => void;
  onDrop: () => void;
}) {
  const signal = experiment.verdict?.signal;
  return (
    <div
      className={cn(
        "rounded-2xl border p-4",
        signal ? "border-accent/25 bg-accent/5" : "border-line bg-canvas2/40"
      )}
    >
      <div className="flex items-start gap-2.5">
        <TrendingUp size={16} className={cn("mt-0.5 shrink-0", signal ? "text-accent" : "text-muted")} />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-semibold text-ink">Deney sonucu · {experiment.metricLabel}</div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{experiment.verdict?.summary}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Button size="sm" variant={signal ? "primary" : "soft"} className="w-full sm:w-auto" onClick={onKeep}>
              Ölçmeye devam et
            </Button>
            <Button size="sm" variant="ghost" className="w-full sm:w-auto" onClick={onDrop}>
              Alanı kaldır
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
