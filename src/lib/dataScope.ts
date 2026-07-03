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
export function upsertDailyLog(userId: string, row: Record<string, unknown>) {
  return supabase.from("daily_logs").upsert({ ...row, user_id: userId });
}

/** Kullanıcının günlük kaydını siler. */
export function deleteDailyLog(userId: string, id: string) {
  return supabase.from("daily_logs").delete().eq("id", id).eq("user_id", userId);
}
