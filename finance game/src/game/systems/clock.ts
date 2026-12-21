import type { ClockState, SceneDef, ScheduleEntry, Vec3 } from "@/game/types";

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Day 1 is a Monday. Returns 0=Mon .. 6=Sun */
export function dayOfWeek(day: number): number {
  return (((day - 1) % 7) + 7) % 7;
}

export function dayName(day: number): string {
  return DAY_NAMES[dayOfWeek(day)];
}

export function isWeekend(day: number): boolean {
  return dayOfWeek(day) >= 5;
}

export function formatClock(minutes: number): string {
  const m = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  const suffix = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${mm.toString().padStart(2, "0")} ${suffix}`;
}

export function clockHour(clock: ClockState): number {
  return Math.floor(clock.minutes / 60);
}

export function isWorkHours(clock: ClockState): boolean {
  const h = clockHour(clock);
  const dow = dayOfWeek(clock.day);
  return dow < 5 && h >= 9 && h < 18;
}

export type TimePhase = "dawn" | "morning" | "midday" | "afternoon" | "evening" | "night";

export function timePhase(minutes: number): TimePhase {
  const h = minutes / 60;
  if (h >= 5 && h < 7.5) return "dawn";
  if (h >= 7.5 && h < 12) return "morning";
  if (h >= 12 && h < 16) return "midday";
  if (h >= 16 && h < 18.5) return "afternoon";
  if (h >= 18.5 && h < 21) return "evening";
  return "night";
}

interface SkyKey {
  h: number;
  top: string;
  bottom: string;
  fog: string;
  sun: number;
  ambient: number;
  sunColor: string;
  ambientColor: string;
  windowsLit: number; // 0..1 target
}

// Keyframes across 24h: pre-dawn, sunrise, morning, midday, afternoon, golden hour, dusk, night.
const SKY_KEYS: SkyKey[] = [
  { h: 0, top: "#050913", bottom: "#101a30", fog: "#0b1220", sun: 0.2, ambient: 0.34, sunColor: "#93aeea", ambientColor: "#3e4c7c", windowsLit: 1 },
  { h: 4.6, top: "#0b1428", bottom: "#2a2f52", fog: "#1a2138", sun: 0.22, ambient: 0.38, sunColor: "#9fb0e0", ambientColor: "#49547e", windowsLit: 1 },
  { h: 6.2, top: "#253657", bottom: "#e0966a", fog: "#7d7288", sun: 0.82, ambient: 0.55, sunColor: "#ffb07a", ambientColor: "#9098c0", windowsLit: 0.8 },
  { h: 7.6, top: "#3c7fc4", bottom: "#d3e2ef", fog: "#b7cfe2", sun: 1.45, ambient: 0.86, sunColor: "#fff0d4", ambientColor: "#cfe0f5", windowsLit: 0.08 },
  { h: 11.0, top: "#2e78c9", bottom: "#ddebf8", fog: "#c1daec", sun: 1.82, ambient: 0.98, sunColor: "#ffffff", ambientColor: "#d9e7f7", windowsLit: 0 },
  { h: 14.5, top: "#3572bd", bottom: "#e5d7c2", fog: "#c9c3b8", sun: 1.5, ambient: 0.9, sunColor: "#ffe6c2", ambientColor: "#dcd4d4", windowsLit: 0 },
  { h: 17.0, top: "#3d5f9e", bottom: "#f2b47e", fog: "#d3ad94", sun: 1.24, ambient: 0.78, sunColor: "#ffbe7c", ambientColor: "#e0cdd0", windowsLit: 0.25 },
  { h: 18.4, top: "#27325f", bottom: "#e0795c", fog: "#7d627c", sun: 0.62, ambient: 0.52, sunColor: "#ff8f62", ambientColor: "#8a86bc", windowsLit: 0.85 },
  { h: 19.8, top: "#0d1630", bottom: "#2c2a4e", fog: "#1e2138", sun: 0.28, ambient: 0.4, sunColor: "#9fb0ea", ambientColor: "#4d5682", windowsLit: 1 },
  { h: 22.0, top: "#060a16", bottom: "#131c32", fog: "#0d1424", sun: 0.2, ambient: 0.34, sunColor: "#93aeea", ambientColor: "#3e4c7c", windowsLit: 1 },
  { h: 24, top: "#050913", bottom: "#101a30", fog: "#0b1220", sun: 0.2, ambient: 0.34, sunColor: "#93aeea", ambientColor: "#3e4c7c", windowsLit: 1 },
];

function mixHex(a: string, b: string, t: number): string {
  // manual sRGB lerp (avoids importing three into simulation modules)
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255, ag = (pa >> 8) & 255, ab = pa & 255;
  const br = (pb >> 16) & 255, bg = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/** Sky/fog/light palette for the city exterior at a given time, interpolated across keyframes. */
export function skyForTime(minutes: number): {
  top: string;
  bottom: string;
  fog: string;
  sun: number;
  ambient: number;
  sunColor: string;
  ambientColor: string;
  windowsLit: boolean;
  /** 0..1 how lit the windows are (smooth for emissive fades) */
  windowGlow: number;
  /** 0..1 night factor */
  night: number;
  /** 0..1 golden-hour warmth */
  golden: number;
} {
  const m = ((minutes % 1440) + 1440) % 1440;
  const h = m / 60;
  let i = 0;
  while (i < SKY_KEYS.length - 2 && h >= SKY_KEYS[i + 1].h) i++;
  const a = SKY_KEYS[i];
  const b = SKY_KEYS[i + 1];
  const raw = Math.max(0, Math.min(1, (h - a.h) / Math.max(0.001, b.h - a.h)));
  const t = raw * raw * (3 - 2 * raw);
  const windowGlow = a.windowsLit + (b.windowsLit - a.windowsLit) * t;
  const golden = Math.max(0, 1 - Math.abs(h - 17.75) / 1.9) * 0.9 + Math.max(0, 1 - Math.abs(h - 6.3) / 1.1) * 0.6;
  return {
    top: mixHex(a.top, b.top, t),
    bottom: mixHex(a.bottom, b.bottom, t),
    fog: mixHex(a.fog, b.fog, t),
    sun: a.sun + (b.sun - a.sun) * t,
    ambient: a.ambient + (b.ambient - a.ambient) * t,
    sunColor: mixHex(a.sunColor, b.sunColor, t),
    ambientColor: mixHex(a.ambientColor, b.ambientColor, t),
    windowsLit: windowGlow > 0.42,
    windowGlow,
    night: Math.max(0, Math.min(1, (windowGlow - 0.35) / 0.65)),
    golden: Math.max(0, Math.min(1, golden)),
  };
}



/** Deterministic hash → [0,1) */
export function hash01(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

export interface ResolvedSchedule {
  scene: SceneDef["id"];
  anchor: string;
  activity: ScheduleEntry["activity"];
  mood?: string;
  atHome: boolean;
}

/**
 * Resolve where an NPC should be at the given clock time.
 * Falls back to home scene (a sensible anchor) when no schedule matches.
 */
export function resolveSchedule(
  schedule: ScheduleEntry[],
  homeScene: SceneDef["id"],
  clock: ClockState,
  fallbackAnchor: string
): ResolvedSchedule {
  const h = clockHour(clock);
  const dow = dayOfWeek(clock.day);
  for (const entry of schedule) {
    if (entry.days && !entry.days.includes(dow)) continue;
    const { from, to } = entry;
    const inRange = from <= to ? h >= from && h < to : h >= from || h < to;
    if (inRange) {
      return { scene: entry.scene, anchor: entry.anchor, activity: entry.activity, mood: entry.mood, atHome: false };
    }
  }
  return { scene: homeScene, anchor: fallbackAnchor, activity: "relax", atHome: true };
}

/** Jitter a shared anchor deterministically per NPC so NPCs don't stack. */
export function anchorPosition(scene: SceneDef, anchor: string, npcId: string): Vec3 {
  const base = scene.npcAnchors[anchor] ?? scene.npcAnchors.lounge ?? scene.spawns.entry?.position ?? [0, 0, 0];
  const r1 = hash01(`${npcId}:${anchor}:1`);
  const r2 = hash01(`${npcId}:${anchor}:2`);
  const angle = r1 * Math.PI * 2;
  const radius = 0.45 + r2 * 0.75;
  return [base[0] + Math.cos(angle) * radius, 0, base[2] + Math.sin(angle) * radius];
}
