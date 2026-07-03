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
import { extractTextFromFile, PROJECT_IMPORT_ACCEPT } from "../lib/extractDocumentText";
import {
  MARKER_DICTIONARY,
  defaultRefs,
  parseLabText,
} from "../lib/labParse";
import { dateKey } from "../lib/date";
import { cn } from "../utils/cn";

type Tab = "guide" | "upload" | "manual";

const ENABIZ_URL = "https://enabiz.gov.tr";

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
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tab>("guide");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reportDate, setReportDate] = useState(dateKey());
  const [draft, setDraft] = useState<LabValue[]>([]);
  const [manualCode, setManualCode] = useState(MARKER_DICTIONARY[0]?.code ?? "b12");
  const [manualValue, setManualValue] = useState("");

  const resetDraft = () => {
    setDraft([]);
    setError("");
    setReportDate(dateKey());
    setManualValue("");
  };

  const close = () => {
    resetDraft();
    setTab("guide");
    onClose();
  };

  const processFile = async (file: File) => {
    setBusy(true);
    setError("");
    try {
      const text = await extractTextFromFile(file);
      const values = await parseLabText(settings, text);
      if (!values.length) {
        setError("PDF'den tanınan tahlil değeri bulunamadı. Manuel giriş sekmesini kullanabilirsin.");
        setTab("manual");
        return;
      }
      setDraft(values);
      setTab("upload");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dosya okunamadı.");
    } finally {
      setBusy(false);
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
    setTab("upload");
  };

  const updateDraft = (index: number, patch: Partial<LabValue>) => {
    setDraft((prev) => prev.map((v, i) => (i === index ? { ...v, ...patch } : v)));
  };

  const saveReport = () => {
    if (!draft.length) {
      setError("Kaydedilecek en az bir değer gerekli.");
      return;
    }
    const report: LabReport = {
      id: crypto.randomUUID(),
      date: reportDate,
      source: tab === "manual" && draft.length === 1 ? "manual" : draft.length ? "pdf" : "manual",
      values: draft,
      createdAt: new Date().toISOString(),
    };
    onSave(report);
    close();
  };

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
                <span>PDF&apos;i bu pencerede <strong className="text-ink">PDF / onay</strong> sekmesine sürükle veya dosya seç.</span>
              </li>
            </ol>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                variant="primary"
                onClick={() => window.open(ENABIZ_URL, "_blank", "noopener,noreferrer")}
              >
                <ExternalLink size={16} /> e-Nabız&apos;ı aç
              </Button>
              <Button variant="soft" onClick={() => setTab("upload")}>
                <Upload size={16} /> PDF yüklemeye geç
              </Button>
            </div>
          </div>
        )}

        {tab === "upload" && (
          <div className="space-y-4">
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
                accept={PROJECT_IMPORT_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processFile(f);
                  e.target.value = "";
                }}
              />
            </div>

            {draft.length > 0 && (
              <>
                <Field label="Tahlil tarihi">
                  <Input type="date" value={reportDate} onChange={(e) => setReportDate(e.target.value)} />
                </Field>
                <div className="overflow-x-auto rounded-xl border border-line">
                  <table className="w-full min-w-[480px] text-left text-[12px]">
                    <thead className="border-b border-line bg-canvas2/50 text-faint">
                      <tr>
                        <th className="px-3 py-2">Belirteç</th>
                        <th className="px-3 py-2">Değer</th>
                        <th className="px-3 py-2">Birim</th>
                        <th className="px-3 py-2">Ref. alt</th>
                        <th className="px-3 py-2">Ref. üst</th>
                        <th className="px-3 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {draft.map((row, i) => (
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
                      ))}
                    </tbody>
                  </table>
                </div>
                <Button variant="primary" onClick={saveReport}>
                  <CheckCircle2 size={16} /> Tahlili kaydet
                </Button>
              </>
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

        {error && <p className="mt-3 text-[12px] text-accent2">{error}</p>}
      </div>
    </Modal>
  );
}
