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

const SIGNED_URL_TTL_SEC = 60 * 60 * 24 * 7; // 7 gün

function sanitizeFileName(name: string): { base: string; ext: string } {
  const parts = name.split(".");
  const ext = (parts.length > 1 ? parts.pop()! : "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const base = (parts.join(".") || "file")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "file";
  return { base, ext };
}

export async function uploadProjectFile(file: File, projectId: string): Promise<{
  url: string;
  storagePath: string;
  mimeType: string;
  sizeKb: number;
}> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Dosya yüklemek için oturum gerekli.");

  const { base, ext } = sanitizeFileName(file.name);
  const path = `${user.id}/${projectId}/${Date.now()}-${base}.${ext}`;

  const { error } = await supabase.storage.from(SUPABASE_BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
    contentType: file.type || undefined,
  });

  if (error) {
    const msg = error.message || "bilinmeyen hata";
    if (/row-level security|policy|403|unauthorized/i.test(msg)) {
      throw new Error("Yükleme izni yok. Oturumu yenileyip tekrar dene.");
    }
    if (/payload|too large|size/i.test(msg)) {
      throw new Error("Dosya çok büyük. Daha küçük bir dosya dene.");
    }
    if (/mime|type|not allowed/i.test(msg)) {
      throw new Error("Bu dosya türü desteklenmiyor.");
    }
    throw new Error(`Yükleme başarısız: ${msg}`);
  }

  const url = await getAttachmentAccessUrl(path);
  return {
    url,
    storagePath: path,
    mimeType: file.type || "application/octet-stream",
    sizeKb: Math.round(file.size / 102.4) / 10,
  };
}

/** Private bucket için imzalı URL; yoksa public URL. */
export async function getAttachmentAccessUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(SUPABASE_BUCKET)
    .createSignedUrl(storagePath, SIGNED_URL_TTL_SEC);

  if (!error && data?.signedUrl) return data.signedUrl;

  const { data: pub } = supabase.storage.from(SUPABASE_BUCKET).getPublicUrl(storagePath);
  return pub.publicUrl;
}

/** Eski kayıtlardan storage path çıkar (public URL formatı). */
export function storagePathFromUrl(url: string): string | null {
  if (!url) return null;
  const marker = `/object/public/${SUPABASE_BUCKET}/`;
  const markerSigned = `/object/sign/${SUPABASE_BUCKET}/`;
  for (const m of [marker, markerSigned]) {
    const i = url.indexOf(m);
    if (i >= 0) {
      const rest = url.slice(i + m.length).split("?")[0];
      return rest ? decodeURIComponent(rest) : null;
    }
  }
  return null;
}
