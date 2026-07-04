import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { authErrorMessage, clearAuthCallbackUrl, MIN_PASSWORD } from "../lib/authAccounts";
import { supabase } from "../lib/supabase";
import { Button, Input } from "./ui";
import { useI18n } from "../lib/i18n/I18nContext";

export function PasswordRecovery({ onComplete }: { onComplete: () => void }) {
  const { t } = useI18n();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < MIN_PASSWORD) {
      setError(t("account.errMinLength", { n: MIN_PASSWORD }));
      return;
    }
    if (password !== confirm) {
      setError(t("account.errMismatch"));
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      clearAuthCallbackUrl();
      onComplete();
    } catch (e) {
      setError(e instanceof Error ? authErrorMessage(e.message) : t("account.errSave"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(720px_420px_at_50%_20%,rgba(96,165,250,0.14),transparent_62%)]" />
      <div className="relative w-full max-w-[400px] rounded-3xl border border-line bg-panel p-8 shadow-soft animate-splash-in">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-accent">
            <Lock size={18} />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">{t("account.recoveryTitle")}</h2>
            <p className="text-[13px] text-muted">{t("account.recoveryHint")}</p>
          </div>
        </div>

        <form className="space-y-4" onSubmit={submit}>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-muted">{t("account.newPassword")}</label>
            <div className="relative">
              <Input
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("account.minChars", { n: MIN_PASSWORD })}
                autoComplete="new-password"
                disabled={loading}
                className="pr-10"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                aria-label={show ? t("account.hidePassword") : t("account.showPassword")}
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-muted">{t("account.confirmPassword")}</label>
            <Input
              type={show ? "text" : "password"}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder={t("account.samePassword")}
              autoComplete="new-password"
              disabled={loading}
            />
          </div>
          {error && (
            <div className="rounded-xl border border-accent2/20 bg-accent2/10 p-3 text-[13px] leading-relaxed text-accent2">
              {error}
            </div>
          )}
          <Button type="submit" variant="primary" className="h-12 w-full" disabled={loading}>
            {loading ? t("account.saving") : t("account.saveAndContinue")}
          </Button>
        </form>
      </div>
    </div>
  );
}
