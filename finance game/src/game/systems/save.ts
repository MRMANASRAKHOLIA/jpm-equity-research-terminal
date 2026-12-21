import type { GameSave, SceneId } from "@/game/types";
import { useGame, rankName } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { SCENES } from "@/game/data/scenes";
import { cloudUploadSave } from "@/game/lib/supabase";

const PREFIX = "corporate_life_save_";
const AUTO_KEY = "corporate_life_autosave";
const SETTINGS_KEY = "corporate_life_settings";
export const SAVE_SLOTS = 3;

export interface SlotMeta {
  slot: number;
  name: string;
  day: number;
  chapter: number;
  chapterTitle: string;
  rank: string;
  level: number;
  scene: SceneId;
  sceneName: string;
  savedAt: string;
  playSeconds: number;
  money: number;
}

function readJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function slotMeta(save: GameSave): SlotMeta {
  return {
    slot: save.slot,
    name: save.player.name,
    day: save.clock.day,
    chapter: save.missions.chapter,
    chapterTitle: `Chapter ${save.missions.chapter}`,
    rank: rankName(save.careerLevel),
    level: save.careerLevel,
    scene: save.scene,
    sceneName: SCENES[save.scene]?.subtitle || SCENES[save.scene]?.name || "Meridian District",
    savedAt: save.savedAt,
    playSeconds: save.playSeconds,
    money: save.economy.money,
  };
}

export function listSlots(): (SlotMeta | null)[] {
  const out: (SlotMeta | null)[] = [];
  for (let i = 1; i <= SAVE_SLOTS; i++) {
    const save = readJson<GameSave>(`${PREFIX}${i}`);
    out.push(save ? slotMeta(save) : null);
  }
  return out;
}

export function hasAnySave(): boolean {
  return listSlots().some(Boolean) || readJson<GameSave>(AUTO_KEY) !== null;
}

export function saveToSlot(slot: number, silent = false): GameSave | null {
  const game = useGame.getState();
  if (!game.started) return null;
  const save = { ...game.buildSave(), slot };
  const ok = writeJson(`${PREFIX}${slot}`, save);
  if (!ok) {
    useUI.getState().pushNotification("Could not save", "Local storage is unavailable or full.", "warning", "alert-triangle");
    return null;
  }
  void cloudUploadSave(save).catch(() => undefined);
  if (!silent) {
    useUI.getState().pushNotification("Game saved", `Slot ${slot} · Day ${save.clock.day}`, "success", "save");
  }
  return save;
}

export function loadSlot(slot: number): GameSave | null {
  return readJson<GameSave>(`${PREFIX}${slot}`);
}

export function loadAutosave(): GameSave | null {
  return readJson<GameSave>(AUTO_KEY);
}

export function deleteSlot(slot: number) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(`${PREFIX}${slot}`);
}

let autosaveTimer: number | null = null;

export function autosave(immediate = false) {
  if (typeof window === "undefined") return;
  if (autosaveTimer) window.clearTimeout(autosaveTimer);
  const run = () => {
    const game = useGame.getState();
    if (!game.started) return;
    const save = { ...game.buildSave(), slot: game.slot || 0 };
    writeJson(AUTO_KEY, save);
    void cloudUploadSave(save).catch(() => undefined);
  };
  if (immediate) run();
  else autosaveTimer = window.setTimeout(run, 1200);
}

export function saveSettings() {
  const settings = useGame.getState().settings;
  writeJson(SETTINGS_KEY, settings);
}

export function loadSettings<T>(): T | null {
  return readJson<T>(SETTINGS_KEY);
}

export function lastPlayedLabel(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "Unknown";
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function formatPlaytime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
