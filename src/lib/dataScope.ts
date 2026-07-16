import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** Oturum açmış kullanıcıyı döndürür; yoksa hata fırlatır. */
export async function requireUser(): Promise<User> {
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Oturum gerekli");
  return user;
}

/** Kullanıcının projelerini listeler. */
export function listProjects(userId: string) {
  return supabase.from("projects").select("*").eq("user_id", userId);
}

/** Proje ekler (user_id zorunlu). */
export function insertProject(userId: string, row: Record<string, unknown>) {
  return supabase.from("projects").insert({ ...row, user_id: userId });
}

/** Kullanıcının kendi projesini günceller. */
export function updateProject(userId: string, id: string, row: Record<string, unknown>) {
  return supabase.from("projects").update(row).eq("id", id).eq("user_id", userId);
}

/** Kullanıcının kendi projesini siler. */
export function deleteProject(userId: string, id: string) {
  return supabase.from("projects").delete().eq("id", id).eq("user_id", userId);
}

/** Kullanıcının günlük kayıtlarını listeler. */
export function listDailyLogs(userId: string) {
  return supabase.from("daily_logs").select("*").eq("user_id", userId);
}

/** Günlük kaydı ekler/günceller. */
export async function upsertDailyLog(userId: string, row: Record<string, unknown>) {
  const date = typeof row.date === "string" ? row.date : null;
  const scopedRow = { ...row, user_id: userId };

  if (date) {
    const standard = await supabase
      .from("daily_logs")
      .upsert(scopedRow, { onConflict: "user_id,date" })
      .select("id")
      .maybeSingle();

    if (!standard.error || !isMissingDailyLogConflictTarget(standard.error)) return standard;

    console.warn("daily_logs unique(user_id,date) constraint is missing; using compatibility upsert.");
    return upsertDailyLogCompat(userId, scopedRow, date);
  }

  return supabase.from("daily_logs").upsert(scopedRow).select("id").maybeSingle();
}

/** Kullanıcının günlük kaydını siler. */
export function deleteDailyLog(userId: string, id: string) {
  return supabase.from("daily_logs").delete().eq("id", id).eq("user_id", userId);
}

function pickLatestDailyLogRow(rows: { id?: unknown; metadata?: unknown; created_at?: unknown; updated_at?: unknown }[]) {
  return rows
    .filter((row) => row.id)
    .sort((a, b) => dailyLogRowTime(b) - dailyLogRowTime(a))[0];
}

function dailyLogRowTime(row: { metadata?: unknown; created_at?: unknown; updated_at?: unknown }): number {
  const metadata = row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : null;
  const updatedAt = typeof metadata?.updatedAt === "string" ? metadata.updatedAt : "";
  const createdAt = typeof metadata?.createdAt === "string" ? metadata.createdAt : "";
  const rowUpdatedAt = typeof row.updated_at === "string" ? row.updated_at : "";
  const rowCreatedAt = typeof row.created_at === "string" ? row.created_at : "";
  const time = new Date(updatedAt || rowUpdatedAt || createdAt || rowCreatedAt).getTime();
  return Number.isFinite(time) ? time : 0;
}

function isMissingDailyLogConflictTarget(error: { code?: string; message?: string }) {
  return (
    error.code === "42P10" ||
    /no unique|no exclusion|on conflict/i.test(error.message ?? "")
  );
}

async function upsertDailyLogCompat(userId: string, scopedRow: Record<string, unknown>, date: string) {
  const existing = await supabase
    .from("daily_logs")
    .select("id, metadata, created_at, updated_at")
    .eq("user_id", userId)
    .eq("date", date);

  if (existing.error) return existing;

  const latest = pickLatestDailyLogRow(existing.data ?? []);
  if (latest?.id) {
    const id = String(latest.id);
    const metadata =
      scopedRow.metadata && typeof scopedRow.metadata === "object" && !Array.isArray(scopedRow.metadata)
        ? { ...(scopedRow.metadata as Record<string, unknown>), id, date }
        : scopedRow.metadata;

    return supabase
      .from("daily_logs")
      .update({ ...scopedRow, id, metadata })
      .eq("id", id)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
  }

  return supabase.from("daily_logs").insert(scopedRow).select("id").maybeSingle();
}
