import { useEffect, useState } from "react";
import { Shield, X } from "lucide-react";
import {
  authErrorMessage,
  dismissSecurityPrompt,
  getAuthAccountInfo,
  isSecurityPromptDismissed,
  MIN_PASSWORD,
  needsBackupPassword,
  providerLabel,
} from "../lib/authAccounts";
import { supabase } from "../lib/supabase";
import { SetPasswordForm } from "./SetPasswordForm";

export function SecuritySetupPrompt({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [visible, setVisible] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [oauthLabel, setOauthLabel] = useState("Google");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const check = async (user: Awaited<ReturnType<typeof supabase.auth.getUser>>["data"]["user"]) => {
      if (cancelled || !user) return;
      if (!needsBackupPassword(user)) {
        setVisible(false);
        return;
      }
      if (isSecurityPromptDismissed(user.id)) return;
      const info = getAuthAccountInfo(user);
      setUserId(user.id);
      setOauthLabel(info.oauthProviders[0] ? providerLabel(info.oauthProviders[0]) : "Google");
      setVisible(true);
    };

    void supabase.auth.getUser().then(({ data: { user } }) => check(user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      void check(session?.user ?? null);
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const dismiss = () => {
    if (userId) dismissSecurityPrompt(userId);
    setVisible(false);
    setExpanded(false);
    setPassword("");
    setConfirm("");
    setError("");
  };

  const save = async () => {
    if (password.length < MIN_PASSWORD) {
      setError(`Şifre en az ${MIN_PASSWORD} karakter olmalı.`);
      return;
    }
    if (password !== confirm) {
      setError("Şifreler eşleşmiyor.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      dismiss();
    } catch (e) {
      setError(e instanceof Error ? authErrorMessage(e.message) : "Şifre kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-40 px-4 lg:bottom-6">
      <div className="pointer-events-auto mx-auto max-w-xl rounded-2xl border border-line bg-panel/95 p-4 shadow-[0_20px_60px_-24px_rgba(2,8,23,.45)] backdrop-blur-md">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent">
            <Shield size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[13px] font-medium text-ink">Yedek giriş (isteğe bağlı)</p>
              <button
                type="button"
                onClick={dismiss}
                className="shrink-0 rounded-lg p-1 text-faint hover:bg-panel2 hover:text-ink"
                aria-label="Kapat"
              >
                <X size={14} />
              </button>
            </div>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
              {oauthLabel} ile giriş yaptın. <strong className="font-medium text-ink/90">Google şifren Cyllog'a aktarılmaz</strong> — güvenlik için Google kendi penceresinde doğrular. İstersen aynı e-posta için ayrı bir Cyllog şifresi belirleyebilirsin.
            </p>

            {!expanded ? (
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px]">
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className="font-medium text-accent hover:underline"
                >
                  Şifreni belirle
                </button>
                <button type="button" onClick={dismiss} className="text-muted hover:text-ink">
                  Sonra
                </button>
                <button type="button" onClick={onOpenSettings} className="text-faint hover:text-muted">
                  Ayarlar
                </button>
              </div>
            ) : (
              <div className="mt-4 border-t border-line/60 pt-4">
                <SetPasswordForm
                  password={password}
                  confirm={confirm}
                  onPasswordChange={setPassword}
                  onConfirmChange={setConfirm}
                  error={error}
                  saving={saving}
                  submitLabel="Kaydet"
                  onSubmit={() => void save()}
                  onCancel={() => {
                    setExpanded(false);
                    setPassword("");
                    setConfirm("");
                    setError("");
                  }}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
