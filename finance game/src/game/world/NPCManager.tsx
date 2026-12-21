"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import type { CharacterDef, SceneId, Vec3 } from "@/game/types";
import { CHARACTERS } from "@/game/data/characters";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { getScene } from "@/game/data/scenes";
import { anchorPosition, resolveSchedule } from "@/game/systems/clock";
import { findPath } from "@/game/systems/nav";
import { collidesAt, nearestFree } from "@/game/systems/collision";
import { CharacterModel, makeMotion, type CharacterMotion } from "./CharacterModel";
import { makeNameplateTexture } from "./textures";
import { npcPositions, type NpcPosition } from "./npcRegistry";
import { playerRuntime } from "@/game/systems/runtime";

const nameplateCache = new Map<string, THREE.Texture | null>();
function getNameplate(c: CharacterDef): THREE.Texture | null {
  if (nameplateCache.has(c.id)) return nameplateCache.get(c.id) ?? null;
  const tex = makeNameplateTexture(c.name, c.role, c.accentColor);
  nameplateCache.set(c.id, tex);
  return tex;
}

function angleLerp(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, t);
}

function isSocialActivity(activity: string): boolean {
  return activity === "chat" || activity === "meeting" || activity === "lunch" || activity === "coffee";
}

function NpcActor({ c }: { c: CharacterDef }) {
  const group = useRef<THREE.Group>(null);
  const modelWrap = useRef<THREE.Group>(null);
  const motion = useMemo<CharacterMotion>(() => makeMotion("idle"), []);
  const plate = useMemo(() => getNameplate(c), [c]);
  const dialogueNpc = useUI((s) => s.dialogue?.npcId ?? null);

  const stateRef = useRef({
    x: 0,
    z: 0,
    yaw: 0,
    inited: false,
    visible: false,
    path: [] as Vec3[],
    pathIdx: 0,
    key: "",
    prevScene: "" as SceneId | "",
    prevDay: 0,
    moving: false,
    arrivalT: 0,
    waveT: 0,
    waveCooldown: 0,
    nearPlayer: false,
    blockedT: 0,
  });

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const g = group.current;
    if (!g) return;
    const st = stateRef.current;
    const game = useGame.getState();
    const ui = useUI.getState();
    const hiddenByOverlay = !!ui.cinematic || !game.started;

    const currentScene = game.scene;
    const sceneDef = getScene(currentScene);
    const fallbackAnchor = c.homeAnchor ?? c.schedule[0]?.anchor ?? "reception";
    const resolved = resolveSchedule(c.schedule, c.homeScene, game.clock, fallbackAnchor);

    const reg = npcPositions.find((n) => n.id === c.id);
    if (hiddenByOverlay || resolved.scene !== currentScene) {
      if (st.visible) {
        st.visible = false;
        g.visible = false;
      }
      if (reg) {
        reg.scene = resolved.scene;
        reg.activity = resolved.activity;
      }
      return;
    }

    const target = anchorPosition(sceneDef, resolved.anchor, c.id);
    const freeTarget = nearestFree(sceneDef, target[0], target[2], 0.4);
    const key = `${currentScene}|${resolved.scene}|${resolved.anchor}|${resolved.activity}|${game.clock.day}`;
    const sceneChanged = st.prevScene !== currentScene;
    const dayChanged = st.prevDay !== game.clock.day;

    if (st.key !== key || !st.inited) {
      st.key = key;
      if (!st.inited || sceneChanged || dayChanged || Math.hypot(st.x - freeTarget.x, st.z - freeTarget.z) > 40) {
        // snap to destination
        st.x = freeTarget.x;
        st.z = freeTarget.z;
        st.path = [];
        st.pathIdx = 0;
        st.yaw = 0;
        st.moving = false;
      } else {
        // walk via A* around colliders
        try {
          const path = findPath(sceneDef, [st.x, 0, st.z], [freeTarget.x, 0, freeTarget.z]);
          st.path = path;
          st.pathIdx = 0;
        } catch {
          st.path = [];
        }
      }
      st.inited = true;
      st.prevScene = currentScene;
      st.prevDay = game.clock.day;
    }

    // ---- move along path
    const speed = resolved.activity === "walk" ? 2.6 : 2.1;
    let remaining = speed * dt;
    st.moving = false;
    let guard = 0;
    while (st.pathIdx < st.path.length && remaining > 0 && guard++ < 6) {
      const wp = st.path[st.pathIdx];
      const dx = wp[0] - st.x;
      const dz = wp[2] - st.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.06) {
        st.pathIdx += 1;
        continue;
      }
      st.moving = true;
      const step = Math.min(remaining, d);
      const nx = st.x + (dx / d) * step;
      const nz = st.z + (dz / d) * step;
      if (!collidesAt(sceneDef, nx, nz, 0.34, true)) {
        st.x = nx;
        st.z = nz;
      } else {
        // blocked: clear the path and retry shortly
        st.path = [];
        st.pathIdx = 0;
        st.blockedT = 0.8;
        break;
      }
      remaining -= step;
      st.yaw = angleLerp(st.yaw, Math.atan2(dx, dz), dt * 9);
      if (step >= d - 0.001) st.pathIdx += 1;
    }

    // ---- retry path after being blocked
    if (st.blockedT > 0) {
      st.blockedT = Math.max(0, st.blockedT - dt);
      if (st.blockedT === 0 && !st.moving) {
        const remainingDist = Math.hypot(freeTarget.x - st.x, freeTarget.z - st.z);
        if (remainingDist > 0.45) {
          try {
            st.path = findPath(sceneDef, [st.x, 0, st.z], [freeTarget.x, 0, freeTarget.z]);
            st.pathIdx = 0;
          } catch {
            st.blockedT = 1.4;
          }
        }
      }
    }

    // ---- greeting wave + facing + ambient socialising
    const talking = dialogueNpc === c.id;
    const prx = playerRuntime.x;
    const prz = playerRuntime.z;
    const distToPlayer = Math.hypot(prx - st.x, prz - st.z);
    if (st.waveCooldown > 0) st.waveCooldown = Math.max(0, st.waveCooldown - dt);
    if (st.waveT > 0) st.waveT = Math.max(0, st.waveT - dt);
    const nearPlayer = distToPlayer < 3.4;
    if (nearPlayer && !st.nearPlayer && !talking && st.waveCooldown <= 0) {
      st.waveT = 1.25;
      st.waveCooldown = 26;
    }
    st.nearPlayer = nearPlayer;

    let partner: NpcPosition | null = null;
    if (!st.moving && !talking && isSocialActivity(resolved.activity)) {
      let best = 3.5;
      for (const other of npcPositions) {
        if (other.id === c.id || other.scene !== currentScene) continue;
        const dd = Math.hypot(other.x - st.x, other.z - st.z);
        if (dd > 0.25 && dd < best) {
          best = dd;
          partner = other;
        }
      }
    }
    const socializing = !!partner && !talking && distToPlayer > 2.4;

    if (talking) {
      st.yaw = angleLerp(st.yaw, Math.atan2(prx - st.x, prz - st.z), dt * 8);
    } else if (socializing && partner) {
      st.yaw = angleLerp(st.yaw, Math.atan2(partner.x - st.x, partner.z - st.z), dt * 3.2);
    } else if (!st.moving && distToPlayer < 4.2) {
      st.yaw = angleLerp(st.yaw, Math.atan2(prx - st.x, prz - st.z), dt * 3.5);
    }

    // ---- apply transform
    if (!st.visible) {
      st.visible = true;
      g.visible = true;
    }
    g.position.set(st.x, 0, st.z);
    g.rotation.y = st.yaw;

    // ---- motion for the procedural rig
    const now = performance.now() / 1000;
    const convoBeat = Math.sin(now * 0.85 + c.id.charCodeAt(0) * 1.7) > 0.1;
    const seedBeat = Math.sin(now * 0.42 + c.id.charCodeAt(1) * 2.3);
    const act = resolved.activity;
    motion.speed = st.moving ? speed : 0;
    motion.activity = st.moving ? "walk" : (act as CharacterMotion["activity"]);
    motion.talking = talking || (socializing && convoBeat);
    motion.presenting = !st.moving && act === "present" && !talking;
    motion.acknowledge = st.waveT > 0 && !talking && !st.moving && !socializing;
    motion.typing = !st.moving && act === "work" && seedBeat > -0.45;
    motion.phone = !st.moving && !talking && ((act === "relax" && seedBeat > 0.35) || (act === "shop" && seedBeat > 0.72 && currentScene !== "city"));
    motion.think = !st.moving && !talking && !motion.typing && (act === "meeting" ? seedBeat > 0.5 : act === "work" && seedBeat > 0.55);
    motion.armsCrossed = !st.moving && !talking && !motion.typing && !motion.phone && (act === "meeting" ? seedBeat < -0.35 : act === "relax" && seedBeat < -0.25);
    motion.eyeContact = talking ? 1 : nearPlayer && !st.moving ? 0.55 : socializing ? 0.75 : 0;
    motion.celebrate = !st.moving && !talking && act === "chat" && seedBeat > 0.86 && socializing;

    // ---- registry
    if (reg) {
      reg.x = st.x;
      reg.z = st.z;
      reg.scene = currentScene;
      reg.activity = st.moving ? "walk" : (resolved.activity as NpcPosition["activity"]);
    }
  });

  const height = c.appearance.height;
  const talkingToPlayer = dialogueNpc === c.id;
  const rel = useGame((s) => s.relationships[c.id]);
  const mood = talkingToPlayer
    ? (rel?.rivalry ?? 0) > 45
      ? "skeptical"
      : (rel?.friendship ?? c.traits.warmth) >= 58
        ? "happy"
        : c.traits.formality >= 70
          ? "confident"
          : "neutral"
    : "neutral";
  return (
    <group ref={group} visible={false}>
      <group ref={modelWrap}>
        <CharacterModel appearance={c.appearance} outfitMode="formal" motion={motion} seed={c.id.charCodeAt(0)} mood={mood} />
      </group>
      {plate && (
        <Billboard position={[0, 2.02 * Math.max(0.92, height), 0]} follow>
          <mesh>
            <planeGeometry args={[1.82, 0.546]} />
            <meshBasicMaterial map={plate} transparent depthWrite={false} toneMapped={false} />
          </mesh>
        </Billboard>
      )}
    </group>
  );
}

export function NPCManager() {
  useEffect(() => {
    npcPositions.length = 0;
    for (const c of CHARACTERS) {
      npcPositions.push({ id: c.id, x: 0, z: 0, scene: "city", activity: "idle" });
    }
    return () => {
      npcPositions.length = 0;
    };
  }, []);

  return (
    <>
      {CHARACTERS.map((c) => (
        <NpcActor key={c.id} c={c} />
      ))}
    </>
  );
}
