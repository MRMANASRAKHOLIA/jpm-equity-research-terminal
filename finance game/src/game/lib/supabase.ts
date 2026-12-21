import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GameSave } from "@/game/types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseEnabled = Boolean(url && anonKey);

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true },
      })
    : null;

let sessionPromise: Promise<string | null> | null = null;

/**
 * Anonymous sign-in so a player can keep cloud saves without an account.
 * Returns the auth user id, or null when Supabase is not configured / fails.
 */
export async function ensureSession(): Promise<string | null> {
  if (!supabase) return null;
  if (sessionPromise) return sessionPromise;
  sessionPromise = (async () => {
    try {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user?.id) return data.session.user.id;
      const { data: anon, error } = await supabase.auth.signInAnonymously();
      if (error) return null;
      return anon.user?.id ?? null;
    } catch {
      return null;
    }
  })();
  return sessionPromise;
}

export async function cloudUploadSave(save: GameSave): Promise<boolean> {
  if (!supabase) return false;
  const userId = await ensureSession();
  if (!userId) return false;
  try {
    const { error } = await supabase.from("game_saves").upsert(
      {
        user_id: userId,
        slot: save.slot ?? 0,
        save_data: save,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,slot" }
    );
    if (error) return false;
    await supabase.from("characters").upsert(
      {
        user_id: userId,
        name: save.player.name,
        background: save.player.background,
        appearance: save.player.appearance,
        level: save.careerLevel,
        chapter: save.missions.chapter,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    return true;
  } catch {
    return false;
  }
}

export async function cloudDownloadSaves(): Promise<GameSave[]> {
  if (!supabase) return [];
  const userId = await ensureSession();
  if (!userId) return [];
  try {
    const { data, error } = await supabase
      .from("game_saves")
      .select("save_data, updated_at")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (error || !data) return [];
    return data.map((row) => row.save_data as GameSave).filter(Boolean);
  } catch {
    return [];
  }
}

export async function cloudDownloadLatest(): Promise<GameSave | null> {
  const saves = await cloudDownloadSaves();
  if (!saves.length) return null;
  return saves.sort((a, b) => (b.savedAt ?? "").localeCompare(a.savedAt ?? ""))[0] ?? null;
}
