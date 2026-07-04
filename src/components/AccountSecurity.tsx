import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Mail, Shield, User } from "lucide-react";
import {
  authErrorMessage,
  authRedirectUrl,
  getAuthAccountInfo,
  MIN_PASSWORD,
  providerLabel,
  type AuthProviderId,
} from "../lib/authAccounts";
import { supabase } from "../lib/supabase";
import { parseUserProfile, type ParsedUserProfile } from "../lib/userProfile";
import { useData } from "../lib/storage";
import { SetPasswordForm } from "./SetPasswordForm";
import { Button, Spinner } from "./ui";
import { useI18n } from "../lib/i18n/I18nContext";

type Panel = "idle" | "addPassword" | "changePassword";

const EMPTY_PROFILE: ParsedUserProfile = {
  email: "",
  firstName: "",
  lastName: "",
  fullName: "",
  avatarUrl: "",
};

export function AccountSecurity() {
  const { t } = useI18n();
  const { settings } = useData();
  const [account, setAccount] = useState(() => getAuthAccountInfo(null));
  const [profile, setProfile] = useState<ParsedUserProfile>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [panel, setPanel] = useState<Panel>("idle");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [msg, setMsg] = useState<{ kind: "plain"; text: string } | { kind: "reset"; email: string } | null>(
    null
  );
  const [err, setErr] = useState("");

  useEffect(() => {
    let cancelled = false;
    const load = async (user: Parameters<typeof getAuthAccountInfo>[0]) => {
      if (cancelled) return;
      setAccount(getAuthAccountInfo(user));
      setProfile(parseUserProfile(user));
      setLoading(false);
    };

    void supabase.auth.getUser().then(({ data: { user } }) => load(user));
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      load(session?.user ?? null);
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const displayName =
    profile.fullName ||
    [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
    settings.name.trim() ||
    t("account.unnamed");
  const avatarUrl = profile.avatarUrl || settings.avatarUrl || "";
  const email = profile.email || account.email;

  const closePanel = () => {
    setPanel("idle");
    setPassword("");
    setConfirm("");
    setErr("");
  };

  const setPasswordOnAccount = async () => {
    if (password.length < MIN_PASSWORD) {
      setErr(t("account.errMinLength", { n: MIN_PASSWORD }));
      return;
    }
    if (password !== confirm) {
      setErr(t("account.errMismatch"));
      return;
    }

    try {
      setSaving(true);
      setErr("");
      setMsg(null);
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      setConfirm("");
      setPanel("idle");
      setMsg({
        kind: "plain",
        text: account.hasEmailPassword ? t("account.msgUpdated") : t("account.msgAdded"),
      });
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setAccount(getAuthAccountInfo(user));
    } catch (e) {
      setErr(e instanceof Error ? authErrorMessage(e.message) : t("account.errSave"));
    } finally {
      setSaving(false);
    }
  };

  const sendResetLink = async () => {
    if (!account.email) {
      setErr(t("account.errNoEmail"));
      return;
    }
    try {
      setSendingReset(true);
      setErr("");
      setMsg(null);
      closePanel();
      const { error } = await supabase.auth.resetPasswordForEmail(account.email, {
        redirectTo: authRedirectUrl(),
      });
      if (error) throw error;
      setMsg({ kind: "reset", email: account.email });
    } catch (e) {
      setErr(e instanceof Error ? authErrorMessage(e.message) : t("account.errReset"));
    } finally {
      setSendingReset(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-[13px] text-muted">
        <Spinner /> {t("common.loading")}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-[12.5px] leading-relaxed text-muted">{t("account.intro")}</p>

      {/* Identity — market standard (Google / Apple / Notion account panels) */}
      <div className="flex items-center gap-4 rounded-2xl border border-line/70 bg-panel2/40 px-4 py-3.5">
        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-line bg-canvas2">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt=""
              className="h-full w-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-faint">
              <User size={26} strokeWidth={1.5} />
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-tight text-ink">{displayName}</p>
          {email && (
            <p className="mt-0.5 truncate text-[13px]">
              <a href={`mailto:${email}`} className="font-medium text-accent hover:underline">
                {email}
              </a>
            </p>
          )}
          {(profile.firstName || profile.lastName) && (
            <p className="mt-1 text-[12px] text-faint">
              {t("account.nameLine", {
                first: profile.firstName || "—",
                last: profile.lastName || "—",
              })}
            </p>
          )}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
          {t("account.signInMethods")}
        </p>
        <div className="space-y-2">
          {account.oauthProviders.map((provider) => (
            <SignInMethodRow
              key={provider}
              label={providerLabel(provider)}
              status={t("account.statusLinked")}
              connected
            />
          ))}
          <SignInMethodRow
            label={t("account.emailPassword")}
            status={account.hasEmailPassword ? t("account.statusActive") : t("account.statusNotAdded")}
            connected={account.hasEmailPassword}
          />
        </div>
      </div>

      {/* Default: actions only — no password fields */}
      {panel === "idle" && (
        <div className="rounded-2xl border border-line/70 bg-canvas2/40 p-4">
          <div className="flex items-start gap-3">
            <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-panel2 text-accent">
              <Shield size={16} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-ink">
                {account.hasEmailPassword ? t("account.passwordTitle") : t("account.addPasswordTitle")}
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
                {account.hasEmailPassword ? t("account.passwordHint") : t("account.addPasswordHint")}
              </p>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {account.hasEmailPassword ? (
                  <>
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full sm:w-auto"
                      onClick={() => void sendResetLink()}
                      disabled={sendingReset || !account.email}
                    >
                      {sendingReset ? <Spinner /> : <Mail size={15} />}
                      {t("account.sendResetLink")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="md"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        setPanel("changePassword");
                        setMsg(null);
                        setErr("");
                      }}
                    >
                      <KeyRound size={15} />
                      {t("account.changeHere")}
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="primary"
                      size="md"
                      className="w-full sm:w-auto"
                      onClick={() => {
                        setPanel("addPassword");
                        setMsg(null);
                        setErr("");
                      }}
                    >
                      <KeyRound size={15} />
                      {t("account.createPassword")}
                    </Button>
                    {account.email && (
                      <Button
                        variant="outline"
                        size="md"
                        className="w-full sm:w-auto"
                        onClick={() => void sendResetLink()}
                        disabled={sendingReset}
                      >
                        {sendingReset ? <Spinner /> : <Mail size={15} />}
                        {t("account.sendSetupLink")}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit expand only */}
      {(panel === "addPassword" || panel === "changePassword") && (
        <div className="rounded-2xl border border-accent/20 bg-accent/5 p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div>
              <div className="text-[13px] font-semibold text-ink">
                {panel === "changePassword" ? t("account.changeHereTitle") : t("account.createPasswordTitle")}
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                {panel === "changePassword" ? t("account.changeHereHint") : t("account.createPasswordFormHint")}
              </p>
            </div>
          </div>
          <SetPasswordForm
            password={password}
            confirm={confirm}
            onPasswordChange={setPassword}
            onConfirmChange={setConfirm}
            error={err}
            saving={saving}
            submitLabel={
              panel === "changePassword" ? t("account.savePassword") : t("account.addPasswordSubmit")
            }
            onSubmit={() => void setPasswordOnAccount()}
            onCancel={closePanel}
          />
        </div>
      )}

      {msg?.kind === "plain" && (
        <p className="rounded-xl border border-good/25 bg-good/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
          {msg.text}
        </p>
      )}
      {msg?.kind === "reset" && (
        <p className="rounded-xl border border-good/25 bg-good/10 px-3 py-2.5 text-[12.5px] leading-relaxed text-ink">
          {t("account.msgResetSentPrefix")}{" "}
          <a
            href={`mailto:${msg.email}`}
            className="font-semibold text-accent underline-offset-2 hover:underline"
          >
            {msg.email}
          </a>{" "}
          {t("account.msgResetSentSuffix")}
        </p>
      )}
      {err && panel === "idle" && (
        <p className="rounded-xl border border-accent2/20 bg-accent2/10 px-3 py-2.5 text-[12.5px] text-accent2">
          {err}
        </p>
      )}
    </div>
  );
}

function SignInMethodRow({
  label,
  status,
  connected,
}: {
  label: string;
  status: string;
  connected: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-line/70 bg-panel2/40 px-3.5 py-3">
      <span className="text-[13px] font-medium text-ink">{label}</span>
      <span
        className={`inline-flex items-center gap-1 text-[12px] ${
          connected ? "text-good" : "text-muted"
        }`}
      >
        {connected && <CheckCircle2 size={13} />}
        {status}
      </span>
    </div>
  );
}

export function ProviderChip({ provider }: { provider: AuthProviderId }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] font-medium text-ink">
      {providerLabel(provider)}
    </span>
  );
}
