"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useGame, rankName, xpForLevel } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { getScene } from "@/game/data/scenes";
import { CHARACTER_MAP } from "@/game/data/characters";
import { DAY_NAMES, dayOfWeek, formatClock, isWorkHours, timePhase } from "@/game/systems/clock";
import { interactionRuntime, inputRuntime, playerRuntime, touchRuntime } from "@/game/systems/runtime";
import { npcPositions } from "@/game/world/npcRegistry";
import type { MissionObjective, SceneDef, SceneId } from "@/game/types";
import { audio } from "@/game/systems/audio";
import { useWeather, weatherIcon, weatherLabel } from "@/game/systems/weather";
import { StatBar, inr, Icon, KeyCap, Pill } from "./kit";
import { Portrait } from "./Portrait";

const PHASE_LABEL: Record<string, string> = {
  dawn: "Dawn",
  morning: "Morning",
  midday: "Midday",
  afternoon: "Afternoon",
  evening: "Evening",
  night: "Night",
};

const TONE_STYLE: Record<string, { border: string; bg: string; text: string; icon: string }> = {
  info: { border: "border-sky-300/25", bg: "bg-sky-300/[0.07]", text: "text-sky-100", icon: "info" },
  success: { border: "border-emerald-300/25", bg: "bg-emerald-300/[0.07]", text: "text-emerald-100", icon: "check-circle-2" },
  warning: { border: "border-amber-300/30", bg: "bg-amber-300/[0.08]", text: "text-amber-100", icon: "alert-triangle" },
  relationship: { border: "border-rose-300/25", bg: "bg-rose-300/[0.07]", text: "text-rose-100", icon: "heart" },
  money: { border: "border-gold-400/30", bg: "bg-gold-500/[0.08]", text: "text-gold-100", icon: "wallet" },
};

// ---------------------------------------------------------------------------
// Minimap
// ---------------------------------------------------------------------------

function minimapColor(def: SceneDef): { bg: string; floor: string; wall: string; prop: string } {
  if (def.kind === "city") return { bg: "#070b12", floor: "#131a26", wall: "#243043", prop: "#2a3648" };
  return { bg: "#080b12", floor: "#1a2130", wall: "#3b4a63", prop: "#28344a" };
}

function Minimap({ size = 172 }: { size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneId = useGame((s) => s.scene);
  const flags = useGame((s) => s.flags);
  const def = useMemo(() => getScene(sceneId), [sceneId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    const colors = minimapColor(def);
    const { bounds } = def;
    const w = bounds.maxX - bounds.minX;
    const d = bounds.maxZ - bounds.minZ;
    const pad = 6;
    const scale = Math.min((size - pad * 2) / w, (size - pad * 2) / d);
    const ox = size / 2 - ((bounds.minX + bounds.maxX) / 2) * scale;
    const oz = size / 2 - ((bounds.minZ + bounds.maxZ) / 2) * scale;
    const tx = (x: number) => ox + x * scale;
    const tz = (z: number) => oz + z * scale;

    let raf = 0;
    let acc = 0;
    let last = performance.now();

    const draw = (now: number) => {
      acc += now - last;
      last = now;
      if (acc > 60) {
        acc = 0;
        const game = useGame.getState();
        const ui = useUI.getState();
        ctx.clearRect(0, 0, size, size);
        // bg
        ctx.fillStyle = colors.bg;
        ctx.fillRect(0, 0, size, size);
        // floor/bounds
        const fx = tx(bounds.minX);
        const fz = tz(bounds.minZ);
        const fw = w * scale;
        const fd = d * scale;
        ctx.fillStyle = colors.floor;
        ctx.strokeStyle = colors.wall;
        ctx.lineWidth = 1.5;
        roundRect(ctx, fx, fz, fw, fd, 10);
        ctx.fill();
        ctx.stroke();

        // colliders / buildings
        const isCity = def.kind === "city";
        const objs = isCity ? def.colliders : def.colliders.filter((c) => c.kind === "wall");
        for (const c of objs) {
          const cw = Math.max(1.5, c.size[0] * scale);
          const cd = Math.max(1.5, c.size[2] * scale);
          const x = tx(c.position[0]) - cw / 2;
          const z = tz(c.position[2]) - cd / 2;
          if (isCity) {
            ctx.fillStyle = "#1b2536";
            ctx.strokeStyle = "rgba(160,190,230,0.25)";
            ctx.lineWidth = 1;
            roundRect(ctx, x, z, cw, cd, 3);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillStyle = colors.wall;
            ctx.fillRect(x, z, cw, cd);
          }
        }
        // city buildings as brighter blocks with accent
        if (isCity) {
          for (const b of def.props) {
            if (b.type !== "reception" && b.type !== "tree" && b.type !== "fountain") continue;
            ctx.fillStyle = b.type === "fountain" ? "rgba(90,184,255,0.55)" : "rgba(80,160,120,0.45)";
            ctx.beginPath();
            ctx.arc(tx(b.position[0]), tz(b.position[2]), b.type === "fountain" ? 4 : 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // interactables
        for (const it of def.interactables) {
          if (it.hidden) continue;
          if (it.requiresFlag && !game.flags[it.requiresFlag]) continue;
          if (it.kind === "npc") continue;
          const isDoor = it.kind === "door" || it.kind === "elevator";
          ctx.fillStyle = isDoor ? "#7fd4ff" : it.kind === "finance" || it.kind === "presentation" ? "#f5cf6b" : it.kind === "shop" ? "#8be0a4" : "rgba(255,255,255,0.4)";
          const r = isDoor ? 3.2 : it.kind === "finance" || it.kind === "presentation" ? 3.4 : 2;
          ctx.beginPath();
          ctx.arc(tx(it.position[0]), tz(it.position[2]), r, 0, Math.PI * 2);
          ctx.fill();
        }
        // npcs
        for (const n of npcPositions) {
          if (n.scene !== sceneId) continue;
          const c = CHARACTER_MAP[n.id];
          if (!c) continue;
          const px = tx(n.x);
          const pz = tz(n.z);
          ctx.beginPath();
          ctx.arc(px, pz, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = c.accentColor;
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = "rgba(5,8,13,0.9)";
          ctx.stroke();
        }
        // waypoint (current objective with a location in this scene)
        const wp = activeWaypoint(game, sceneId);
        if (wp) {
          const pulse = 0.6 + 0.4 * Math.sin(now / 260);
          ctx.strokeStyle = `rgba(245,207,107,${pulse})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(tx(wp.x), tz(wp.z), 6 + pulse * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = "#f5cf6b";
          ctx.beginPath();
          ctx.arc(tx(wp.x), tz(wp.z), 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        // player arrow
        const px = tx(playerRuntime.x);
        const pz = tz(playerRuntime.z);
        ctx.save();
        ctx.translate(px, pz);
        const fxr = Math.sin(playerRuntime.yaw);
        const fzr = Math.cos(playerRuntime.yaw);
        ctx.rotate(Math.atan2(fzr, fxr) + Math.PI / 2);
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "rgba(0,0,0,0.7)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(5, 5);
        ctx.lineTo(0, 2.4);
        ctx.lineTo(-5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        void ui;
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [def, sceneId, size, flags]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10" style={{ width: size, height: size }}>
      <canvas ref={canvasRef} style={{ width: size, height: size, display: "block" }} />
      <div className="pointer-events-none absolute left-2 top-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45">Map</div>
      <div className="pointer-events-none absolute right-2 top-1.5 font-mono text-[9px] text-white/35">N ↑</div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent px-2 pb-1.5 pt-4 text-[9px] text-white/45">
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-gold-400" /> Objective</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-sky-300" /> Doors</span>
        <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-rose-300" /> People</span>
      </div>
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Objective helpers
// ---------------------------------------------------------------------------

interface Waypoint {
  x: number;
  z: number;
  scene: SceneId;
}

function activeWaypoint(game: ReturnType<typeof useGame.getState>, sceneId: SceneId): Waypoint | null {
  const order: Record<string, number> = { main: 0, side: 1, dynamic: 2 };
  const ids = Object.keys(game.missions.active).sort((a, b) => {
    const da = game.getMissionDef(a);
    const db = game.getMissionDef(b);
    return (order[da?.type ?? "dynamic"] ?? 2) - (order[db?.type ?? "dynamic"] ?? 2);
  });
  for (const mid of ids) {
    const cur = game.currentObjective(mid);
    const def = game.getMissionDef(mid);
    if (!cur || !def) continue;
    const o = cur.objective;
    if (o.scene && o.scene !== sceneId) continue;
    if (o.position) return { x: o.position[0], z: o.position[2], scene: o.scene ?? sceneId };
    if (o.type === "talk" && o.targetId) {
      const n = npcPositions.find((p) => p.id === o.targetId && p.scene === sceneId);
      if (n) return { x: n.x, z: n.z, scene: sceneId };
    }
    if (o.type === "interact" && o.targetId && o.scene === sceneId) {
      const it = getScene(o.scene).interactables.find((i) => i.id === o.targetId);
      if (it) return { x: it.position[0], z: it.position[2], scene: sceneId };
    }
  }
  return null;
}

function objectiveTarget(game: ReturnType<typeof useGame.getState>, obj: MissionObjective, sceneId: SceneId): { x: number; z: number } | null {
  if (obj.position) return { x: obj.position[0], z: obj.position[2] };
  if (obj.type === "talk" && obj.targetId) {
    const n = npcPositions.find((p) => p.id === obj.targetId && p.scene === sceneId);
    if (n) return { x: n.x, z: n.z };
  }
  if (obj.type === "interact" && obj.targetId) {
    const sc = obj.scene ?? sceneId;
    if (sc === sceneId) {
      const it = getScene(sc).interactables.find((i) => i.id === obj.targetId);
      if (it) return { x: it.position[0], z: it.position[2] };
    }
  }
  if (obj.type === "finance" && sceneId === "hq_office") {
    // nearest workstation or whiteboard
    const candidates = getScene("hq_office").interactables.filter((i) => i.kind === "computer" || i.kind === "finance" || i.kind === "presentation");
    let best: { x: number; z: number; d: number } | null = null;
    for (const c of candidates) {
      const d = Math.hypot(c.position[0] - playerRuntime.x, c.position[2] - playerRuntime.z);
      if (!best || d < best!.d) best = { x: c.position[0], z: c.position[2], d };
    }
    if (best) return { x: best.x, z: best.z };
  }
  void game;
  return null;
}

// ---------------------------------------------------------------------------
// FPS meter
// ---------------------------------------------------------------------------

function FpsMeter() {
  const [fps, setFps] = useState(60);
  useEffect(() => {
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      frames++;
      if (now - last >= 500) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <span className="font-mono text-[10px] text-white/40">{fps} fps</span>;
}

// ---------------------------------------------------------------------------
// Touch controls
// ---------------------------------------------------------------------------

function TouchControls() {
  const joyRef = useRef<HTMLDivElement>(null);
  const lookRef = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [sprintLock, setSprintLock] = useState(false);
  const joyId = useRef<number | null>(null);
  const lookId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const R = 46;

  const updateJoy = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    let dx = clientX - (r.left + r.width / 2);
    let dy = clientY - (r.top + r.height / 2);
    const mag = Math.hypot(dx, dy);
    if (mag > R) {
      dx = (dx / mag) * R;
      dy = (dy / mag) * R;
    }
    setKnob({ x: dx, y: dy });
    const nx = dx / R;
    const ny = dy / R;
    const n = Math.hypot(nx, ny);
    touchRuntime.active = n > 0.12;
    touchRuntime.strafe = Math.abs(nx) > 0.14 ? nx : 0;
    touchRuntime.forward = Math.abs(ny) > 0.14 ? -ny : 0;
    const autoSprint = Math.hypot(dx, dy) > R * 0.92;
    touchRuntime.sprint = autoSprint || sprintLock;
  };
  const endJoy = () => {
    joyId.current = null;
    setKnob({ x: 0, y: 0 });
    touchRuntime.active = false;
    touchRuntime.forward = 0;
    touchRuntime.strafe = 0;
    touchRuntime.sprint = false;
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30 md:hidden">
      {/* joystick */}
      <div
        ref={joyRef}
        className="pointer-events-auto absolute bottom-6 left-5 flex h-32 w-32 touch-none items-center justify-center rounded-full border border-white/15 bg-black/40 backdrop-blur-md"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          joyId.current = e.pointerId;
          updateJoy(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (joyId.current !== e.pointerId) return;
          updateJoy(e.clientX, e.clientY);
        }}
        onPointerUp={endJoy}
        onPointerCancel={endJoy}
      >
        <div className="absolute inset-3 rounded-full border border-white/[0.06]" />
        <div
          className="flex h-12 w-12 items-center justify-center rounded-full border border-gold-400/50 bg-gold-500/25 text-gold-200 shadow-lg backdrop-blur"
          style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
        >
          <Icon name="move" size={18} />
        </div>
        <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/35">Move</span>
      </div>

      {/* look pad */}
      <div
        ref={lookRef}
        className="pointer-events-auto absolute bottom-24 right-5 h-32 w-36 touch-none rounded-3xl border border-white/10 bg-black/30 backdrop-blur-sm"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          lookId.current = e.pointerId;
          lookLast.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (lookId.current !== e.pointerId) return;
          const dx = e.clientX - lookLast.current.x;
          const dy = e.clientY - lookLast.current.y;
          lookLast.current = { x: e.clientX, y: e.clientY };
          touchRuntime.lookDx += dx;
          touchRuntime.lookDy += dy;
        }}
        onPointerUp={() => {
          lookId.current = null;
        }}
        onPointerCancel={() => {
          lookId.current = null;
        }}
      >
        <div className="pointer-events-none flex h-full w-full flex-col items-center justify-center gap-1 text-white/30">
          <Icon name="move-3d" size={20} />
          <span className="text-[9px] font-semibold uppercase tracking-[0.2em]">Look</span>
        </div>
      </div>

      {/* action buttons */}
      <div className="pointer-events-auto absolute bottom-6 right-5 flex flex-col items-end gap-2.5">
        <div className="flex gap-2">
          <button
            onClick={() => {
              setSprintLock((v) => {
                touchRuntime.sprint = !v;
                return !v;
              });
            }}
            className={`flex h-11 w-11 items-center justify-center rounded-full border text-xs font-bold backdrop-blur transition ${
              sprintLock ? "border-gold-400/60 bg-gold-500/25 text-gold-200" : "border-white/15 bg-black/45 text-white/60"
            }`}
            aria-label="Toggle sprint"
          >
            <Icon name="footprints" size={17} />
          </button>
          <button
            onClick={() => {
              audio.jump();
              inputRuntime.jump = true;
            }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-black/45 text-white/70 backdrop-blur active:scale-95"
            aria-label="Jump"
          >
            <Icon name="arrow-up" size={18} />
          </button>
        </div>
        <button
          onClick={() => {
            interactionRuntime.trigger?.();
          }}
          className="flex h-16 w-16 flex-col items-center justify-center gap-0.5 rounded-full border border-gold-400/50 bg-gold-500/20 text-gold-100 shadow-[0_0_28px_-6px_rgba(245,207,107,0.5)] backdrop-blur active:scale-95"
          aria-label="Interact"
        >
          <Icon name="hand" size={20} />
          <span className="text-[9px] font-bold uppercase tracking-[0.12em]">Use</span>
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------------

export function HUD() {
  const player = useGame((s) => s.player);
  const economy = useGame((s) => s.economy);
  const housing = useGame((s) => s.housing);
  const clock = useGame((s) => s.clock);
  const sceneId = useGame((s) => s.scene);
  const xp = useGame((s) => s.xp);
  const reputation = useGame((s) => s.reputation);
  const careerLevel = useGame((s) => s.careerLevel);
  const skillPoints = useGame((s) => s.skillPoints);
  const missions = useGame((s) => s.missions);
  const settings = useGame((s) => s.settings);
  const setSettings = useGame((s) => s.setSettings);
  const weatherKind = useWeather((s) => s.kind);
  const weatherWet = useWeather((s) => s.wetness > 0.3 || s.kind === "rain" || s.kind === "drizzle");
  const weatherIntensity = useWeather((s) => s.intensity);

  const prompt = useUI((s) => s.prompt);
  const notifications = useUI((s) => s.notifications);
  const dismissNotification = useUI((s) => s.dismissNotification);
  const openPanel = useUI((s) => s.openPanel);
  const playerPos = useUI((s) => s.playerPos);
  const showControlsHint = useUI((s) => s.showControlsHint);
  const setShowControlsHint = useUI((s) => s.setShowControlsHint);
  const hudVisible = useUI((s) => s.hudVisible);
  const dialogue = useUI((s) => s.dialogue);
  const cinematic = useUI((s) => s.cinematic);
  const panel = useUI((s) => s.panel);
  const financeTask = useUI((s) => s.financeTask);
  const eventId = useUI((s) => s.eventId);
  const boardResult = useUI((s) => s.boardResult);

  const [isTouch, setIsTouch] = useState(false);
  useEffect(() => {
    setIsTouch(window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window);
  }, []);

  // dismiss controls hint on movement
  useEffect(() => {
    if (!showControlsHint) return;
    const t = window.setTimeout(() => setShowControlsHint(false), 16000);
    return () => window.clearTimeout(t);
  }, [showControlsHint, setShowControlsHint]);

  const overlayOpen = panel !== "none" || !!financeTask || !!eventId || !!boardResult;
  const heavyOverlay = overlayOpen;
  const hideHud = !hudVisible || !!dialogue || !!cinematic || missions === undefined;

  const def = getScene(sceneId);
  const rank = rankName(careerLevel);
  const needXp = xpForLevel(careerLevel);
  const xpPct = Math.min(100, (xp / needXp) * 100);
  const dow = dayOfWeek(clock.day);
  const hour = clock.minutes / 60;
  const isWeekend = dow >= 5;
  const workNow = !isWeekend ? isWorkHours(clock) : false;
  const phase = timePhase(clock.minutes);
  const energyPct = (player.energy / player.maxEnergy) * 100;

  // active missions sorted main -> side -> dynamic
  const activeList = useMemo(() => {
    const order: Record<string, number> = { main: 0, side: 1, dynamic: 2 };
    return Object.keys(missions.active)
      .map((mid) => ({ mid, def: useGame.getState().getMissionDef(mid) }))
      .filter((x): x is { mid: string; def: NonNullable<typeof x.def> } => Boolean(x.def))
      .sort((a, b) => (order[a.def.type] ?? 2) - (order[b.def.type] ?? 2));
  }, [missions.active, missions.chapter]);

  // tracked mission: first main with a current objective, else first
  const tracker = useMemo(() => {
    const game = useGame.getState();
    for (const { mid, def: mdef } of activeList) {
      const cur = game.currentObjective(mid);
      if (!cur) continue;
      const obj = cur.objective;
      const sameScene = !obj.scene || obj.scene === sceneId;
      let target: { x: number; z: number } | null = null;
      if (sameScene) target = objectiveTarget(game, obj, sceneId);
      let dist: number | null = null;
      if (target) dist = Math.hypot(target.x - playerPos[0], target.z - playerPos[1]);
      return {
        missionId: mid,
        title: mdef.title,
        type: mdef.type,
        chapter: mdef.chapter,
        objective: obj,
        doneCount: Object.values(missions.active[mid]?.objectives ?? {}).filter((o) => o.done).length,
        total: mdef.objectives.length,
        sameScene,
        sceneName: obj.scene ? getScene(obj.scene).name : null,
        dist,
      };
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeList, sceneId, playerPos, missions.active]);

  if (hideHud || !hudVisible) return null;

  const togglePanel = (p: "map" | "journal" | "inventory" | "skills") => {
    audio.click();
    openPanel(p);
  };

  return (
    <>
      <div className={`pointer-events-none fixed inset-0 z-30 select-none transition-opacity duration-300 ${heavyOverlay ? "opacity-0" : "opacity-100"}`}>
        {/* ---------------- top-left: character + world clock ---------------- */}
        <div className="absolute left-4 top-4 flex flex-col gap-2 sm:left-5 sm:top-5">
          <div className="hud-chip pointer-events-auto flex items-center gap-3 rounded-2xl p-2.5 pr-4">
            <button onClick={() => togglePanel("inventory")} className="relative flex-none" title="Open briefcase (I)">
              <Portrait appearance={player.appearance} outfitMode={player.outfitMode} size={52} accent="#e3b341" rounded="rounded-xl" />
              <span className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-[#0a0e16] bg-gold-500 px-1 font-mono text-[10px] font-bold text-[#1b1405]">
                {careerLevel}
              </span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold leading-tight text-white">{player.name || "Analyst"}</span>
                <Pill tone="gold" className="hidden sm:inline-flex">{rank}</Pill>
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-white/40">
                <span className="sm:hidden">{rank}</span>
                <span className="hidden font-mono sm:inline">{player.employeeId}</span>
                <span className="hidden text-white/20 sm:inline">·</span>
                <span className="flex items-center gap-1 text-gold-300/80">
                  <Icon name="building-2" size={11} /> {def.name}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <StatBar value={xp} max={Math.max(1, needXp)} color="#f5cf6b" height={4} className="w-28 sm:w-36" />
                <span className="font-mono text-[10px] text-white/35">
                  {xp}/{needXp} XP
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pl-1">
            <div className="hud-chip pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1.5">
              <Icon name={phase === "night" || phase === "evening" ? "moon" : "sun"} size={13} className="text-gold-300" />
              <span className="text-[11px] font-medium text-white/75">
                Day {clock.day} · {DAY_NAMES[dow]}
              </span>
              <span className="h-3 w-px bg-white/10" />
              <span className="font-mono text-[11px] tabular-nums text-gold-200/90">{formatClock(clock.minutes)}</span>
              <span className="hidden text-[10px] uppercase tracking-[0.12em] text-white/30 sm:inline">{PHASE_LABEL[phase]}</span>
              {!workNow && !isWeekend && hour < 9 && <Pill tone="amber">Before work</Pill>}
              {isWeekend && <Pill tone="blue">Weekend</Pill>}
            </div>
            {settings.weatherEnabled && (
              <div
                className={`hud-chip pointer-events-auto flex items-center gap-2 rounded-full px-3 py-1.5 transition ${
                  weatherWet ? "border-sky-300/25" : ""
                }`}
                title={def.kind === "city" ? "Live district weather" : "Weather outside — step out to feel it"}
              >
                <Icon
                  name={weatherIcon(weatherKind)}
                  size={13}
                  className={weatherWet ? "text-sky-300" : weatherKind === "clear" ? "text-gold-300" : "text-white/55"}
                />
                <span className="text-[11px] font-medium text-white/70">
                  {settings.ambientEffects ? weatherLabel(weatherKind) : "Weather muted"}
                </span>
                {weatherWet && def.kind === "city" && (
                  <span className="flex items-center gap-1 font-mono text-[10px] text-sky-200/70">
                    <Icon name="droplets" size={10} /> {Math.round(Math.max(weatherWet ? weatherIntensity * 100 : 0, 0))}%
                  </span>
                )}
              </div>
            )}
            {skillPoints > 0 && (
              <button
                onClick={() => togglePanel("skills")}
                className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-signal-blue/35 bg-signal-blue/15 px-3 py-1.5 text-[11px] font-semibold text-sky-200 backdrop-blur transition hover:bg-signal-blue/25"
              >
                <Icon name="sparkles" size={12} /> {skillPoints} skill point{skillPoints > 1 ? "s" : ""}
              </button>
            )}
          </div>
        </div>

        {/* ---------------- top-right: vitals + menu buttons ---------------- */}
        <div className="absolute right-4 top-4 flex flex-col items-end gap-2 sm:right-5 sm:top-5">
          <div className="hud-chip pointer-events-auto flex items-center gap-4 rounded-2xl px-4 py-2.5">
            <div className="text-right">
              <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/35">Cash</div>
              <div className="font-mono text-base font-semibold leading-tight text-gold-300">{inr(economy.money)}</div>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="hidden text-right sm:block">
              <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/35">Savings</div>
              <div className="font-mono text-xs leading-tight text-white/60">{inr(economy.savings)}</div>
            </div>
            <div className="hidden h-8 w-px bg-white/10 sm:block" />
            <div className="hidden text-right md:block">
              <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-white/35">Reputation</div>
              <div className="font-mono text-xs leading-tight text-sky-200">{Math.round(reputation)} / 100</div>
            </div>
            {settings.showFps && (
              <>
                <div className="hidden h-8 w-px bg-white/10 sm:block" />
                <FpsMeter />
              </>
            )}
          </div>

          <div className="hud-chip pointer-events-auto flex w-[260px] flex-col gap-2 rounded-2xl px-3.5 py-2.5 sm:w-[300px]">
            <div className="flex items-center gap-2.5">
              <Icon name="zap" size={13} className={energyPct < 20 ? "text-signal-red" : "text-amber-300"} />
              <span className="w-11 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">Energy</span>
              <StatBar value={player.energy} max={player.maxEnergy} color={energyPct < 20 ? "#ff6b6b" : energyPct < 45 ? "#ffb454" : "#f5cf6b"} height={5} className="flex-1" />
              <span className={`w-8 text-right font-mono text-[10px] ${energyPct < 20 ? "text-signal-red" : "text-white/55"}`}>{Math.round(player.energy)}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Icon name="brain" size={13} className={player.stress > 70 ? "text-signal-red" : "text-rose-300/80"} />
              <span className="w-11 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">Stress</span>
              <StatBar value={player.stress} max={100} color={player.stress > 70 ? "#ff6b6b" : player.stress > 40 ? "#f0a6c8" : "#7bd4a4"} height={5} className="flex-1" />
              <span className="w-8 text-right font-mono text-[10px] text-white/55">{Math.round(player.stress)}</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={() => {
                const next = !settings.muted;
                setSettings({ muted: next });
                if (!next) audio.click();
              }}
              title={settings.muted ? "Unmute audio" : "Mute audio"}
              aria-label={settings.muted ? "Unmute audio" : "Mute audio"}
              aria-pressed={settings.muted}
              className={`flex h-10 w-10 items-center justify-center rounded-xl border backdrop-blur-md transition ${
                settings.muted
                  ? "border-signal-red/40 bg-signal-red/15 text-rose-200"
                  : "border-white/10 bg-[#070b12]/80 text-white/60 hover:border-white/25 hover:text-white"
              }`}
            >
              <Icon name={settings.muted ? "volume-x" : "volume-2"} size={17} />
            </button>
            {(
              [
                ["map", "map", "Map", "M"],
                ["journal", "book-open", "Journal", "J"],
                ["inventory", "briefcase", "Briefcase", "I"],
                ["pause", "menu", "Menu", "Esc"],
              ] as const
            ).map(([p, icon, label, key]) => (
              <button
                key={p}
                onClick={() => {
                  if (p === "pause") {
                    audio.click();
                    openPanel("pause");
                  } else togglePanel(p);
                }}
                title={`${label} (${key})`}
                className="group relative flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-[#070b12]/80 text-white/60 backdrop-blur-md transition hover:border-white/25 hover:text-white"
              >
                <Icon name={icon} size={17} />
                <span className="absolute -bottom-0.5 -right-0.5 hidden rounded border border-white/10 bg-[#0b101a] px-1 font-mono text-[8px] text-white/40 group-hover:block">
                  {key}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ---------------- mission tracker ---------------- */}
        <div className="absolute right-4 top-[204px] w-[260px] sm:right-5 sm:top-[206px] sm:w-[300px]">
          {tracker ? (
            <motion.div
              key={tracker.missionId}
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
              className="hud-chip pointer-events-auto overflow-hidden rounded-2xl"
            >
              <div className="h-[2px] w-full bg-gradient-to-r from-gold-500/80 via-gold-500/20 to-transparent" />
              <button
                className="w-full p-3.5 text-left"
                onClick={() => {
                  audio.click();
                  openPanel("journal");
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Pill tone={tracker.type === "main" ? "gold" : tracker.type === "side" ? "violet" : "blue"}>
                      {tracker.type === "main" ? `Chapter ${tracker.chapter}` : tracker.type === "side" ? "Side case" : "Favour"}
                    </Pill>
                  </div>
                  <span className="font-mono text-[10px] text-white/35">
                    {tracker.doneCount}/{tracker.total}
                  </span>
                </div>
                <div className="mt-2 truncate text-[13px] font-semibold leading-tight text-white">{tracker.title}</div>
                <div className="mt-1.5 flex items-start gap-2">
                  <span className="mt-[5px] flex h-3 w-3 flex-none items-center justify-center rounded-[4px] border border-gold-400/60 bg-gold-500/15">
                    <span className="h-1 w-1 rounded-full bg-gold-300" />
                  </span>
                  <span className="text-xs leading-snug text-white/70">{tracker.objective.text}</span>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  {tracker.sameScene ? (
                    tracker.dist !== null ? (
                      <span className="flex items-center gap-1.5 font-mono text-[11px] text-gold-300/85">
                        <Icon name="navigation" size={11} />
                        {Math.round(tracker.dist)} m
                      </span>
                    ) : (
                      <span className="text-[11px] text-white/35">Explore {def.name}</span>
                    )
                  ) : (
                    <span className="flex items-center gap-1.5 text-[11px] text-sky-200/80">
                      <Icon name="map-pin" size={11} /> Go to {tracker.sceneName}
                    </span>
                  )}
                  {tracker.objective.optional && <span className="text-[10px] uppercase tracking-[0.14em] text-white/30">Optional</span>}
                </div>
              </button>
              {activeList.length > 1 && (
                <div className="border-t border-white/[0.06] px-3.5 py-2 text-[10px] uppercase tracking-[0.14em] text-white/30">
                  +{activeList.length - 1} more active · press J
                </div>
              )}
            </motion.div>
          ) : (
            <div className="hud-chip rounded-2xl p-3.5 text-xs text-white/45">
              <div className="mb-1 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-300/70">
                <Icon name="compass" size={12} /> Free roam
              </div>
              No active assignment. Talk to people or check the notice boards.
            </div>
          )}
        </div>

        {/* ---------------- notifications ---------------- */}
        <div className="pointer-events-none absolute right-4 top-[378px] flex w-[260px] flex-col gap-2 sm:right-5 sm:top-[382px] sm:w-[300px]">
          <AnimatePresence>
            {notifications.map((n) => {
              const s = TONE_STYLE[n.tone] ?? TONE_STYLE.info;
              return (
                <motion.button
                  key={n.id}
                  layout
                  initial={{ opacity: 0, x: 26, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: 30, scale: 0.96 }}
                  transition={{ duration: 0.24 }}
                  onClick={() => dismissNotification(n.id)}
                  className={`pointer-events-auto flex w-full items-start gap-2.5 rounded-xl border ${s.border} ${s.bg} p-3 text-left backdrop-blur-xl`}
                >
                  <span className={`mt-0.5 flex-none ${s.text}`}>
                    <Icon name={n.icon ?? s.icon} size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-xs font-semibold ${s.text}`}>{n.title}</span>
                    {n.body && <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-white/50">{n.body}</span>}
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>

        {/* ---------------- bottom-left: minimap + location ---------------- */}
        <div className="absolute bottom-4 left-4 hidden flex-col gap-2 sm:bottom-5 sm:left-5 lg:flex">
          <Minimap />
          <div className="hud-chip hidden max-w-[172px] rounded-xl px-3 py-2 sm:block">
            <div className="truncate text-[11px] font-semibold text-white/80">{def.name}</div>
            <div className="truncate text-[10px] text-white/35">{def.subtitle}</div>
          </div>
        </div>

        {/* ---------------- bottom-center: interaction prompt ---------------- */}
        <AnimatePresence>
          {prompt && !overlayOpen && (
            <motion.div
              key={prompt.text}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="absolute bottom-24 left-1/2 z-20 -translate-x-1/2 sm:bottom-14"
            >
              <div className="flex items-center gap-3 rounded-2xl border border-gold-500/30 bg-[#070b12]/85 py-2 pl-2 pr-4 shadow-[0_16px_50px_-16px_rgba(0,0,0,0.9)] backdrop-blur-xl">
                <span className="flex h-9 min-w-9 items-center justify-center rounded-xl border border-gold-300/50 bg-gradient-to-b from-gold-400 to-gold-500 px-2 font-mono text-sm font-bold text-[#1b1405] shadow">
                  {isTouch ? <Icon name="hand" size={16} /> : "E"}
                </span>
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.18em] text-gold-300/70">
                    {prompt.key === "talk" ? "Conversation" : "Interact"}
                  </div>
                  <div className="text-sm font-semibold leading-tight text-white">{prompt.text}</div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ---------------- controls hint ---------------- */}
        <AnimatePresence>
          {showControlsHint && !overlayOpen && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="pointer-events-auto absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-4 rounded-full border border-white/10 bg-[#070b12]/80 px-4 py-2 text-[11px] text-white/45 backdrop-blur-xl md:flex"
            >
              <span className="flex items-center gap-1.5"><KeyCap>W</KeyCap><KeyCap>A</KeyCap><KeyCap>S</KeyCap><KeyCap>D</KeyCap> Move</span>
              <span className="flex items-center gap-1.5"><KeyCap>Shift</KeyCap> Sprint</span>
              <span className="flex items-center gap-1.5"><KeyCap>E</KeyCap> Interact</span>
              <span className="flex items-center gap-1.5"><KeyCap>Space</KeyCap> Jump</span>
              <span className="flex items-center gap-1.5"><KeyCap>M</KeyCap> Map</span>
              <button
                className="ml-1 text-white/30 underline decoration-white/20 underline-offset-2 hover:text-white/70"
                onClick={() => setShowControlsHint(false)}
              >
                Hide
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* low energy warning */}
        <AnimatePresence>
          {energyPct < 15 && !overlayOpen && !prompt && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 items-center gap-2 rounded-full border border-signal-red/30 bg-signal-red/10 px-4 py-2 text-xs text-red-100 backdrop-blur md:flex"
            >
              <Icon name="battery-warning" size={14} /> Running on fumes — grab a coffee, eat something, or head home to sleep.
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* mobile map button (since minimap is hidden on small screens) */}
      {isTouch && !heavyOverlay && (
        <div className="pointer-events-auto fixed left-5 top-5 z-30 flex gap-2">
          <button onClick={() => togglePanel("map")} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white/70 backdrop-blur" aria-label="Map">
            <Icon name="map" size={17} />
          </button>
          <button onClick={() => togglePanel("journal")} className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-black/50 text-white/70 backdrop-blur" aria-label="Journal">
            <Icon name="book-open" size={17} />
          </button>
        </div>
      )}
      {isTouch && !heavyOverlay && <TouchControls />}
    </>
  );
}
