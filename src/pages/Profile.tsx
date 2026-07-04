import { useEffect, useRef, useState } from "react";
import { Shield, User } from "lucide-react";
import { useData } from "../lib/storage";
import { Button, Card, Field, Input, Spinner } from "../components/ui";
import { supabase } from "../lib/supabase";
import { parseUserProfile, syncOAuthProfileToSettings } from "../lib/userProfile";
import { useI18n } from "../lib/i18n/I18nContext";

export function Profile({ onOpenAccount }: { onOpenAccount: () => void }) {
  const { settings, updateSettings } = useData();
  const { t } = useI18n();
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
    setProfile((p) => ({ ...p, saving: false, msg: t("profile.saved") }));
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Card className="p-5 sm:p-6">
        <div className="text-[12px] font-semibold uppercase tracking-[0.16em] text-faint">{t("profile.title")}</div>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">{t("profile.identity")}</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">{t("profile.hint")}</p>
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
              {profile.loading ? t("profile.loading") : profile.email}
            </p>
          </div>
        </div>

        <div className="grid gap-4">
          <Field label={t("profile.email")} hint={t("profile.emailHint")}>
            <Input
              value={profile.loading ? t("profile.loading") : profile.email}
              readOnly
              className="text-muted"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("profile.firstName")}>
              <Input
                value={profile.firstName}
                onChange={(e) => setProfile((p) => ({ ...p, firstName: e.target.value }))}
                placeholder="Ali"
              />
            </Field>
            <Field label={t("profile.lastName")}>
              <Input
                value={profile.lastName}
                onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))}
                placeholder="Yılmaz"
              />
            </Field>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button variant="primary" size="md" onClick={saveProfile} disabled={profile.loading || profile.saving}>
            {profile.saving ? <Spinner /> : <User size={15} />} {t("profile.save")}
          </Button>
          {profile.msg && <span className="text-[12px] text-muted">{profile.msg}</span>}
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Shield size={16} className="text-accent" /> {t("profile.accountTitle")}
            </h3>
            <p className="mt-1 text-[12.5px] text-muted">{t("profile.accountHint")}</p>
          </div>
          <Button variant="soft" size="md" onClick={onOpenAccount}>
            {t("profile.goAccount")}
          </Button>
        </div>
      </Card>
    </div>
  );
}
