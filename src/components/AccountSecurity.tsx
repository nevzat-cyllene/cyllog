import { useEffect, useState } from "react";
import { KeyRound, Mail, Shield } from "lucide-react";
import {
  authErrorMessage,
  authRedirectUrl,
  getAuthAccountInfo,
  MIN_PASSWORD,
  providerLabel,
  type AuthProviderId,
} from "../lib/authAccounts";
import { supabase } from "../lib/supabase";
import { Button, Field, Input, Spinner } from "./ui";

export function AccountSecurity() {
  const [account, setAccount] = useState(() => getAuthAccountInfo(null));
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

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
      setMsg(
        account.hasEmailPassword
          ? "Şifren güncellendi."
          : "E-posta şifren belirlendi. Artık Google ile birlikte e-posta + şifre ile de giriş yapabilirsin."
      );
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

  return (
    <div className="rounded-2xl border border-line bg-canvas2/35 p-4">
      <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-ink">
        <Shield size={15} className="text-accent" />
        Giriş ve güvenlik
      </div>

      {loading ? (
        <p className="text-[13px] text-muted">Yükleniyor…</p>
      ) : (
        <>
          <p className="mb-3 text-[12.5px] leading-relaxed text-muted">
            Aynı e-posta adresiyle birden fazla giriş yöntemi kullanabilirsin. Google ile başladıysan buradan e-posta şifresi ekleyerek ikisini birleştirirsin.
          </p>

          <div className="mb-4 flex flex-wrap gap-2">
            {account.providers.length ? (
              account.providers.map((p) => <ProviderChip key={p} provider={p} />)
            ) : (
              <span className="text-[12px] text-faint">Bağlı giriş yöntemi yok</span>
            )}
          </div>

          {!account.hasEmailPassword && account.oauthProviders.length > 0 && (
            <p className="mb-3 rounded-xl border border-line bg-panel2/60 px-3 py-2.5 text-[12.5px] leading-relaxed text-muted">
              {providerLabel(account.oauthProviders[0])} ile giriş yapıyorsun. Aşağıdan şifre belirlersen aynı e-posta ile klasik giriş de açılır.
            </p>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={account.hasEmailPassword ? "Yeni şifre" : "E-posta şifresi belirle"}>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={`En az ${MIN_PASSWORD} karakter`}
                autoComplete="new-password"
              />
            </Field>
            <Field label="Şifre tekrar">
              <Input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Tekrar yaz"
                autoComplete="new-password"
              />
            </Field>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button variant="soft" size="md" onClick={() => void setPasswordOnAccount()} disabled={saving || !password}>
              {saving ? <Spinner /> : <KeyRound size={15} />}
              {account.hasEmailPassword ? "Şifreyi güncelle" : "E-posta şifresi ekle"}
            </Button>
            {account.hasEmailPassword && (
              <Button variant="outline" size="md" onClick={() => void sendResetLink()} disabled={sendingReset}>
                {sendingReset ? <Spinner /> : <Mail size={15} />}
                Sıfırlama bağlantısı gönder
              </Button>
            )}
          </div>

          {msg && <p className="mt-3 text-[12px] text-good">{msg}</p>}
          {err && <p className="mt-3 text-[12px] text-accent2">{err}</p>}
        </>
      )}
    </div>
  );
}

function ProviderChip({ provider }: { provider: AuthProviderId }) {
  return (
    <span className="inline-flex items-center rounded-full border border-line bg-panel2 px-2.5 py-1 text-[11px] font-medium text-ink">
      {providerLabel(provider)}
    </span>
  );
}
