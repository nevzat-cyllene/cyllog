import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
export const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const SUPABASE_BUCKET = "cyllog-media";

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw new Error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local");
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
}

export async function uploadProjectFile(file: File, projectId: string): Promise<{
  url: string;
  mimeType: string;
  sizeKb: number;
}> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Dosya yüklemek için oturum gerekli.");

  const nameParts = file.name.split(".");
  const ext = nameParts.length > 1 ? nameParts.pop()! : "bin";
  const base = (nameParts.join(".") || "file").replace(/[^a-zA-Z0-9._-]+/g, "-");
  const path = `${user.id}/${projectId}/${Date.now()}-${base}.${ext}`;

  const { error } = await supabase.storage.from(SUPABASE_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type || undefined,
  });

  if (error) {
    throw new Error(
      `Supabase upload başarısız: ${error.message}. Bucket '${SUPABASE_BUCKET}' açık mı ve upload policy tanımlı mı kontrol et.`
    );
  }

  const { data } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(path);
  return {
    url: data.publicUrl,
    mimeType: file.type || "application/octet-stream",
    sizeKb: Math.round(file.size / 102.4) / 10,
  };
}
