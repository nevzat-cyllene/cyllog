import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Database,
  Download,
  FileText,
  Plus,
  SlidersHorizontal,
  Upload,
  User,
  X,
} from "lucide-react";
import { useData } from "../lib/storage";
import { Button, Card, Field, Input, Segmented, Select, Spinner } from "../components/ui";
import { APP_NAME, APP_TAGLINE } from "../lib/content";
import { supabase } from "../lib/supabase";
import { parseUserProfile, syncOAuthProfileToSettings } from "../lib/userProfile";
import type { GoalCadence, GoalMode, TrackingGoal } from "../lib/types";
import { MONTHS_TR } from "../lib/date";
import { exportJournalMonth, filterJournalByMonth, monthYearLabel } from "../lib/exportDocument";

export function Settings() {
  const { data, settings, updateSettings, exportData, importData } = useData();
  const fileRef = useRef<HTMLInputElement>(null);
  const [importMsg, setImportMsg] = useState<string>("");
  const now = new Date();
  const [exportYear, setExportYear] = useState(now.getFullYear());
  const [exportMonth, setExportMonth] = useState(now.getMonth() + 1);
  const [exportBusy, setExportBusy] = useState<"pdf" | "word" | null>(null);
  const [goalDraft, setGoalDraft] = useState<{ label: string; target: string; cadence: GoalCadence; mode: GoalMode }>({
    label: "",
    target: "",
    cadence: "week",
    mode: "maintain",
  });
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

  const addManualGoal = () => {
    if (!goalDraft.label.trim()) return;
    const goal: TrackingGoal = { id: cryptoId(), ...goalDraft, label: goalDraft.label.trim(), target: goalDraft.target.trim() || "takip" };
    updateSettings({ trackingGoals: [...settings.trackingGoals, goal] });
    setGoalDraft({ label: "", target: "", cadence: "week", mode: "maintain" });
  };

  const removeGoal = (id: string) => updateSettings({ trackingGoals: settings.trackingGoals.filter((g) => g.id !== id) });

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
          <Field label="Profil fotoğrafı" hint="Google / Apple hesabından">
            <Input
              value={profile.avatarUrl}
              readOnly
              className="truncate text-muted"
              placeholder="OAuth ile girişte otomatik gelir"
            />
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
          <Button variant="danger" size="md" onClick={async () => { await supabase.auth.signOut(); }} disabled={profile.loading}>
            Çıkış yap
          </Button>
          {profile.msg && <span className="text-[12px] text-muted">{profile.msg}</span>}
        </div>
      </Card>

      <Card className="p-5">
        <SectionTitle icon={<SlidersHorizontal size={16} />} title="Günlük kotası" />
        <p className="mb-3 text-[12.5px] leading-relaxed text-muted">
          Varsayılan: sabah + gün sonu. Öğlen kotası öğleden sonra çöküşü olanlar için tek metrik (enerji) ekler.
        </p>
        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-canvas2/45 px-4 py-3">
          <input
            type="checkbox"
            checked={settings.middayCheckIn ?? false}
            onChange={(e) => updateSettings({ middayCheckIn: e.target.checked })}
            className="h-4 w-4 rounded border-line accent-accent"
          />
          <span className="text-[13px] text-ink">Öğlen kısa check-in (enerji)</span>
        </label>
      </Card>

      <Card className="p-5">
        <SectionTitle icon={<SlidersHorizontal size={16} />} title="Takip hedefleri" />
        <div className="rounded-2xl border border-line bg-canvas2/45 p-4">
          <div className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-faint">Yeni hedef</div>
          <div className="grid gap-2 md:grid-cols-2">
            <Input value={goalDraft.label} onChange={(e) => setGoalDraft({ ...goalDraft, label: e.target.value })} placeholder="Örn. Derin çalışma" />
            <Input value={goalDraft.target} onChange={(e) => setGoalDraft({ ...goalDraft, target: e.target.value })} placeholder="Örn. günde 90 dk" />
            <Select value={goalDraft.mode} onChange={(e) => setGoalDraft({ ...goalDraft, mode: e.target.value as GoalMode })}>
              <option value="increase">Artır</option>
              <option value="reduce">Azalt</option>
              <option value="maintain">Koru</option>
            </Select>
            <Select value={goalDraft.cadence} onChange={(e) => setGoalDraft({ ...goalDraft, cadence: e.target.value as GoalCadence })}>
              <option value="day">Günlük</option>
              <option value="week">Haftalık</option>
              <option value="month">Aylık</option>
            </Select>
          </div>
          <div className="mt-3 flex justify-end">
            <Button variant="soft" size="md" onClick={addManualGoal}><Plus size={15} /> Hedef ekle</Button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {settings.trackingGoals.map((goal) => (
            <div key={goal.id} className="inline-flex items-center gap-2 rounded-full border border-line bg-panel2 px-3 py-1.5 text-[12px]">
              <span className="font-medium text-ink">{goal.label}</span>
              <span className="text-faint">· {goal.target}</span>
              <span className="text-faint">· {cadenceLabel(goal.cadence)}</span>
              <button onClick={() => removeGoal(goal.id)} className="text-faint hover:text-accent2"><X size={12} /></button>
            </div>
          ))}
        </div>
      </Card>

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

      <p className="px-1 pb-2 text-center text-[11px] text-faint">{APP_NAME} · {APP_TAGLINE} · local-first / portable data</p>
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

function cadenceLabel(cadence: GoalCadence): string {
  return cadence === "day" ? "günlük" : cadence === "week" ? "haftalık" : "aylık";
}

function cryptoId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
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
    if (e.routines.length) lines.push(`- Rutinler: ${e.routines.map((r) => `${r.label}=${r.value ?? "?"}/10`).join(", ")}`);
    if (e.wins) lines.push(`- Somut çıktı: ${e.wins}`);
    if (e.comment) lines.push(`- Değerlendirme: ${e.comment}`);
    if (e.nextDay) lines.push(`- Yarın planı: ${e.nextDay}`);
    lines.push(``);
  }
  return lines.join("\n");
}
