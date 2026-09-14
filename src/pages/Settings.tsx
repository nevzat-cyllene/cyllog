import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileText,
  HeartPulse,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useData } from "../lib/storage";
import { Button, Card, Field, Input, Select, Spinner } from "../components/ui";
import { APP_NAME, APP_TAGLINE, dedupeTrackingGoals, resolveRoutineUnit } from "../lib/content";
import { formatRoutineValue } from "../lib/routineUnits";
import type { HealthProfile, HealthSex, LabReport, TrackingGoal } from "../lib/types";
import { cn } from "../utils/cn";
import { dateKey, diffDays, monthNames } from "../lib/date";
import { exportJournalMonth, filterJournalByMonth, monthYearLabel } from "../lib/exportDocument";
import { AccountSecurity } from "../components/AccountSecurity";
import { LabImport } from "../components/LabImport";
import { computeBmi, isHealthProfileComplete } from "../lib/labParse";
import { useI18n } from "../lib/i18n/I18nContext";
import { displayRoutineLabel } from "../lib/routineLabels";
import { ENABIZ_LOGIN_URL } from "../lib/enabiz";
import { EnabizLogo } from "../components/EnabizLogo";

const EMPTY_HEALTH: HealthProfile = {
  heightCm: null,
  weightKg: null,
  birthYear: null,
  sex: "unspecified",
};

export function Settings() {
  const { data, settings, updateSettings, exportData, importData } = useData();
  const { t, language } = useI18n();
  const months = monthNames(language);
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string>("");
  const now = new Date();
  const [exportYear, setExportYear] = useState(now.getFullYear());
  const [exportMonth, setExportMonth] = useState(now.getMonth() + 1);
  const [exportBusy, setExportBusy] = useState<"pdf" | "word" | null>(null);
  const [labImportOpen, setLabImportOpen] = useState(false);
  const [labFlash, setLabFlash] = useState<string | null>(null);
  const [healthDraft, setHealthDraft] = useState<HealthProfile>(
    () => settings.health ?? EMPTY_HEALTH
  );
  const [healthSavedFlash, setHealthSavedFlash] = useState(false);

  useEffect(() => {
    setHealthDraft(settings.health ?? EMPTY_HEALTH);
  }, [settings.health]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("health") === "1") {
      requestAnimationFrame(() => {
        document.getElementById("health-profile")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
    if (params.get("security") === "1") {
      requestAnimationFrame(() => {
        document.getElementById("account-security")?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }, []);

  const download = () => {
    const blob = new Blob([exportData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cyllog-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadMarkdown = () => {
    const text = buildPortableMarkdown(data);
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cyllog-portable-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = importData(String(reader.result));
      setImportMsg(ok ? "Veri içe aktarıldı ✓" : "Geçersiz dosya ✗");
      setTimeout(() => setImportMsg(""), 3000);
    };
    reader.readAsText(f);
    e.target.value = "";
  };

  const removeGoal = (id: string) => {
    const target = settings.trackingGoals.find((g) => g.id === id);
    if (!target) return;
    const lower = target.label.trim().toLowerCase();
    updateSettings({
      trackingGoals: settings.trackingGoals.filter((g) => g.label.trim().toLowerCase() !== lower),
    });
  };

  const yearOptions = Array.from({ length: 6 }, (_, i) => now.getFullYear() - i);
  const monthEntries = filterJournalByMonth(data.journal, exportYear, exportMonth);

  const downloadJournal = async (format: "pdf" | "word") => {
    setExportBusy(format);
    try {
      await exportJournalMonth(data.journal, exportYear, exportMonth, format);
    } finally {
      setExportBusy(null);
    }
  };

  const savedHealth = settings.health ?? EMPTY_HEALTH;
  const bmi = computeBmi(healthDraft);
  const age = healthDraft.birthYear ? new Date().getFullYear() - healthDraft.birthYear : null;
  const healthDirty =
    healthDraft.heightCm !== savedHealth.heightCm ||
    healthDraft.weightKg !== savedHealth.weightKg ||
    healthDraft.birthYear !== savedHealth.birthYear ||
    healthDraft.sex !== savedHealth.sex;

  const patchHealthDraft = (patch: Partial<HealthProfile>) => {
    setHealthDraft((prev) => ({ ...prev, ...patch }));
    setHealthSavedFlash(false);
  };

  const saveHealthProfile = () => {
    updateSettings({ health: healthDraft });
    setHealthSavedFlash(true);
    window.setTimeout(() => setHealthSavedFlash(false), 2500);
  };

  const sexOptions: { value: HealthSex; label: string }[] = [
    { value: "unspecified", label: t("settings.sexUnspecified") },
    { value: "female", label: t("settings.sexFemale") },
    { value: "male", label: t("settings.sexMale") },
  ];

  const labReports = useMemo(
    () => [...(settings.labReports ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [settings.labReports]
  );

  const saveLabReport = (report: LabReport) => {
    const reports = settings.labReports ?? [];
    updateSettings({ labReports: [...reports.filter((r) => r.id !== report.id), report] });
    setLabFlash(t("settings.labSavedFlash", { n: report.values.length, date: report.date }));
    window.setTimeout(() => setLabFlash(null), 6000);
  };

  const removeLabReport = (id: string) => {
    updateSettings({ labReports: (settings.labReports ?? []).filter((r) => r.id !== id) });
  };

  return (
    <div className="max-w-4xl space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">{APP_NAME}</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">{APP_TAGLINE}</h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">{t("settings.intro")}</p>
      </Card>

      <Card id="health-profile" className="p-5 scroll-mt-24">
        <SectionTitle icon={<HeartPulse size={16} />} title={t("settings.health")} />
        <p className="mb-4 text-[12.5px] leading-relaxed text-muted">{t("settings.healthHint")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("settings.height")}>
            <Input
              type="number"
              min={100}
              max={250}
              value={healthDraft.heightCm ?? ""}
              onChange={(e) =>
                patchHealthDraft({ heightCm: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="175"
            />
          </Field>
          <Field label={t("settings.weight")}>
            <Input
              type="number"
              min={30}
              max={250}
              value={healthDraft.weightKg ?? ""}
              onChange={(e) =>
                patchHealthDraft({ weightKg: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="72"
            />
          </Field>
          <Field label={t("settings.birthYear")}>
            <Input
              type="number"
              min={1940}
              max={new Date().getFullYear()}
              value={healthDraft.birthYear ?? ""}
              onChange={(e) =>
                patchHealthDraft({ birthYear: e.target.value ? Number(e.target.value) : null })
              }
              placeholder="1990"
            />
          </Field>
          <Field label={t("settings.sex")} className="sm:col-span-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {sexOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => patchHealthDraft({ sex: opt.value })}
                  className={cn(
                    "rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors",
                    healthDraft.sex === opt.value
                      ? "border-accent/45 bg-accent/15 text-ink"
                      : "border-line bg-canvas2 text-muted hover:border-line2 hover:text-ink"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-muted">
          {bmi != null && (
            <span>
              {t("settings.bmi")}: <strong className="text-ink">{bmi}</strong>
            </span>
          )}
          {age != null && (
            <span>
              {t("settings.age")}: <strong className="text-ink">{age}</strong>
            </span>
          )}
        </div>
        {(healthDirty || healthSavedFlash) && (
          <div className="mt-4 flex flex-wrap items-center gap-2 animate-rise">
            <Button variant="primary" size="md" onClick={saveHealthProfile}>
              {healthSavedFlash ? <Check size={15} /> : null}
              {healthSavedFlash ? t("settings.healthSaved") : t("settings.saveHealth")}
            </Button>
            {healthDirty && (
              <span className="text-[12px] text-faint">{t("settings.unsavedChanges")}</span>
            )}
          </div>
        )}
        {!healthDirty && !healthSavedFlash && !isHealthProfileComplete({ ...settings, health: healthDraft }) && (
          <p className="mt-3 text-[12px] text-faint">{t("settings.profileIncomplete")}</p>
        )}

        <div className="mt-6 border-t border-line/60 pt-5">
          <div className="text-[13px] font-semibold text-ink">{t("settings.enabizTitle")}</div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{t("settings.enabizGuide")}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={ENABIZ_LOGIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(
                "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-line2 bg-panel2 px-4 text-sm font-medium text-ink",
                "transition-all duration-150 hover:border-accent/40 hover:bg-panel2/90 hover:-translate-y-[1px]"
              )}
            >
              <EnabizLogo size={18} />
              {t("settings.enabizOpen")}
              <ExternalLink size={14} className="text-faint" />
            </a>
            <Button variant="primary" size="md" onClick={() => setLabImportOpen(true)}>
              <Upload size={15} /> {t("settings.uploadLab")}
            </Button>
          </div>

          {labFlash && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line2 bg-panel2 px-3.5 py-3 text-[13px] text-ink animate-rise shadow-soft">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-accent" />
              <p className="leading-relaxed text-muted">{labFlash}</p>
            </div>
          )}

          <div className="mt-4">
            <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">
              {t("settings.labReportsTitle")}
            </div>
            {labReports.length === 0 ? (
              <p className="mt-2 text-[12.5px] text-muted">{t("settings.labReportsEmpty")}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {labReports.map((report) => {
                  const ageDays = Math.max(0, diffDays(report.date, dateKey()));
                  const isOld = ageDays > 90;
                  return (
                    <li
                      key={report.id}
                      className={cn(
                        "flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3",
                        isOld ? "border-line2 bg-canvas2" : "border-line/70 bg-panel2/40"
                      )}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-[13px] font-semibold text-ink">
                            {t("settings.labDateLabel")}: {report.date}
                          </p>
                          {isOld && (
                            <span className="rounded-full border border-line2 bg-panel2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">
                              {t("settings.labOld")}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[12px] text-muted">
                          {t("settings.labReportItem", {
                            date: report.date,
                            n: report.values.length,
                          })}
                          {" · "}
                          {t("settings.labOldDays", { n: ageDays })}
                        </p>
                        <p className="mt-0.5 text-[12px] text-muted">
                          {report.source === "pdf" ? t("settings.labSourcePdf") : t("settings.labSourceManual")}
                          {report.fileName ? ` · ${report.fileName}` : ""}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-faint">
                          {report.values.map((v) => `${v.name} ${v.value}`).join(" · ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeLabReport(report.id)}
                        className="shrink-0 rounded-lg p-1.5 text-faint hover:bg-panel2 hover:text-accent2"
                        aria-label={t("settings.labRemove")}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </Card>

      <LabImport
        open={labImportOpen}
        onClose={() => setLabImportOpen(false)}
        settings={settings}
        onSave={saveLabReport}
      />

      <Card id="account-security" className="p-5 scroll-mt-24">
        <SectionTitle icon={<Shield size={16} />} title={t("settings.accountSecurity")} />
        <AccountSecurity />
      </Card>

      {settings.trackingGoals.length > 0 && (
        <Card className="p-5">
          <SectionTitle icon={<SlidersHorizontal size={16} />} title={t("settings.routines")} />
          <p className="mb-4 text-[12.5px] leading-relaxed text-muted">{t("settings.routinesHint")}</p>
          <div className="flex flex-wrap gap-2">
            {dedupeTrackingGoals(settings.trackingGoals).map((goal) => (
              <GoalChip key={goal.id} goal={goal} onRemove={() => removeGoal(goal.id)} />
            ))}
          </div>
        </Card>
      )}

      <Card className="p-5">
        <SectionTitle icon={<BookOpen size={16} />} title={t("settings.journalExport")} />
        <p className="mb-4 text-[12.5px] text-muted">{t("settings.journalExportHint")}</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("settings.year")}>
            <Select value={exportYear} onChange={(e) => setExportYear(Number(e.target.value))}>
              {yearOptions.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </Select>
          </Field>
          <Field label={t("settings.month")}>
            <Select value={exportMonth} onChange={(e) => setExportMonth(Number(e.target.value))}>
              {months.map((label, i) => (
                <option key={label} value={i + 1}>{label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="mt-3 text-[12px] text-faint">
          {monthYearLabel(exportYear, exportMonth, language)} ·{" "}
          {t("settings.entriesCount", { n: monthEntries.length })}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" size="md" onClick={() => downloadJournal("pdf")} disabled={!!exportBusy}>
            {exportBusy === "pdf" ? <Spinner /> : <Download size={16} />} {t("project.downloadPdf")}
          </Button>
          <Button variant="outline" size="md" onClick={() => downloadJournal("word")} disabled={!!exportBusy}>
            {exportBusy === "word" ? <Spinner /> : <FileText size={16} />} {t("project.downloadWord")}
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle icon={<Database size={16} />} title={t("settings.dataExport")} />
        <p className="mb-4 text-[12.5px] text-muted">{t("settings.intro")}</p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Button variant="outline" size="md" onClick={download}><Download size={16} /> {t("settings.jsonBackup")}</Button>
          <Button variant="outline" size="md" onClick={downloadMarkdown}><Download size={16} /> {t("settings.mdExport")}</Button>
          <Button variant="outline" size="md" onClick={() => fileRef.current?.click()}><Upload size={16} /> {t("settings.restore")}</Button>
        </div>
        {importMsg && <p className="mt-3 text-[12px] text-info">{importMsg}</p>}
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      </Card>

      <p className="px-1 pb-2 text-center text-[11px] text-faint">{APP_NAME} · {APP_TAGLINE} · local-first / portable data</p>
    </div>
  );
}

function GoalChip({ goal, onRemove }: { goal: TrackingGoal; onRemove: () => void }) {
  const { t, language } = useI18n();
  const unitLabel = goal.unit === "minutes" ? t("unit.min") : t("unit.score");
  const name = displayRoutineLabel(goal.label, language, t, [goal]);
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel2 px-3 py-1.5 text-[12px]">
      <span className="font-medium text-ink">{name}</span>
      <span className="text-faint">· {unitLabel}</span>
      {goal.target && goal.target !== "günlük takip" && <span className="text-faint">· {goal.target}</span>}
      <button onClick={onRemove} className="text-faint hover:text-accent2" aria-label={t("journal.removeRoutine")}>
        <X size={12} />
      </button>
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold">
      <span className="text-accent">{icon}</span>
      {title}
    </h3>
  );
}

function buildPortableMarkdown(data: ReturnType<typeof useData>["data"]): string {
  const lines: string[] = [];
  lines.push(`# Cyllog Portable Export`);
  lines.push(``);
  lines.push(`## Projeler`);
  for (const p of data.projects) {
    lines.push(`### ${p.title || "İsimsiz proje"}`);
    lines.push(`- Tür: ${p.type}`);
    lines.push(`- Durum: ${p.status}`);
    if (p.pitch) lines.push(`- Pitch: ${p.pitch}`);
    if (p.problem) lines.push(`- Gerilim: ${p.problem}`);
    if (p.solution) lines.push(`- Mekanizma: ${p.solution}`);
    if (p.audience) lines.push(`- Segment: ${p.audience}`);
    if (p.revenueModel) lines.push(`- Değer modeli: ${p.revenueModel}`);
    if (p.successMetric) lines.push(`- Başarı metriği: ${p.successMetric}`);
    if (p.notes) lines.push(`- Notlar: ${p.notes}`);
    lines.push(``);
  }
  lines.push(`## Günlük kayıtları`);
  for (const e of data.journal.sort((a, b) => a.date.localeCompare(b.date))) {
    lines.push(`### ${e.date}`);
    lines.push(`- Uyku: ${e.sleepHours ?? "?"} saat | Kalite: ${e.sleepQuality ?? "?"}/10`);
    lines.push(`- Sabah: mood ${e.checkIns?.morning?.mood ?? "?"}/5 | enerji ${e.checkIns?.morning?.energy ?? "?"}/5 | uyanıklık ${e.checkIns?.morning?.alertness ?? "?"}/5`);
    lines.push(`- Akşam: mood ${e.checkIns?.evening?.mood ?? e.mood ?? "?"}/5 | enerji ${e.checkIns?.evening?.energy ?? e.energy ?? "?"}/5 | odak ${e.checkIns?.evening?.focus ?? e.focus ?? "?"}/5`);
    const routineLines = e.routines
      .filter((r) => r.value != null)
      .map((r) => `${r.label}=${formatRoutineValue(r.value!, resolveRoutineUnit(r.label, r.unit))}`);
    if (routineLines.length) {
      lines.push(
        `- Rutinler: ${routineLines.join(", ")}`
      );
    }
    if (e.wins) lines.push(`- Somut çıktı: ${e.wins}`);
    if (e.comment) lines.push(`- Değerlendirme: ${e.comment}`);
    if (e.nextDay) lines.push(`- Yarın planı: ${e.nextDay}`);
    lines.push(``);
  }
  return lines.join("\n");
}
