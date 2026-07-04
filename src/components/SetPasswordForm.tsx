import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { MIN_PASSWORD } from "../lib/authAccounts";
import { Button, Field, Input, Spinner } from "./ui";
import { useI18n } from "../lib/i18n/I18nContext";

export function SetPasswordForm({
  password,
  confirm,
  onPasswordChange,
  onConfirmChange,
  error,
  saving,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  password: string;
  confirm: string;
  onPasswordChange: (v: string) => void;
  onConfirmChange: (v: string) => void;
  error?: string;
  saving: boolean;
  submitLabel: string;
  onSubmit: () => void;
  onCancel?: () => void;
}) {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("account.newPassword")}>
          <div className="relative">
            <Input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              placeholder={t("account.minChars", { n: MIN_PASSWORD })}
              autoComplete="new-password"
              disabled={saving}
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
        </Field>
        <Field label={t("account.confirmPassword")}>
          <Input
            type={show ? "text" : "password"}
            value={confirm}
            onChange={(e) => onConfirmChange(e.target.value)}
            placeholder={t("account.samePassword")}
            autoComplete="new-password"
            disabled={saving}
          />
        </Field>
      </div>
      {error && (
        <p className="rounded-xl border border-accent2/20 bg-accent2/10 px-3 py-2 text-[12.5px] text-accent2">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" size="md" onClick={onSubmit} disabled={saving || !password}>
          {saving ? <Spinner /> : submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" size="md" onClick={onCancel} disabled={saving}>
            {t("common.cancel")}
          </Button>
        )}
      </div>
    </div>
  );
}
