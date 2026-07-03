import type { User } from "@supabase/supabase-js";

export const MIN_PASSWORD = 8;

export type AuthProviderId = "email" | "google" | "apple";

export interface AuthAccountInfo {
  email: string;
  providers: AuthProviderId[];
  hasEmailPassword: boolean;
  oauthProviders: AuthProviderId[];
}

function isAuthProvider(value: string): value is AuthProviderId {
  return value === "email" || value === "google" || value === "apple";
}

export function getAuthAccountInfo(user: User | null | undefined): AuthAccountInfo {
  if (!user) {
    return { email: "", providers: [], hasEmailPassword: false, oauthProviders: [] };
  }

  const providers = new Set<AuthProviderId>();
  for (const identity of user.identities ?? []) {
    if (isAuthProvider(identity.provider)) providers.add(identity.provider);
  }

  const metaProviders = user.app_metadata?.providers;
  if (Array.isArray(metaProviders)) {
    for (const p of metaProviders) {
      if (typeof p === "string" && isAuthProvider(p)) providers.add(p);
    }
  }

  const list = Array.from(providers);
  return {
    email: user.email ?? "",
    providers: list,
    hasEmailPassword: list.includes("email"),
    oauthProviders: list.filter((p) => p !== "email"),
  };
}

export function providerLabel(provider: AuthProviderId): string {
  if (provider === "google") return "Google";
  if (provider === "apple") return "Apple";
  return "E-posta + şifre";
}

export function isRecoveryCallback(): boolean {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash;
  const search = window.location.search;
  return hash.includes("type=recovery") || search.includes("type=recovery");
}

export function clearAuthCallbackUrl(): void {
  window.history.replaceState(null, "", window.location.pathname || "/");
}

export function authRedirectUrl(): string {
  return window.location.origin;
}

export function authErrorMessage(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("email not confirmed")) {
    return "E-postanı doğrulaman gerekiyor. Gelen kutunu veya spam klasörünü kontrol et.";
  }
  if (m.includes("invalid login credentials")) {
    return "E-posta veya şifre hatalı. Google ile giriş yaptıysan Google ile devam et; Cyllog şifresi henüz belirlemediysen girişten sonra isteğe bağlı ekleyebilirsin.";
  }
  if (m.includes("user already registered")) {
    return "Bu e-posta zaten kayıtlı. Giriş yap, Google ile devam et veya şifreni sıfırla.";
  }
  if (m.includes("password should be at least")) {
    return `Şifre en az ${MIN_PASSWORD} karakter olmalı.`;
  }
  if (m.includes("rate limit")) return "Çok fazla deneme. Birkaç dakika sonra tekrar dene.";
  if (m.includes("signup is disabled")) return "Kayıt şu an kapalı. Yöneticiyle iletişime geç.";
  return raw;
}

export function securityPromptStorageKey(userId: string): string {
  return `cyllog.security-setup.${userId}`;
}

export function dismissSecurityPrompt(userId: string): void {
  localStorage.setItem(securityPromptStorageKey(userId), "1");
}

export function isSecurityPromptDismissed(userId: string): boolean {
  return localStorage.getItem(securityPromptStorageKey(userId)) === "1";
}

export function needsBackupPassword(user: User | null | undefined): boolean {
  const info = getAuthAccountInfo(user);
  return info.oauthProviders.length > 0 && !info.hasEmailPassword;
}
