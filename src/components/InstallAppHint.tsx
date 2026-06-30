import { useCallback, useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { cn } from "../utils/cn";
import {
  type BeforeInstallPromptEvent,
  isIOS,
  isMobileDevice,
  isStandalone,
  PWA_DISMISS_KEY,
} from "../lib/pwa";

export function InstallAppHint({ className }: { className?: string }) {
  const [visible, setVisible] = useState(false);
  const [prompt, setPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (!isMobileDevice() || isStandalone()) return;
    if (localStorage.getItem(PWA_DISMISS_KEY)) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", onPrompt);

    if (isIOS()) {
      const t = window.setTimeout(() => setVisible(true), 1200);
      return () => {
        window.clearTimeout(t);
        window.removeEventListener("beforeinstallprompt", onPrompt);
      };
    }

    const t = window.setTimeout(() => setVisible(true), 2500);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("beforeinstallprompt", onPrompt);
    };
  }, []);

  const dismiss = useCallback(() => {
    localStorage.setItem(PWA_DISMISS_KEY, "1");
    setVisible(false);
  }, []);

  const install = useCallback(async () => {
    if (!prompt) return;
    setInstalling(true);
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } finally {
      setPrompt(null);
      setInstalling(false);
      setVisible(false);
    }
  }, [prompt]);

  if (!visible) return null;

  const ios = isIOS();
  const canNativeInstall = Boolean(prompt);

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border border-accent/20 bg-panel/95 p-4 shadow-soft backdrop-blur-sm",
        className
      )}
    >
      <button
        type="button"
        onClick={dismiss}
        className="absolute right-3 top-3 rounded-lg p-1 text-faint transition-colors hover:bg-canvas2 hover:text-ink"
        aria-label="Kapat"
      >
        <X size={16} />
      </button>

      <div className="flex items-start gap-3 pr-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-accent/20 bg-accent/10 text-accent">
          {ios ? <Share size={20} /> : <Download size={20} />}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink">Cyllog&apos;u ana ekrana ekle</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            {ios ? (
              <>
                Safari&apos;de <strong className="text-ink">Paylaş</strong> düğmesine, ardından{" "}
                <strong className="text-ink">Ana Ekrana Ekle</strong> seçeneğine dokunun.
              </>
            ) : canNativeInstall ? (
              "Uygulama gibi tam ekran açılır; tarayıcı çubuğu görünmez."
            ) : (
              <>
                Chrome menüsünden (<strong className="text-ink">⋮</strong>){" "}
                <strong className="text-ink">Ana ekrana ekle</strong> veya{" "}
                <strong className="text-ink">Uygulamayı yükle</strong> seçin.
              </>
            )}
          </p>
        </div>
      </div>

      {canNativeInstall && (
        <button
          type="button"
          onClick={install}
          disabled={installing}
          className="mt-3 w-full rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {installing ? "Yükleniyor…" : "Uygulamayı yükle"}
        </button>
      )}
    </div>
  );
}
