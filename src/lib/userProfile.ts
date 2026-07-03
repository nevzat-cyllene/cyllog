import type { User } from "@supabase/supabase-js";
import type { Settings } from "./types";

export interface ParsedUserProfile {
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  avatarUrl: string;
}

/** Google/Apple OAuth ve e-posta kayıtlarından profil alanlarını çıkarır. */
export function parseUserProfile(user: User | null | undefined): ParsedUserProfile {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;

  const email = user?.email ?? "";
  const avatarUrl = pickString(meta.avatar_url, meta.picture, meta.avatar);

  let firstName = pickString(meta.first_name);
  let lastName = pickString(meta.last_name);
  const fullNameRaw = pickString(meta.full_name, meta.name);

  if (!firstName && !lastName && fullNameRaw) {
    const parts = fullNameRaw.split(/\s+/).filter(Boolean);
    firstName = parts[0] ?? "";
    lastName = parts.slice(1).join(" ");
  }

  const fullName = fullNameRaw || [firstName, lastName].filter(Boolean).join(" ");

  return { email, firstName, lastName, fullName, avatarUrl };
}

function pickString(...values: unknown[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

/** OAuth metadata'sını yerel ayarlara yansıtır (boş alanları doldurur). */
export function syncOAuthProfileToSettings(
  parsed: ParsedUserProfile,
  current: Settings,
  updateSettings: (patch: Partial<Settings>) => void
): void {
  const patch: Partial<Settings> = {};
  if (parsed.fullName && !current.name.trim()) patch.name = parsed.fullName;
  if (parsed.avatarUrl && !current.avatarUrl?.trim()) patch.avatarUrl = parsed.avatarUrl;
  if (Object.keys(patch).length) updateSettings(patch);
}
