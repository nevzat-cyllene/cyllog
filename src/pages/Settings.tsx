import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Database,
  Download,
  FileText,
  HeartPulse,
  LogOut,
  Shield,
  SlidersHorizontal,
  Upload,
  User,
  X,
} from "lucide-react";
import { useData } from "../lib/storage";
import { Button, Card, Field, Input, Segmented, Select, Spinner } from "../components/ui";
import { APP_NAME, APP_TAGLINE, dedupeTrackingGoals, resolveRoutineUnit } from "../lib/content";
import { formatRoutineValue } from "../lib/routineUnits";
import { supabase } from "../lib/supabase";
import { parseUserProfile, syncOAuthProfileToSettings } from "../lib/userProfile";
import type { HealthSex, LabReport, TrackingGoal } from "../lib/types";
import { MONTHS_TR } from "../lib/date";
import { exportJournalMonth, filterJournalByMonth, monthYearLabel } from "../lib/exportDocument";
import { AccountSecurity } from "../components/AccountSecurity";
import { LabImport } from "../components/LabImport";
import { computeBmi, isHealthProfileComplete, latestLabReport } from "../lib/labParse";

export function Settings() {
  const { data, settings, updateSettings, exportData, importData } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string>("");
  const now = new Date();
  const [exportYear, setExportYear] = useState(now.getFullYear());
  const [exportMonth, setExportMonth] = useState(now.getMonth() + 1);
  const [exportBusy, setExportBusy] = useState<"pdf" | "word" | null>(null);
  const [labImportOpen, setLabImportOpen] = useState(false);
  const [profile, setProfile] = useState({
    email: "",
    firstName: "",
    lastName: "",
    avatarUrl: "",
    loading: true,
    saving: false,
    msg: "",
  });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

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

  useEffect(() => {
    let cancelled = false;

    const applyUser = (user: Parameters<typeof parseUserProfile>[0]) => {
      if (cancelled) return;
      const parsed = parseUserProfile(user);

      setProfile((prev) => ({
        ...prev,
        email: parsed.email,
        firstName: parsed.firstName,
        lastName: parsed.lastName,
        avatarUrl: parsed.avatarUrl,
        loading: false,
      }));

      if (user) {
        syncOAuthProfileToSettings(parsed, settingsRef.current, updateSettings);
      }
    };

    void supabase.auth.getUser().then(({ data: { user } }) => applyUser(user));

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      applyUser(session?.user ?? null);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [updateSettings]);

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

  const saveProfile = async () => {
    const firstName = profile.firstName.trim();
    const lastName = profile.lastName.trim();
    setProfile((p) => ({ ...p, saving: true, msg: "" }));

    const { error } = await supabase.auth.updateUser({
      data: {
        first_name: firstName,
        last_name: lastName,
      },
    });

    if (error) {
      setProfile((p) => ({ ...p, saving: false, msg: error.message }));
      return;
    }

    updateSettings({
      name: [firstName, lastName].filter(Boolean).join(" "),
      avatarUrl: profile.avatarUrl || settings.avatarUrl,
    });
    setProfile((p) => ({ ...p, saving: false, msg: "Profil güncellendi." }));
  };

  const health = settings.health ?? { heightCm: null, weightKg: null, birthYear: null, sex: "unspecified" as HealthSex };
  const bmi = computeBmi(health);
  const latestLab = latestLabReport(settings);
  const age = health.birthYear ? new Date().getFullYear() - health.birthYear : null;

  const patchHealth = (patch: Partial<typeof health>) => {
    updateSettings({ health: { ...health, ...patch } });
  };

  const saveLabReport = (report: LabReport) => {
    const reports = settings.labReports ?? [];
    updateSettings({ labReports: [...reports.filter((r) => r.id !== report.id), report] });
  };

  return (
    <div className="max-w-4xl space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">{APP_NAME}</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">{APP_TAGLINE}</h2>
        <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-muted">
          Yerel kayıt, karşılaştırılabilir çizelge ve dışa taşınabilir veri. İstersen AI yorum eklenir; istemezsen sistem yalnızca kayıt ve inceleme aracı olarak kalır.
        </p>
      </Card>

      <Card className="p-5">
        <SectionTitle icon={<User size={16} />} title="Profil" />
        <div className="mb-4 flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-line bg-canvas2">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt=""
                className="h-full w-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-faint">
                <User size={28} strokeWidth={1.5} />
              </div>
            )}
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-ink">
              {[profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Ad soyad"}
            </p>
            <p className="truncate text-[12px] text-muted">{profile.loading ? "Yükleniyor..." : profile.email}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="E-posta" hint="giriş hesabı">
            <Input value={profile.loading ? "Yükleniyor..." : profile.email} readOnly className="text-muted" />
          </Field>
          <Field label="Ad">
            <Input
              value={profile.firstName}
              onChange={(e) => setProfile((p) => ({ ...p, firstName: e.target.value }))}
              placeholder="Örn. Ali"
            />
          </Field>
          <Field label="Soyad">
            <Input
              value={profile.lastName}
              onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))}
              placeholder="Örn. Yılmaz"
            />
          </Field>
          <Field label="Tema">
            <Segmented<"dark" | "light"> value={settings.theme} onChange={(v) => updateSettings({ theme: v })} options={[{ value: "light", label: "Açık" }, { value: "dark", label: "Koyu" }]} className="w-full" />
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="soft" size="md" onClick={saveProfile} disabled={profile.loading || profile.saving}>
            {profile.saving ? <Spinner /> : <User size={15} />} Profili kaydet
          </Button>
          {profile.msg && <span className="text-[12px] text-muted">{profile.msg}</span>}
        </div>
      </Card>

      <Card id="health-profile" className="p-5 scroll-mt-24">
        <SectionTitle icon={<HeartPulse size={16} />} title="Sağlık profili" />
        <p className="mb-4 text-[12.5px] leading-relaxed text-muted">
          Boy, kilo ve yaş referans aralıklarını kişiselleştirir. Son kan tahlilini e-Nabız PDF&apos;i veya manuel girişle ekle — Cyllog değerleri enerji, odak ve uyku metriklerinle ilişkilendirir.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Boy (cm)">
            <Input
              type="number"
              min={100}
              max={250}
              value={health.heightCm ?? ""}
              onChange={(e) => patchHealth({ heightCm: e.target.value ? Number(e.target.value) : null })}
              placeholder="175"
            />
          </Field>
          <Field label="Kilo (kg)">
            <Input
              type="number"
              min={30}
              max={250}
              value={health.weightKg ?? ""}
              onChange={(e) => patchHealth({ weightKg: e.target.value ? Number(e.target.value) : null })}
              placeholder="72"
            />
          </Field>
          <Field label="Doğum yılı">
            <Input
              type="number"
              min={1940}
              max={new Date().getFullYear()}
              value={health.birthYear ?? ""}
              onChange={(e) => patchHealth({ birthYear: e.target.value ? Number(e.target.value) : null })}
              placeholder="1990"
            />
          </Field>
          <Field label="Cinsiyet" hint="referans aralıkları için">
            <Select
              value={health.sex}
              onChange={(e) => patchHealth({ sex: e.target.value as HealthSex })}
            >
              <option value="unspecified">Belirtmek istemiyorum</option>
              <option value="female">Kadın</option>
              <option value="male">Erkek</option>
            </Select>
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[12px] text-muted">
          {bmi != null && <span>BMI: <strong className="text-ink">{bmi}</strong></span>}
          {age != null && <span>Yaş: <strong className="text-ink">{age}</strong></span>}
          {latestLab && (
            <span>Son tahlil: <strong className="text-ink">{latestLab.date}</strong> ({latestLab.values.length} değer)</span>
          )}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" size="md" onClick={() => setLabImportOpen(true)}>
            <Upload size={15} /> Tahlil yükle
          </Button>
          {!isHealthProfileComplete(settings) && (
            <span className="self-center text-[12px] text-faint">Profil tamamlanmadı</span>
          )}
        </div>
      </Card>

      <LabImport
        open={labImportOpen}
        onClose={() => setLabImportOpen(false)}
        settings={settings}
        onSave={saveLabReport}
      />

      <Card id="account-security" className="p-5 scroll-mt-24">
        <SectionTitle icon={<Shield size={16} />} title="Hesap ve giriş" />
        <AccountSecurity />
      </Card>

      {settings.trackingGoals.length > 0 && (
        <Card className="p-5">
          <SectionTitle icon={<SlidersHorizontal size={16} />} title="Kayıtlı rutinler" />
          <p className="mb-4 text-[12.5px] leading-relaxed text-muted">
            Bunlar günlük kaydından hesabına eklediğin rutinler. Yeni rutin eklemek için günlüğü aç — önerilen listeden veya kendi yazdığın rutin otomatik kaydedilir.
          </p>
          <div className="flex flex-wrap gap-2">
            {dedupeTrackingGoals(settings.trackingGoals).map((goal) => (
              <GoalChip key={goal.id} goal={goal} onRemove={() => removeGoal(goal.id)} />
            ))}
          </div>
        </Card>
      )}

      <Card className="p-5">
        <SectionTitle icon={<BookOpen size={16} />} title="Günlük dışa aktarma" />
        <p className="mb-4 text-[12.5px] text-muted">
          Seçtiğiniz aya ait tüm günlük kayıtlarını (uyku, ruh hali, rutinler, kitap okuma, değerlendirme vb.) tek dosya olarak indirin.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Yıl">
            <Select value={exportYear} onChange={(e) => setExportYear(Number(e.target.value))}>
              {yearOptions.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </Select>
          </Field>
          <Field label="Ay">
            <Select value={exportMonth} onChange={(e) => setExportMonth(Number(e.target.value))}>
              {MONTHS_TR.map((label, i) => (
                <option key={label} value={i + 1}>{label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <p className="mt-3 text-[12px] text-faint">
          {monthYearLabel(exportYear, exportMonth)} · {monthEntries.length} kayıt
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" size="md" onClick={() => downloadJournal("pdf")} disabled={!!exportBusy}>
            {exportBusy === "pdf" ? <Spinner /> : <Download size={16} />} PDF indir
          </Button>
          <Button variant="outline" size="md" onClick={() => downloadJournal("word")} disabled={!!exportBusy}>
            {exportBusy === "word" ? <Spinner /> : <FileText size={16} />} Word indir
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle icon={<Database size={16} />} title="Veri & dışa aktarma" />
        <p className="mb-4 text-[12.5px] text-muted">
          Verilerini yedeklemek için JSON veya markdown indir. Tek bir projeyi silmek için proje sayfasındaki &quot;Projeyi sil&quot; seçeneğini kullan.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <Button variant="outline" size="md" onClick={download}><Download size={16} /> JSON yedeği indir</Button>
          <Button variant="outline" size="md" onClick={downloadMarkdown}><Download size={16} /> AI için .md indir</Button>
          <Button variant="outline" size="md" onClick={() => fileRef.current?.click()}><Upload size={16} /> Yedekten geri yükle</Button>
        </div>
        {importMsg && <p className="mt-3 text-[12px] text-info">{importMsg}</p>}
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
      </Card>

      <div className="border-t border-line/60 pt-4">
        <Button
          variant="ghost"
          size="md"
          className="w-full justify-center text-muted hover:text-accent2 sm:w-auto"
          onClick={async () => { await supabase.auth.signOut(); }}
          disabled={profile.loading}
        >
          <LogOut size={16} /> Çıkış yap
        </Button>
      </div>

      <p className="px-1 pb-2 text-center text-[11px] text-faint">{APP_NAME} · {APP_TAGLINE} · local-first / portable data</p>
    </div>
  );
}

function GoalChip({ goal, onRemove }: { goal: TrackingGoal; onRemove: () => void }) {
  const unitLabel = goal.unit === "minutes" ? "dk" : "puan";
  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-line bg-panel2 px-3 py-1.5 text-[12px]">
      <span className="font-medium text-ink">{goal.label}</span>
      <span className="text-faint">· {unitLabel}</span>
      {goal.target && goal.target !== "günlük takip" && <span className="text-faint">· {goal.target}</span>}
      <button onClick={onRemove} className="text-faint hover:text-accent2" aria-label="Rutini kaldır"><X size={12} /></button>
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
    lines.push(`- Sabah: mood ${e.checkIns?.morning?.mood ?? "?"}/5 | enerji ${e.checkIns?.morning?.energy ?? "?"}/5`);
    lines.push(`- Akşam: mood ${e.checkIns?.evening?.mood ?? e.mood ?? "?"}/5 | enerji ${e.checkIns?.evening?.energy ?? e.energy ?? "?"}/5 | odak ${e.checkIns?.evening?.focus ?? e.focus ?? "?"}/5`);
    if (e.routines.length) {
      lines.push(
        `- Rutinler: ${e.routines.map((r) => `${r.label}=${r.value != null ? formatRoutineValue(r.value, resolveRoutineUnit(r.label, r.unit)) : "?"}`).join(", ")}`
      );
    }
    if (e.wins) lines.push(`- Somut çıktı: ${e.wins}`);
    if (e.comment) lines.push(`- Değerlendirme: ${e.comment}`);
    if (e.nextDay) lines.push(`- Yarın planı: ${e.nextDay}`);
    lines.push(``);
  }
  return lines.join("\n");
}
