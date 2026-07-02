import { useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { Button, Input } from "./ui";
import { ParticleField } from "./ParticleField";
import { ArrowLeft, Lock, Mail } from "lucide-react";

type AuthView = "providers" | "email" | "email-sent";
type EmailMode = "magic" | "password";

function authRedirectUrl(): string {
  return window.location.origin;
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden>
      <path fill="#EA4335" d="M12 11.2v3.6h5.1c-.2 1.2-1.6 3.5-5.1 3.5-3.1 0-5.6-2.5-5.6-5.6S8.9 7.1 12 7.1c1.8 0 3 .8 3.7 1.4l2.5-2.4C16.9 4.8 14.6 4 12 4 7.6 4 4 7.6 4 12s3.6 8 8 8c4.6 0 7.7-3.2 7.7-7.8 0-.5 0-.9-.1-1.2H12z" />
    </svg>
  );
}

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M16.7 13.3c-.03-2.9 2.4-4.3 2.5-4.4-1.4-2-3.5-2.3-4.3-2.3-1.8-.2-3.6 1.1-4.5 1.1-.9 0-2.4-1-3.9-1-2 0-3.9 1.2-4.9 3-2.1 3.6-.5 9 1.5 12 1 1.5 2.2 3.1 3.8 3.1 1.5-.1 2.1-1 3.9-1s2.3 1 3.9.9c1.6-.1 2.6-1.5 3.6-3 1.1-1.7 1.6-3.3 1.6-3.4-.1 0-3.1-1.2-3.1-4.9zM14.9 4.8c.8-1 1.4-2.3 1.2-3.7-1.2.1-2.6.8-3.4 1.8-.8.9-1.4 2.2-1.2 3.6 1.3.1 2.6-.6 3.4-1.7z" />
    </svg>
  );
}

export function Auth({ onAuthSuccess }: { onAuthSuccess: () => void }) {
  const [view, setView] = useState<AuthView>("providers");
  const [emailMode, setEmailMode] = useState<EmailMode>("magic");
  const [registering, setRegistering] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "apple" | null>(null);
  const [loading, setLoading] = useState(false);

  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const showApple = useMemo(() => {
    if (typeof navigator === "undefined") return true;
    const ua = navigator.userAgent;
    return /iPhone|iPad|iPod|Macintosh|Mac OS X/.test(ua);
  }, []);

  const resetErrors = () => setError(null);

  const signInWithOAuth = async (provider: "google" | "apple") => {
    try {
      setOauthLoading(provider);
      resetErrors();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: authRedirectUrl() },
      });
      if (oauthError) throw oauthError;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : `${provider === "google" ? "Google" : "Apple"} ile giriş şu an kullanılamıyor.`
      );
      setOauthLoading(null);
    }
  };

  const sendMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("E-posta adresini yaz.");
      return;
    }

    try {
      setLoading(true);
      resetErrors();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: authRedirectUrl(),
          shouldCreateUser: true,
        },
      });
      if (otpError) throw otpError;
      setView("email-sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Bağlantı gönderilemedi.");
    } finally {
      setLoading(false);
    }
  };

  const signInWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError("E-posta ve şifre gerekli.");
      return;
    }
    if (registering && (!name.trim() || !surname.trim())) {
      setError("Ad ve soyad gerekli.");
      return;
    }

    try {
      setLoading(true);
      resetErrors();

      if (registering) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              first_name: name.trim(),
              last_name: surname.trim(),
            },
            emailRedirectTo: authRedirectUrl(),
          },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          onAuthSuccess();
          return;
        }
        setView("email-sent");
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      onAuthSuccess();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Giriş yapılamadı.";
      if (message.includes("Email not confirmed")) {
        setError("E-postanı doğrulaman gerekiyor. Gelen kutunu veya spam klasörünü kontrol et.");
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  };

  const sendPasswordReset = async () => {
    if (!email.trim()) {
      setError("Önce e-posta adresini yaz.");
      return;
    }
    try {
      setLoading(true);
      resetErrors();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: authRedirectUrl(),
      });
      if (resetError) throw resetError;
      setView("email-sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sıfırlama bağlantısı gönderilemedi.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink selection:bg-accent/30">
      <div className="relative hidden w-[45%] flex-col justify-between overflow-hidden border-r border-line/40 bg-panel lg:flex">
        <ParticleField className="opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(96,165,250,.04),transparent_50%),linear-gradient(180deg,rgba(255,255,255,.01),transparent_30%)]" />

        <div className="relative z-10 p-12">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-lg font-bold text-accent shadow-[0_0_20px_rgba(96,165,250,.2)]">
              C
            </span>
            <span className="font-display text-2xl font-semibold tracking-tight">Cyllog</span>
          </div>
        </div>

        <div className="relative z-10 p-12 pb-20">
          <h1 className="max-w-md font-display text-4xl font-semibold leading-[1.1] tracking-tight">
            Günlüğün ve projelerin
            <br />
            <span className="text-faint">tek güvenli yerde.</span>
          </h1>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-muted">
            Rutinlerini kaydet, projelerini ilerlet. Verilerin hesabına bağlı ve şifreli bağlantıyla korunur — sadece sen erişirsin.
          </p>
        </div>
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[400px]">
          {view === "email-sent" && (
            <div className="flex animate-in slide-in-from-bottom-4 flex-col items-center space-y-6 rounded-3xl border border-line bg-panel p-8 text-center shadow-soft duration-500 sm:p-10">
              <div className="grid h-16 w-16 place-items-center rounded-full bg-accent/10 text-accent">
                <Mail size={28} />
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">E-postanı kontrol et</h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  <strong className="text-ink">{email}</strong> adresine tek tıkla giriş bağlantısı gönderdik.
                </p>
              </div>
              <Button variant="outline" className="w-full" onClick={() => setView("providers")}>
                Geri dön
              </Button>
            </div>
          )}

          {view === "providers" && (
            <div className="animate-in fade-in duration-500">
              <div className="mb-8 text-center lg:text-left">
                <div className="mb-6 flex items-center justify-center gap-2.5 lg:hidden">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent/10 text-base font-bold text-accent">C</span>
                  <span className="font-display text-xl font-semibold">Cyllog</span>
                </div>
                <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Hoş geldin</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">
                  Bir dakikada başla. Hesabın yoksa otomatik oluşturulur.
                </p>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={!!oauthLoading}
                  onClick={() => void signInWithOAuth("google")}
                  className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-panel px-4 text-[14px] font-medium text-ink transition-colors hover:bg-panel2 disabled:opacity-60"
                >
                  <GoogleIcon className="h-5 w-5" />
                  {oauthLoading === "google" ? "Google'a yönlendiriliyor…" : "Google ile devam et"}
                </button>

                {showApple && (
                  <button
                    type="button"
                    disabled={!!oauthLoading}
                    onClick={() => void signInWithOAuth("apple")}
                    className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-line bg-ink px-4 text-[14px] font-medium text-canvas transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <AppleIcon className="h-5 w-5" />
                    {oauthLoading === "apple" ? "Apple'a yönlendiriliyor…" : "Apple ile devam et"}
                  </button>
                )}

                <div className="relative py-2">
                  <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
                  <p className="relative mx-auto w-fit bg-canvas px-3 text-[12px] text-faint">veya</p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-12 w-full text-[14px]"
                  onClick={() => {
                    resetErrors();
                    setEmailMode("magic");
                    setRegistering(false);
                    setView("email");
                  }}
                >
                  <Mail size={16} />
                  E-posta ile devam et
                </Button>
              </div>

              {error && (
                <div className="mt-4 rounded-xl border border-accent2/20 bg-accent2/10 p-3 text-[13px] leading-relaxed text-accent2">
                  {error}
                </div>
              )}

              <p className="mt-8 flex items-start justify-center gap-2 text-center text-[12px] leading-relaxed text-faint lg:justify-start">
                <Lock size={14} className="mt-0.5 shrink-0" />
                Girişin uçtan uca şifreli. Günlük ve proje verilerin yalnızca senin hesabına bağlıdır.
              </p>
            </div>
          )}

          {view === "email" && (
            <div className="animate-in fade-in duration-300">
              <button
                type="button"
                onClick={() => {
                  resetErrors();
                  setView("providers");
                }}
                className="mb-6 flex items-center gap-1.5 text-[13px] font-medium text-muted hover:text-ink"
              >
                <ArrowLeft size={14} />
                Geri
              </button>

              <div className="mb-6">
                <h2 className="text-2xl font-semibold tracking-tight">
                  {emailMode === "magic" ? "E-posta ile giriş" : registering ? "Hesap oluştur" : "Şifre ile giriş"}
                </h2>
                <p className="mt-2 text-[14px] text-muted">
                  {emailMode === "magic"
                    ? "Sana tek kullanımlık bir giriş bağlantısı göndeririz — şifre gerekmez."
                    : registering
                      ? "E-posta ve şifre ile kayıt ol."
                      : "Kayıtlı hesabınla giriş yap."}
                </p>
              </div>

              <form className="space-y-4" onSubmit={emailMode === "magic" ? sendMagicLink : signInWithPassword}>
                {emailMode === "password" && registering && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-muted">Ad</label>
                      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Adın" disabled={loading} />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-muted">Soyad</label>
                      <Input value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Soyadın" disabled={loading} />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-muted">E-posta</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ornek@email.com"
                    autoComplete="email"
                    disabled={loading}
                  />
                </div>

                {emailMode === "password" && (
                  <div>
                    <label className="mb-1.5 block text-[13px] font-medium text-muted">Şifre</label>
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="En az 6 karakter"
                      autoComplete={registering ? "new-password" : "current-password"}
                      disabled={loading}
                    />
                  </div>
                )}

                {error && (
                  <div className="rounded-xl border border-accent2/20 bg-accent2/10 p-3 text-[13px] leading-relaxed text-accent2">
                    {error}
                  </div>
                )}

                <Button type="submit" variant="primary" className="h-12 w-full text-[15px]" disabled={loading}>
                  {loading
                    ? "Gönderiliyor…"
                    : emailMode === "magic"
                      ? "Giriş bağlantısı gönder"
                      : registering
                        ? "Hesap oluştur"
                        : "Giriş yap"}
                </Button>
              </form>

              <div className="mt-6 space-y-3 text-center text-[13px]">
                {emailMode === "magic" ? (
                  <button
                    type="button"
                    className="text-muted hover:text-ink"
                    onClick={() => {
                      resetErrors();
                      setEmailMode("password");
                      setRegistering(false);
                    }}
                  >
                    Şifre ile giriş yap
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="block w-full text-muted hover:text-ink"
                      onClick={() => {
                        resetErrors();
                        setEmailMode("magic");
                      }}
                    >
                      Şifresiz giriş bağlantısı kullan
                    </button>
                    <button
                      type="button"
                      className="text-muted hover:text-ink"
                      onClick={() => {
                        resetErrors();
                        setRegistering((v) => !v);
                      }}
                    >
                      {registering ? "Zaten hesabın var mı? Giriş yap" : "Hesap oluştur"}
                    </button>
                    {!registering && (
                      <button
                        type="button"
                        className="text-faint hover:text-ink"
                        onClick={() => void sendPasswordReset()}
                      >
                        Şifremi unuttum
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
