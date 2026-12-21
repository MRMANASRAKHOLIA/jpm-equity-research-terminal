"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { CINEMATICS } from "@/game/data/cinematics";
import { getScene } from "@/game/data/scenes";
import { collidesAt } from "@/game/systems/collision";
import { cameraRuntime, playerRuntime } from "@/game/systems/runtime";
import { npcPositions } from "./npcRegistry";
import { useWeather } from "@/game/systems/weather";
import { useAtmosphere } from "./atmosphereStore";

function smooth(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const endedKey = useRef<string>("");
  const lastVersion = useRef<number>(-1);
  const cinePos = useRef(new THREE.Vector3());
  const dialogueInit = useRef(false);
  const dialogueAnchor = useRef(new THREE.Vector3());
  const fovRef = useRef(52);
  const shakeT = useRef(0);
  const prevFlash = useRef(0);
  const dialogueKey = useRef<string>("");
  const dialogueStart = useRef<number>(0);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const ui = useUI.getState();
    const game = useGame.getState();
    const settings = game.settings;

    // shared smooth-FOV helper
    const setFov = (target: number, speed: number) => {
      const cur = fovRef.current;
      const next = cur + (target - cur) * (1 - Math.exp(-dt * speed));
      if (Math.abs(next - camera.fov) > 0.01) {
        fovRef.current = next;
        camera.fov = next;
        camera.updateProjectionMatrix();
      }
    };

    // lightning / thunder camera kick (respects Camera shake setting + ambient effects)
    const atmoFlash = useAtmosphere.getState().flash;
    if (settings.ambientEffects && atmoFlash > prevFlash.current + 0.2) {
      shakeT.current = Math.max(shakeT.current, 0.45);
    }
    prevFlash.current = atmoFlash;
    shakeT.current = Math.max(0, shakeT.current - dt * 1.6);

    const targetX = playerRuntime.x;
    const targetY = playerRuntime.y + 1.55;
    const targetZ = playerRuntime.z;

    // ------------------------------------------------------------- cinematics
    if (ui.cinematic) {
      const def = CINEMATICS[ui.cinematic];
      if (!def) {
        ui.clearCinematic();
        return;
      }
      const elapsed = Math.max(0, (Date.now() - ui.cinematicStartedAt) / 1000);
      const total = def.shots.reduce((s, shot) => s + shot.duration, 0);
      if (elapsed >= total) {
        const key = `${ui.cinematic}:${ui.cinematicStartedAt}`;
        if (endedKey.current !== key) {
          endedKey.current = key;
          game.onCinematicEnd(ui.cinematic);
        }
        return;
      }
      let acc = 0;
      let idx = 0;
      for (let i = 0; i < def.shots.length; i++) {
        if (elapsed < acc + def.shots[i].duration) {
          idx = i;
          break;
        }
        acc += def.shots[i].duration;
        idx = i;
      }
      const shot = def.shots[idx];
      const local = Math.max(0, Math.min(1, (elapsed - acc) / shot.duration));
      const e = smooth(local);
      const from = shot.from;
      const to = shot.to ?? shot.from;
      // handheld drift + breathing push-in so static shots still feel alive
      const drift = 0.11;
      const px = from[0] + (to[0] - from[0]) * e + Math.sin(elapsed * 0.9) * drift - (shot.lookAt[0] - from[0]) * 0.025 * e;
      const py = from[1] + (to[1] - from[1]) * e + Math.sin(elapsed * 0.7 + 1.3) * drift * 0.5;
      const pz = from[2] + (to[2] - from[2]) * e + Math.cos(elapsed * 0.8) * drift - (shot.lookAt[2] - from[2]) * 0.025 * e;
      camera.position.set(px, py, pz);
      camera.lookAt(shot.lookAt[0], shot.lookAt[1], shot.lookAt[2]);
      // subtle roll so handheld frame isn't perfectly level
      camera.rotateZ(Math.sin(elapsed * 0.5) * 0.004);
      setFov(44, 4);
      dialogueInit.current = false;
      return;
    }

    // ------------------------------------------------------------- dialogue framing
    if (ui.dialogue && game.started) {
      const npc = npcPositions.find((n) => n.id === ui.dialogue!.npcId && n.scene === game.scene);
      const nx = npc?.x ?? targetX;
      const nz = npc?.z ?? targetZ - 1.4;
      const dx = nx - targetX;
      const dz = nz - targetZ;
      const len = Math.hypot(dx, dz) || 1;
      const dirX = dx / len;
      const dirZ = dz / len;
      // right vector of the player->npc line
      const rightX = -dirZ;
      const rightZ = dirX;
      const dKey = `${ui.dialogue.npcId}:${ui.dialogue.nodeId}`;
      if (dialogueKey.current !== dKey) {
        dialogueKey.current = dKey;
        dialogueStart.current = performance.now();
        dialogueInit.current = false;
      }
      // alternate between over-the-shoulder shot and a closer, frontal two-shot
      // across conversation beats; the opening lines always use OTS.
      const beat = Math.floor(Math.max(0, performance.now() - dialogueStart.current) / 9000);
      const frontal = beat > 0 && beat % 2 === 1;
      const sceneDef = getScene(game.scene);
      let side = 1;
      if (collidesAt(sceneDef, targetX + rightX * 1.0 - dirX * 0.8, targetZ + rightZ * 1.0 - dirZ * 0.8, 0.3)) side = -1;
      if (frontal) {
        // two-shot from slightly beside the player, looking at the NPC
        const cx = targetX - dirX * 0.55 - rightX * side * 0.95;
        const cz = targetZ - dirZ * 0.55 - rightZ * side * 0.95;
        const safeX = collidesAt(sceneDef, cx, cz, 0.28) ? targetX - dirX * 1.5 : cx;
        const safeZ = collidesAt(sceneDef, cx, cz, 0.28) ? targetZ - dirZ * 1.5 : cz;
        tmpA.set(safeX, playerRuntime.y + 1.64, safeZ);
        tmpB.set(nx - dirX * 0.3, 1.28, nz - dirZ * 0.3);
      } else {
        tmpA.set(
          targetX - dirX * 1.55 + rightX * side * 1.05,
          playerRuntime.y + 1.82,
          targetZ - dirZ * 1.55 + rightZ * side * 1.05
        );
        // aim below head height so the speakers sit in the upper half of the frame,
        // clear of the dialogue panel that covers the lower part of the screen
        tmpB.set(nx - dirX * 0.3, 1.12, nz - dirZ * 0.3);
      }
      if (!dialogueInit.current) {
        dialogueInit.current = true;
        dialogueAnchor.current.copy(tmpB);
      }
      const k = 1 - Math.exp(-dt * 3.2);
      camera.position.lerp(tmpA, k);
      dialogueAnchor.current.lerp(tmpB, k);
      camera.lookAt(dialogueAnchor.current);
      setFov(frontal ? 47 : 49, 3.5);
      return;
    }
    dialogueInit.current = false;
    dialogueKey.current = "";

    // ------------------------------------------------------------- third-person orbit
    if (!game.started) return;
    const sceneDef = getScene(game.scene);
    const pitch = cameraRuntime.pitch;
    const yaw = cameraRuntime.yaw;
    const sprintKick = playerRuntime.sprinting ? 5.5 : playerRuntime.speed > 4 ? 2.5 : 0;
    const baseDist = cameraRuntime.distance;
    const dist = baseDist + (playerRuntime.sprinting ? 0.45 : 0);
    const horiz = Math.cos(pitch) * dist;
    const vert = Math.sin(pitch) * dist + 0.25;
    const offX = -Math.sin(yaw) * horiz;
    const offZ = -Math.cos(yaw) * horiz;

    // camera collision: walk from the target outward until a collider is hit
    let maxT = 1;
    const steps = 14;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const sx = targetX + offX * t;
      const sz = targetZ + offZ * t;
      const sy = targetY + vert * t;
      if (sy < 3.25 && collidesAt(sceneDef, sx, sz, 0.26)) {
        maxT = Math.max(0.12, (i - 1) / steps);
        break;
      }
    }
    cameraRuntime.actualDistance += (dist * maxT - cameraRuntime.actualDistance) * Math.min(1, dt * 9);
    const ratio = cameraRuntime.actualDistance / Math.max(0.001, dist);
    let camY = targetY + vert * ratio;
    if (sceneDef.ceiling) camY = Math.min(camY, 3.18);
    camY = Math.max(0.55, camY);
    tmpA.set(targetX + offX * ratio, camY, targetZ + offZ * ratio);

    // snap on scene changes, otherwise smooth follow
    if (lastVersion.current !== game.sceneVersion) {
      lastVersion.current = game.sceneVersion;
      camera.position.copy(tmpA);
    } else {
      camera.position.lerp(tmpA, 1 - Math.exp(-dt * 16));
    }
    // camera shake: gentle handheld sway + thunder rumble
    if (settings.cameraShake !== false) {
      const sway = 0.006;
      const rumble = shakeT.current * 0.045;
      camera.position.x += Math.sin(shakeT.current * 80) * rumble + Math.sin(performance.now() * 0.0011) * sway;
      camera.position.y += Math.cos(shakeT.current * 67) * rumble * 0.6;
    }
    camera.lookAt(targetX, targetY - 0.08 + cameraRuntime.pitch * 0.25, targetZ);
    setFov(52 + sprintKick, 6);
    cinePos.current.copy(camera.position);
  });

  return null;
}
