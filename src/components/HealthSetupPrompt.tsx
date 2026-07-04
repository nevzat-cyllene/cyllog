import { useEffect, useState } from "react";
import { HeartPulse, X } from "lucide-react";
import { useI18n } from "../lib/i18n/I18nContext";

const DISMISS_KEY = "cyllog_health_prompt_dismissed";

export function isHealthPromptDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissHealthPrompt(): void {
  try {
    localStorage.setItem(DISMISS_KEY, "1");
  } catch {
    /* ignore */
  }
}

export function HealthSetupPrompt({
  hasHealthProfile,
  onOpenSettings,
}: {
  hasHealthProfile: boolean;
  onOpenSettings: () => void;
}) {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (hasHealthProfile) {
      setVisible(false);
      return;
    }
    if (isHealthPromptDismissed()) {
      setVisible(false);
      return;
    }
    setVisible(true);
  }, [hasHealthProfile]);

  if (!visible) return null;

  return (
    <div className="rounded-2xl border border-violet/20 bg-violet/5 px-4 py-3 sm:px-5">
      <div className="flex items-start gap-3">
        <HeartPulse size={18} className="mt-0.5 shrink-0 text-violet" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-medium text-ink">{t("health.missingTitle")}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">{t("health.missingText")}</p>
          <button
            type="button"
            onClick={onOpenSettings}
            className="mt-2 text-[12px] font-semibold text-violet hover:underline"
          >
            {t("health.goProfile")}
          </button>
        </div>
        <button
          type="button"
          className="shrink-0 text-faint hover:text-ink"
          aria-label={t("common.close")}
          onClick={() => {
            dismissHealthPrompt();
            setVisible(false);
          }}
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
