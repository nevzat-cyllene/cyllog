import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import {
  authErrorMessage,
  authRedirectUrl,
  getAuthAccountInfo,
  MIN_PASSWORD,
  providerLabel,
  type AuthProviderId,
} from "../lib/authAccounts";
import { supabase } from "../lib/supabase";
import { SetPasswordForm } from "./SetPasswordForm";
import { Button, Spinner } from "./ui";

export function AccountSecurity() {
  const [account, setAccount] = useState(() => getAuthAccountInfo(null));
  const [loading, setLoading] = useState(true);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("security") === "1") {
      setShowPasswordForm(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load = async (user: Parameters<typeof getAuthAccountInfo>[0]) => {
      if (cancelled) return;
      setAccount(getAuthAccountInfo(user));
      setLoading(false);
    };

    void supabase.auth.getUser().then(({ data: { user } }) => load(user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      load(session?.user ?? null);
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const setPasswordOnAccount = async () => {
    if (password.length < MIN_PASSWORD) {
      setErr(`Şifre en az ${MIN_PASSWORD} karakter olmalı.`);
      return;
    }
    if (password !== confirm) {
      setErr("Şifreler eşleşmiyor.");
      return;
    }

    try {
      setSaving(true);
      setErr("");
      setMsg("");
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPassword("");
      setConfirm("");
      setShowPasswordForm(false);
      setMsg(account.hasEmailPassword ? "Şifren güncellendi." : "Yedek şifren kaydedildi.");
      const { data: { user } } = await supabase.auth.getUser();
      setAccount(getAuthAccountInfo(user));
    } catch (e) {
      setErr(e instanceof Error ? authErrorMessage(e.message) : "Şifre kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  const sendResetLink = async () => {
    if (!account.email) return;
    try {
      setSendingReset(true);
      setErr("");
      setMsg("");
      const { error } = await supabase.auth.resetPasswordForEmail(account.email, {
        redirectTo: authRedirectUrl(),
      });
      if (error) throw error;
      setMsg("Sıfırlama bağlantısı e-postana gönderildi.");
    } catch (e) {
      setErr(e instanceof Error ? authErrorMessage(e.message) : "Bağlantı gönderilemedi.");
    } finally {
      setSendingReset(false);
    }
  };

  const loginSummary = account.oauthProviders.length
    ? `${account.oauthProviders.map(providerLabel).join(" · ")}${account.hasEmailPassword ? " · Cyllog şifresi" : ""}`
    : account.hasEmailPassword
      ? "E-posta + şifre"
      : "—";

  return (
    <>
      {loading ? (
        <p className="text-[13px] text-muted">Yükleniyor…</p>
      ) : (
        <>
          <p className="mb-3 text-[12.5px] leading-relaxed text-muted">
            Google veya Apple ile giriş yaptıysan o şifre burada saklanmaz. Cyllog için ayrı bir şifre isteğe bağlıdır — unutursan sıfırlama bağlantısı gönderebilirsin.
          </p>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-line bg-panel2 px-3 py-1 text-[12px] text-muted">
              Giriş: <span className="font-medium text-ink">{loginSummary}</span>
            </span>
          </div>

          {!showPasswordForm ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordForm(true);
                  setErr("");
                  setMsg("");
                }}
                className="font-medium text-accent hover:underline"
              >
                {account.hasEmailPassword ? "Şifreyi değiştir" : "Şifreni belirle"}
              </button>
              {account.hasEmailPassword && (
                <Button variant="outline" size="sm" onClick={() => void sendResetLink()} disabled={sendingReset}>
                  {sendingReset ? <Spinner /> : <Mail size={14} />}
                  Şifremi unuttum
                </Button>
              )}
            </div>
          ) : (
            <SetPasswordForm
              password={password}
              confirm={confirm}
              onPasswordChange={setPassword}
              onConfirmChange={setConfirm}
              error={err}
              saving={saving}
              submitLabel={account.hasEmailPassword ? "Şifreyi kaydet" : "Şifreyi belirle"}
              onSubmit={() => void setPasswordOnAccount()}
              onCancel={() => {
                setShowPasswordForm(false);
                setPassword("");
                setConfirm("");
                setErr("");
              }}
            />
          )}

          {msg && !showPasswordForm && <p className="mt-3 text-[12px] text-good">{msg}</p>}
          {err && !showPasswordForm && <p className="mt-3 text-[12px] text-accent2">{err}</p>}
        </>
      )}
    </>
  );
}

export function ProviderChip({ provider }: { provider: AuthProviderId }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] font-medium text-ink">
      {providerLabel(provider)}
    </span>
  );
}
