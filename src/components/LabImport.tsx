import { useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  FileUp,
  FlaskConical,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { LabReport, LabValue, Settings } from "../lib/types";
import { Button, Field, Input, Modal, Segmented, Select, Spinner } from "./ui";
import { extractTextFromFile } from "../lib/extractDocumentText";
import {
  MARKER_DICTIONARY,
  bandLabel,
  defaultRefs,
  evaluateBand,
  parseLabText,
  type LabParseMethod,
} from "../lib/labParse";
import { dateKey } from "../lib/date";
import { cn } from "../utils/cn";
import { ENABIZ_LOGIN_URL } from "../lib/enabiz";
import { useI18n } from "../lib/i18n/I18nContext";

type Tab = "guide" | "upload" | "manual";
type Phase = "idle" | "reading" | "parsing" | "done" | "saved";

function bandTone(band: ReturnType<typeof evaluateBand>): string {
  if (band === "low" || band === "high") return "text-red-400";
  if (band === "lowNormal" || band === "highNormal") return "text-amber-400";
  if (band === "normal") return "text-emerald-400";
  return "text-faint";
}

function analysisLines(values: LabValue[]): string[] {
  const lines: string[] = [];
  for (const v of values) {
    const band = evaluateBand(v);
    if (!band || band === "normal") continue;
    lines.push(`${v.name}: ${v.value} ${v.unit} (${bandLabel(band)})`);
  }
  return lines;
}

export function LabImport({
  open,
  onClose,
  settings,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  settings: Settings;
  onSave: (report: LabReport) => void;
}) {
  const { t } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const saveAreaRef = useRef<HTMLDivElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<Tab>("upload");
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [reportDate, setReportDate] = useState(dateKey());
  const [draft, setDraft] = useState<LabValue[]>([]);
  const [parseMethod, setParseMethod] = useState<LabParseMethod | null>(null);
  const [textLength, setTextLength] = useState(0);
  const [fileName, setFileName] = useState("");
  const [manualCode, setManualCode] = useState(MARKER_DICTIONARY[0]?.code ?? "b12");
  const [manualValue, setManualValue] = useState("");

  const busy = phase === "reading" || phase === "parsing";

  const resetDraft = () => {
    setDraft([]);
    setError("");
    setStatus("");
    setPhase("idle");
    setParseMethod(null);
    setTextLength(0);
    setFileName("");
    setReportDate(dateKey());
    setManualValue("");
  };

  const close = () => {
    resetDraft();
    setTab("upload");
    onClose();
  };

  const processFile = async (file: File) => {
    setPhase("reading");
    setError("");
    setStatus(`PDF okunuyor: ${file.name}`);
    setFileName(file.name);
    setDraft([]);
    setParseMethod(null);
    setTab("upload");

    try {
      const text = await extractTextFromFile(file);
      if (!text.trim()) {
        setError("PDF'den metin çıkarılamadı (taranmış görüntü olabilir). Manuel giriş kullan.");
        setPhase("idle");
        setStatus("");
        setTab("manual");
        return;
      }

      setPhase("parsing");
      setStatus(`Metin çıkarıldı (${text.length.toLocaleString("tr-TR")} karakter). Değerler aranıyor…`);

      const { values, method, textLength: len } = await parseLabText(settings, text);
      setTextLength(len);
      setParseMethod(method);

      if (!values.length) {
        setError(
          `PDF metni okundu (${len.toLocaleString("tr-TR")} karakter) ama bilinen tahlil değeri bulunamadı. Manuel giriş sekmesini kullanabilirsin.`
        );
        setPhase("idle");
        setStatus("");
        setTab("manual");
        return;
      }

      setDraft(values);
      setPhase("done");
      const methodLabel = method === "ai" ? t("lab.methodAi") : t("lab.methodPattern");
      setStatus(t("lab.parsedReady", { n: values.length, method: methodLabel }));
      window.setTimeout(() => saveAreaRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("lab.readFailed"));
      setPhase("idle");
      setStatus("");
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) void processFile(file);
  };

  const addManualRow = () => {
    const value = parseFloat(manualValue.replace(",", "."));
    if (!Number.isFinite(value)) {
      setError("Geçerli bir sayı gir.");
      return;
    }
    const def = MARKER_DICTIONARY.find((m) => m.code === manualCode);
    if (!def) return;
    const refs = defaultRefs(def.code, settings);
    const row: LabValue = {
      code: def.code,
      name: def.name,
      value,
      unit: def.unit,
      refLow: refs?.refLow ?? null,
      refHigh: refs?.refHigh ?? null,
    };
    setDraft((prev) => [...prev.filter((v) => v.code !== def.code), row]);
    setManualValue("");
    setError("");
    setPhase("done");
    setStatus("Manuel değer eklendi — PDF / onay sekmesinden kaydet.");
    setTab("upload");
  };

  const updateDraft = (index: number, patch: Partial<LabValue>) => {
    setDraft((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  };

  const saveReport = () => {
    if (!draft.length) {
      setError(t("lab.needValues"));
      return;
    }
    const report: LabReport = {
      id: crypto.randomUUID(),
      date: reportDate,
      source: parseMethod || fileName ? "pdf" : "manual",
      values: draft,
      createdAt: new Date().toISOString(),
      fileName: fileName || undefined,
    };
    onSave(report);
    setPhase("saved");
    setError("");
    setStatus(t("lab.savedStatus", { n: draft.length, date: reportDate }));
    window.setTimeout(() => successRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const flags = analysisLines(draft);

  return (
    <Modal open={open} onClose={close} size="lg" className="max-h-[90vh] overflow-y-auto">
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet/25 bg-violet/10">
            <FlaskConical size={20} className="text-violet" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-ink">Tahlil yükle</h2>
            <p className="mt-1 text-[13px] text-muted">
              e-Nabız&apos;dan indirdiğin PDF&apos;i yükle veya değerleri elle gir. Cyllog bunları enerji, odak ve uyku metriklerinle ilişkilendirir.
            </p>
          </div>
        </div>

        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          className="mb-4 w-full"
          options={[
            { value: "guide", label: "e-Nabız rehberi" },
            { value: "upload", label: "PDF / onay" },
            { value: "manual", label: "Manuel giriş" },
          ]}
        />

        {tab === "guide" && (
          <div className="space-y-4">
            <ol className="space-y-3 text-[13px] text-muted">
              <li className="flex gap-3 rounded-xl border border-line bg-canvas2/40 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet/15 text-[12px] font-semibold text-violet">1</span>
                <span>e-Nabız&apos;a giriş yap ve <strong className="text-ink">Tahlillerim</strong> bölümüne git.</span>
              </li>
              <li className="flex gap-3 rounded-xl border border-line bg-canvas2/40 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet/15 text-[12px] font-semibold text-violet">2</span>
                <span>Son kan tahlilini seç ve <strong className="text-ink">PDF olarak indir</strong>.</span>
              </li>
              <li className="flex gap-3 rounded-xl border border-line bg-canvas2/40 p-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-violet/15 text-[12px] font-semibold text-violet">3</span>
                <span>PDF&apos;i bu pencerede <strong className="text-ink">PDF / onay</strong> sekmesine sürükle veya dosya seç. Okunan değerler tabloda görünür.</span>
              </li>
            </ol>
            <div className="flex flex-col gap-2 sm:flex-row">
              <a
                href={ENABIZ_LOGIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium",
                  "grad-accent text-slate-950 shadow-glow hover:brightness-105"
                )}
              >
                <ExternalLink size={16} /> e-Nabız giriş sayfası
              </a>
              <Button variant="soft" onClick={() => setTab("upload")}>
                <Upload size={16} /> PDF yüklemeye geç
              </Button>
            </div>
          </div>
        )}

        {tab === "upload" && (
          <div className="space-y-4">
            {phase !== "saved" && (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={onDrop}
                className={cn(
                  "rounded-2xl border-2 border-dashed border-line bg-canvas2/30 p-6 text-center",
                  busy && "opacity-60"
                )}
              >
                <FileUp size={28} className="mx-auto text-violet" />
                <p className="mt-2 text-[13px] text-muted">Tahlil PDF&apos;ini buraya bırak veya dosya seç</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                >
                  {busy ? <Spinner /> : <Upload size={15} />} Dosya seç
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,.pdf,.doc,.docx,.txt,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void processFile(f);
                    e.target.value = "";
                  }}
                />
              </div>
            )}

            {(status || busy) && (
              <div
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-[13px]",
                  phase === "saved"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    : phase === "done"
                      ? "border-violet/30 bg-violet/10 text-ink"
                      : "border-line bg-canvas2/40 text-muted"
                )}
              >
                <div className="flex items-start gap-2">
                  {busy && <Spinner className="mt-0.5 h-4 w-4 shrink-0" />}
                  {phase === "saved" && <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />}
                  <div>
                    <p>{status || "İşleniyor…"}</p>
                    {fileName && phase !== "saved" && (
                      <p className="mt-0.5 text-[11px] text-faint">
                        Dosya: {fileName}
                        {textLength > 0 ? ` · ${textLength.toLocaleString("tr-TR")} karakter metin` : ""}
                        {parseMethod ? ` · yöntem: ${parseMethod === "ai" ? "AI" : "kalıp"}` : ""}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {draft.length > 0 && phase !== "saved" && (
              <>
                <Field label="Tahlil tarihi">
                  <Input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
                </Field>

                {flags.length > 0 && (
                  <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2.5 text-[12px] text-amber-100">
                    <p className="font-medium text-amber-200">Referans dışı / sınırda ({flags.length})</p>
                    <ul className="mt-1 list-inside list-disc text-amber-100/90">
                      {flags.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                    <p className="mt-1.5 text-[11px] text-amber-200/70">
                      Kayıttan sonra Analiz sekmesinde bu değerler günlük enerji/odak/uyku ile eşleştirilir.
                    </p>
                  </div>
                )}

                {flags.length === 0 && (
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-200/90">
                    Okunan değerler referans aralığında. Kaydettikten sonra günlük metriklerle örtüşme Analiz&apos;te izlenir.
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[520px] text-left text-[12px]">
                    <thead className="border-b border-line bg-canvas2/50 text-faint">
                      <tr>
                        <th className="px-3 py-2">Belirteç</th>
                        <th className="px-3 py-2">Değer</th>
                        <th className="px-3 py-2">Birim</th>
                        <th className="px-3 py-2">Bant</th>
                        <th className="px-3 py-2">Ref. alt</th>
                        <th className="px-3 py-2">Ref. üst</th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {draft.map((row, i) => {
                        const band = evaluateBand(row);
                        return (
                          <tr key={`${row.code}-${i}`} className="border-b border-line/60">
                            <td className="px-3 py-2 font-medium text-ink">{row.name}</td>
                            <td className="px-3 py-2">
                              <Input
                                className="h-8 text-[12px]"
                                value={String(row.value)}
                                onChange={(e) => {
                                  const v = parseFloat(e.target.value.replace(",", "."));
                                  if (Number.isFinite(v)) updateDraft(i, { value: v });
                                }}
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input className="h-8 text-[12px]" value={row.unit} onChange={(e) => updateDraft(i, { unit: e.target.value })} />
                            </td>
                            <td className={cn("px-3 py-2 font-medium", bandTone(band))}>
                              {band ? bandLabel(band) : "—"}
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                className="h-8 text-[12px]"
                                value={row.refLow ?? ""}
                                onChange={(e) => updateDraft(i, { refLow: e.target.value ? Number(e.target.value) : null })}
                              />
                            </td>
                            <td className="px-3 py-2">
                              <Input
                                className="h-8 text-[12px]"
                                value={row.refHigh ?? ""}
                                onChange={(e) => updateDraft(i, { refHigh: e.target.value ? Number(e.target.value) : null })}
                              />
                            </td>
                            <td className="px-3 py-2">
                              <button
                                type="button"
                                className="text-faint hover:text-accent2"
                                onClick={() => setDraft((prev) => prev.filter((_, j) => j !== i))}
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div ref={saveAreaRef} className="space-y-2">
                  <Button variant="primary" className="w-full sm:w-auto" onClick={saveReport}>
                    <CheckCircle2 size={16} /> {t("lab.saveReport", { n: draft.length })}
                  </Button>
                  <p className="text-[11px] text-faint">{t("lab.saveHint")}</p>
                </div>
              </>
            )}

            {phase === "saved" && (
              <div
                ref={successRef}
                className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-5 text-center"
              >
                <CheckCircle2 size={36} className="mx-auto text-emerald-400" />
                <p className="mt-3 text-base font-semibold text-ink">{t("lab.savedTitle")}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                  {t("lab.savedBody", { n: draft.length, date: reportDate })}
                </p>
                {fileName && (
                  <p className="mt-1 text-[12px] text-faint">
                    {t("lab.fileLabel")}: <span className="font-medium text-muted">{fileName}</span>
                  </p>
                )}
                <p className="mt-2 text-[12px] text-muted">{t("lab.savedWhere")}</p>
                <ul className="mx-auto mt-3 max-w-sm space-y-1 text-left text-[12px] text-ink">
                  {draft.map((row) => (
                    <li key={`${row.code}-${row.name}`} className="flex justify-between gap-2 border-b border-line/40 py-1">
                      <span>{row.name}</span>
                      <span className="shrink-0 font-medium">
                        {row.value} {row.unit}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:justify-center">
                  <Button variant="primary" onClick={close}>
                    {t("lab.done")}
                  </Button>
                  <Button
                    variant="soft"
                    onClick={() => {
                      setPhase("idle");
                      setDraft([]);
                      setStatus("");
                      setFileName("");
                      setParseMethod(null);
                    }}
                  >
                    {t("lab.uploadAnother")}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "manual" && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-[1fr_120px_auto] sm:items-end">
              <Field label="Belirteç">
                <Select value={manualCode} onChange={(e) => setManualCode(e.target.value)}>
                  {MARKER_DICTIONARY.map((m) => (
                    <option key={m.code} value={m.code}>{m.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Değer">
                <Input value={manualValue} onChange={(e) => setManualValue(e.target.value)} placeholder="350" />
              </Field>
              <Button variant="soft" onClick={addManualRow}>
                <Plus size={15} /> Ekle
              </Button>
            </div>
            {draft.length > 0 && (
              <p className="text-[12px] text-muted">{draft.length} değer hazır — PDF / onay sekmesinden kaydet.</p>
            )}
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-xl border border-accent2/25 bg-accent2/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-accent2">
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
