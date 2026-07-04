import { useEffect, useRef, useState } from "react";
import { Shield, User } from "lucide-react";
import { useData } from "../lib/storage";
import { Button, Card, Field, Input, Spinner } from "../components/ui";
import { supabase } from "../lib/supabase";
import { parseUserProfile, syncOAuthProfileToSettings } from "../lib/userProfile";

export function Profile({ onOpenAccount }: { onOpenAccount: () => void }) {
  const { settings, updateSettings } = useData();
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
    <div className="mx-auto max-w-xl space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">Profil</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Kimlik</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          Adın ve görünür kimliğin. Giriş yöntemi ve şifre için Hesap bölümünü kullan.
        </p>
      </Card>

      <Card className="p-5">
        <div className="mb-5 flex items-center gap-4">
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
            <p className="text-[14px] font-medium text-ink">
              {[profile.firstName, profile.lastName].filter(Boolean).join(" ") || "Ad soyad"}
            </p>
            <p className="truncate text-[12px] text-muted">
              {profile.loading ? "Yükleniyor…" : profile.email}
            </p>
          </div>
        </div>

        <div className="grid gap-4">
          <Field label="E-posta" hint="giriş hesabı — değiştirilemez">
            <Input
              value={profile.loading ? "Yükleniyor…" : profile.email}
              readOnly
              className="text-muted"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="primary" size="md" onClick={saveProfile} disabled={profile.loading || profile.saving}>
            {profile.saving ? <Spinner /> : <User size={15} />} Profili kaydet
          </Button>
          {profile.msg && <span className="text-[12px] text-muted">{profile.msg}</span>}
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Shield size={16} className="text-accent" /> Hesap ve giriş
            </h3>
            <p className="mt-1 text-[12.5px] text-muted">
              OAuth bağlantıları, isteğe bağlı e-posta şifresi ve güvenlik.
            </p>
          </div>
          <Button variant="soft" size="md" onClick={onOpenAccount}>
            Hesaba git
          </Button>
        </div>
      </Card>
    </div>
  );
}
