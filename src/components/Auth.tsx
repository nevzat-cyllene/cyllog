import { useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { authErrorMessage, authRedirectUrl, MIN_PASSWORD } from "../lib/authAccounts";
import { Button, Input } from "./ui";
import { ParticleField } from "./ParticleField";
import { ArrowLeft, Eye, EyeOff, Lock, Mail } from "lucide-react";

type AuthView = "providers" | "forgot-password" | "email-sent" | "reset-password";
type EmailSentReason = "magic" | "signup" | "reset";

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
  const [emailSentReason, setEmailSentReason] = useState<EmailSentReason>("magic");
  const [registering, setRegistering] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "apple" | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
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

  const sendMagicLink = async () => {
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
      setEmailSentReason("magic");
      setView("email-sent");
    } catch (e) {
      setError(e instanceof Error ? authErrorMessage(e.message) : "Bağlantı gönderilemedi.");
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
    if (registering && password.length < MIN_PASSWORD) {
      setError(`Şifre en az ${MIN_PASSWORD} karakter olmalı.`);
      return;
    }
    if (registering && password !== confirmPassword) {
      setError("Şifreler eşleşmiyor.");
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
        setEmailSentReason("signup");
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
      setError(e instanceof Error ? authErrorMessage(e.message) : "Giriş yapılamadı.");
    } finally {
      setLoading(false);
    }
  };

  const sendPasswordReset = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) {
      setError("E-posta adresini yaz.");
      return;
    }
    try {
      setLoading(true);
      resetErrors();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: authRedirectUrl(),
      });
      if (resetError) throw resetError;
      setEmailSentReason("reset");
      setView("email-sent");
    } catch (e) {
      setError(e instanceof Error ? authErrorMessage(e.message) : "Sıfırlama bağlantısı gönderilemedi.");
    } finally {
      setLoading(false);
    }
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < MIN_PASSWORD) {
      setError(`Yeni şifre en az ${MIN_PASSWORD} karakter olmalı.`);
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setError("Şifreler eşleşmiyor.");
      return;
    }
    try {
      setLoading(true);
      resetErrors();
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      onAuthSuccess();
    } catch (e) {
      setError(e instanceof Error ? authErrorMessage(e.message) : "Şifre güncellenemedi.");
    } finally {
      setLoading(false);
    }
  };

  const emailSentCopy =
    emailSentReason === "reset"
      ? {
          title: "Sıfırlama bağlantısı gönderildi",
          body: "Yeni şifre belirlemek için e-postandaki bağlantıya tıkla. Bağlantı tek kullanımlıktır.",
        }
      : emailSentReason === "signup"
        ? {
            title: "E-postanı doğrula",
            body: "Hesabını aktifleştirmek için e-postandaki bağlantıya tıkla. Ardından e-posta ve şifrenle giriş yapabilirsin.",
          }
        : {
            title: "Giriş bağlantısı gönderildi",
            body: "Tek tıkla giriş için e-postandaki bağlantıya tıkla.",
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
                <h3 className="text-xl font-semibold tracking-tight">{emailSentCopy.title}</h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  <strong className="text-ink">{email}</strong> adresine gönderdik. {emailSentCopy.body}
                </p>
              </div>
              <Button variant="outline" className="w-full" onClick={() => setView("providers")}>
                Giriş ekranına dön
              </Button>
            </div>
          )}

          {view === "forgot-password" && (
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
                Giriş ekranına dön
              </button>
              <div className="mb-6">
                <h2 className="text-2xl font-semibold tracking-tight">Şifremi unuttum</h2>
                <p className="mt-2 text-[14px] leading-relaxed text-muted">
                  Kayıtlı e-posta adresine sıfırlama bağlantısı göndeririz. Google ile giriş yaptıysan önce Google ile giriş yapıp Ayarlar'dan şifre ekleyebilirsin.
                </p>
              </div>
              <form className="space-y-4" onSubmit={sendPasswordReset}>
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
                {error && (
                  <div className="rounded-xl border border-accent2/20 bg-accent2/10 p-3 text-[13px] leading-relaxed text-accent2">
                    {error}
                  </div>
                )}
                <Button type="submit" variant="primary" className="h-12 w-full text-[15px]" disabled={loading}>
                  {loading ? "Gönderiliyor…" : "Sıfırlama bağlantısı gönder"}
                </Button>
              </form>
            </div>
          )}

          {view === "reset-password" && (
            <div className="animate-in fade-in duration-300">
              <div className="mb-6">
                <h2 className="text-2xl font-semibold tracking-tight">Yeni şifre belirle</h2>
                <p className="mt-2 text-[14px] text-muted">Hesabın için güçlü bir şifre seç.</p>
              </div>
              <form className="space-y-4" onSubmit={updatePassword}>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-muted">Yeni şifre</label>
                  <div className="relative">
                    <Input
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={`En az ${MIN_PASSWORD} karakter`}
                      autoComplete="new-password"
                      disabled={loading}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                      aria-label={showNewPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    >
                      {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-muted">Şifre tekrar</label>
                  <Input
                    type={showNewPassword ? "text" : "password"}
                    value={newPasswordConfirm}
                    onChange={(e) => setNewPasswordConfirm(e.target.value)}
                    placeholder="Şifreyi tekrar yaz"
                    autoComplete="new-password"
                    disabled={loading}
                  />
                </div>
                {error && (
                  <div className="rounded-xl border border-accent2/20 bg-accent2/10 p-3 text-[13px] leading-relaxed text-accent2">
                    {error}
                  </div>
                )}
                <Button type="submit" variant="primary" className="h-12 w-full text-[15px]" disabled={loading}>
                  {loading ? "Kaydediliyor…" : "Şifreyi kaydet"}
                </Button>
              </form>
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
                  Google ile tek tıkla veya e-posta + şifre ile giriş yap.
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
              </div>

              <div className="relative py-5">
                <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
                <p className="relative mx-auto w-fit bg-canvas px-3 text-[12px] text-faint">veya e-posta ile</p>
              </div>

              <form className="space-y-4" onSubmit={signInWithPassword}>
                {registering && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-muted">Ad</label>
                      <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Adın" disabled={loading} autoComplete="given-name" />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-muted">Soyad</label>
                      <Input value={surname} onChange={(e) => setSurname(e.target.value)} placeholder="Soyadın" disabled={loading} autoComplete="family-name" />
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

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-[13px] font-medium text-muted">Şifre</label>
                    {!registering && (
                      <button
                        type="button"
                        className="text-[12px] text-faint hover:text-ink"
                        onClick={() => {
                          resetErrors();
                          setView("forgot-password");
                        }}
                      >
                        Şifremi unuttum
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={registering ? `En az ${MIN_PASSWORD} karakter` : "Şifren"}
                      autoComplete={registering ? "new-password" : "current-password"}
                      disabled={loading}
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-ink"
                      aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {registering && (
                  <div>
                    <label className="mb-1.5 block text-[13px] font-medium text-muted">Şifre tekrar</label>
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Şifreyi tekrar yaz"
                      autoComplete="new-password"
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
                  {loading ? "Bekle…" : registering ? "Hesap oluştur" : "Giriş yap"}
                </Button>
              </form>

              <div className="mt-5 text-center text-[13px]">
                <button
                  type="button"
                  className="text-muted hover:text-ink"
                  onClick={() => {
                    resetErrors();
                    setRegistering((v) => !v);
                    setConfirmPassword("");
                  }}
                >
                  {registering ? "Zaten hesabın var mı? Giriş yap" : "Hesap oluştur"}
                </button>
              </div>

              <button
                type="button"
                className="mt-4 block w-full text-center text-[12px] text-faint hover:text-muted"
                onClick={() => void sendMagicLink()}
                disabled={loading}
              >
                Şifresiz giriş bağlantısı gönder
              </button>

              <p className="mt-8 flex items-start justify-center gap-2 text-center text-[12px] leading-relaxed text-faint lg:justify-start">
                <Lock size={14} className="mt-0.5 shrink-0" />
                Google ile giriş yaptıktan sonra Ayarlar'dan e-posta şifresi ekleyerek iki yöntemi birleştirebilirsin.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
