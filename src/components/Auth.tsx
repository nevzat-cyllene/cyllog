import { useState } from "react";
import { supabase } from "../lib/supabase";
import { Button, Input } from "./ui";
import { ParticleField } from "./ParticleField";
import { ArrowRight, ShieldCheck, MailCheck, Fingerprint } from "lucide-react";
import { cn } from "../utils/cn";

export function Auth({ onAuthSuccess }: { onAuthSuccess: () => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<"form" | "success">("form");
  
  // Form state
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("E-posta ve şifre zorunludur.");
      return;
    }
    if (mode === "register" && (!name || !surname)) {
      setError("Ad ve soyad zorunludur.");
      return;
    }

    try {
      setLoading(true);
      setError(null);

      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        onAuthSuccess();
      } else {
        const { data, error } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            data: {
              first_name: name,
              last_name: surname,
            }
          }
        });
        if (error) throw error;
        
        if (data.session) {
          onAuthSuccess();
        } else {
          setStep("success");
        }
      }
    } catch (e: any) {
      setStep("form");
      if (e.message.includes("Email not confirmed")) {
        setError("Lütfen e-posta adresinize gönderilen onay bağlantısına tıklayarak hesabınızı doğrulayın. E-posta gelmediyse spam kutunuzu kontrol edin.");
      } else {
        setError(e.message || "İşlem başarısız.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-canvas text-ink selection:bg-accent/30">
      {/* Left Branding Panel */}
      <div className="relative hidden w-[45%] flex-col justify-between overflow-hidden border-r border-line/40 bg-panel lg:flex">
        <ParticleField className="opacity-70" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_30%_50%,rgba(96,165,250,.04),transparent_50%),linear-gradient(180deg,rgba(255,255,255,.01),transparent_30%)]" />
        
        <div className="relative z-10 p-12">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent/10 text-lg font-bold text-accent shadow-[0_0_20px_rgba(96,165,250,.2)]">
              C
            </span>
            <span className="font-display text-2xl font-semibold tracking-tight">Cyllog LifeOS</span>
          </div>
        </div>

        <div className="relative z-10 p-12 pb-20">
          <h1 className="max-w-md font-display text-4xl font-semibold leading-[1.1] tracking-tight">
            Ritmini ve projelerini <br />
            <span className="text-faint">ölçülebilir sisteme çevir.</span>
          </h1>
          <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-muted">
            Cyllog; günlüğünü, rutinlerini ve projelerini tek yerde toplayan kişisel bir çalışma alanıdır. Amacı, zamanla biriken izlerden tekrar eden yapıların nerede sonuç verdiğini, neyin işe yaradığını ve hangi düzenin sana uyduğunu görünür kılmaktır.
          </p>
        </div>
      </div>

      {/* Right Auth Panel */}
      <div className="relative flex flex-1 flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px]">

          {step === "success" && (
            <div className="flex animate-in slide-in-from-bottom-4 flex-col items-center justify-center space-y-6 rounded-3xl border border-line bg-panel p-10 text-center shadow-soft duration-700">
              <div className="grid h-20 w-20 place-items-center rounded-full bg-emerald-500/10 text-emerald-500">
                <MailCheck size={32} />
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Son Bir Adım</h3>
                <p className="mt-3 text-[14px] leading-relaxed text-muted">
                  <strong className="text-ink">{email}</strong> adresine bir doğrulama bağlantısı gönderdik. Lütfen e-postanızı onaylayın.
                </p>
              </div>
              <Button variant="outline" className="w-full" onClick={() => setStep("form")}>
                Giriş Ekranına Dön
              </Button>
            </div>
          )}

          {step === "form" && (
            <div className="animate-in fade-in duration-500">
              <div className="mb-10 text-center lg:text-left">
                <h2 className="text-3xl font-semibold tracking-tight">
                  {mode === "login" ? "Sisteme Giriş" : "Yeni Kayıt"}
                </h2>
                <p className="mt-2 text-[14px] text-muted">
                  {mode === "login" 
                    ? "Kaldığınız yerden devam edin." 
                    : "Analitik çalışma yüzeyinizi hemen oluşturun."}
                </p>
              </div>

              <form className="space-y-5" onSubmit={handleAuth}>
                {mode === "register" && (
                  <div className="grid grid-cols-2 gap-4 animate-in slide-in-from-top-2">
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-muted">Ad</label>
                      <Input 
                        type="text" 
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Örn. Ali"
                        disabled={loading}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-muted">Soyad</label>
                      <Input 
                        type="text" 
                        value={surname}
                        onChange={(e) => setSurname(e.target.value)}
                        placeholder="Örn. Yılmaz"
                        disabled={loading}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-muted">E-posta Protokolü</label>
                  <Input 
                    type="email" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="kimlik@domain.com"
                    disabled={loading}
                  />
                </div>
                
                <div>
                  <label className="mb-1.5 block text-[13px] font-medium text-muted">Şifreleme (Şifre)</label>
                  <Input 
                    type="password" 
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={loading}
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-accent2/20 bg-accent2/10 p-3 text-[13px] leading-relaxed text-accent2 animate-in slide-in-from-bottom-2">
                    {error}
                  </div>
                )}

                <div className="pt-4">
                  <Button type="submit" variant="primary" className="h-12 w-full text-[15px]" disabled={loading}>
                    <Fingerprint size={18} className="mr-2 opacity-70" />
                    {loading ? "Giriş yapılıyor..." : (mode === "login" ? "Giriş Yap" : "Sistemi Başlat")}
                    <ArrowRight size={16} className="ml-2 opacity-70" />
                  </Button>
                </div>
              </form>

              <div className="mt-8 text-center">
                <button 
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setMode(mode === "login" ? "register" : "login");
                    setError(null);
                  }}
                  className="text-[14px] text-faint transition-colors hover:text-ink"
                >
                  {mode === "login" 
                    ? "Hesabınız yok mu? Yeni bir hesap oluştur." 
                    : "Zaten bir hesabınız var mı? Giriş yapın."}
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
