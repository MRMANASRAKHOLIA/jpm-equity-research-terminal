"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { CHARACTER_MAP } from "@/game/data/characters";
import { getScene, getSpawn } from "@/game/data/scenes";
import { collidesAt, nearestFree, resolveMovement, PLAYER_RADIUS } from "@/game/systems/collision";
import { handleInteract, handleNpc, isInteractableAvailable } from "@/game/systems/interactions";
import { audio } from "@/game/systems/audio";
import {
  cameraRuntime,
  controlRuntime,
  inputRuntime,
  interactionRuntime,
  playerRuntime,
  touchRuntime,
} from "@/game/systems/runtime";
import { CharacterModel, makeMotion } from "./CharacterModel";
import { npcPositions } from "./npcRegistry";
import { useWeather } from "@/game/systems/weather";

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Pick a material-appropriate footstep profile for the current floor. */
function surfaceFor(def: ReturnType<typeof getScene>): "indoor" | "outdoor" | "marble" | "wood" | "carpet" | "concrete" | "wet" | "tile" {
  if (def.kind === "city") {
    return useWeather.getState().wetness > 0.32 ? "wet" : "concrete";
  }
  switch (def.id) {
    case "apartment":
    case "cafe":
    case "restaurant":
    case "hq_exec":
      return "wood";
    case "hq_lobby":
    case "bank":
    case "conference":
      return "marble";
    case "hq_office":
      return "carpet";
    case "mall":
    case "school":
      return "tile";
    case "startup":
      return "concrete";
    default:
      return "indoor";
  }
}

export function Player() {
  const player = useGame((s) => s.player);
  const sceneId = useGame((s) => s.scene);
  const spawn = useGame((s) => s.spawn);
  const sceneVersion = useGame((s) => s.sceneVersion);
  const gl = useThree((s) => s.gl);

  const visual = useRef<THREE.Group>(null);
  const modelGroup = useRef<THREE.Group>(null);
  const motion = useMemo(() => makeMotion("idle"), []);
  const keys = useRef<Set<string>>(new Set());
  const jumpQueued = useRef(false);
  const dragPointer = useRef(false);
  const vy = useRef(0);
  const grounded = useRef(true);
  const stepAcc = useRef(0);
  const scanAcc = useRef(0);
  const locAcc = useRef(0);
  const camExtra = useRef({ yaw: 0 });

  // ------------------------------------------------------------- teleport on scene/spawn change
  useEffect(() => {
    const def = getScene(sceneId);
    const sp = getSpawn(sceneId, spawn);
    const free = nearestFree(def, sp.position[0], sp.position[2], PLAYER_RADIUS);
    playerRuntime.x = free.x;
    playerRuntime.z = free.z;
    playerRuntime.y = 0;
    playerRuntime.yaw = sp.rotation;
    playerRuntime.speed = 0;
    vy.current = 0;
    grounded.current = true;
    cameraRuntime.yaw = sp.rotation;
    cameraRuntime.pitch = 0.3;
    cameraRuntime.distance = def.kind === "city" ? 7.2 : 5.6;
    cameraRuntime.actualDistance = cameraRuntime.distance;
    cameraRuntime.targetX = free.x;
    cameraRuntime.targetZ = free.z;
    camExtra.current.yaw = sp.rotation;
    interactionRuntime.target = null;
    useUI.getState().setPrompt(null);
  }, [sceneId, spawn, sceneVersion]);

  // ------------------------------------------------------------- keyboard input
  useEffect(() => {
    const isTyping = (el: EventTarget | null) => {
      const t = el as HTMLElement | null;
      return !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (useGame.getState().started === false) return;
      const code = e.code;
      const ui = useUI.getState();
      const blocked = !!ui.cinematic || ui.panel !== "none" || !!ui.dialogue || !!ui.financeTask || !!ui.eventId || !!ui.boardResult;
      if (blocked) {
        keys.current.clear();
        return;
      }
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ShiftLeft", "ShiftRight", "Space", "KeyE", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(code)) {
        if (code === "Space") e.preventDefault();
        if (code === "Space" && !e.repeat) jumpQueued.current = true;
        if (code === "KeyE" && !e.repeat) {
          interactionRuntime.trigger?.();
        }
        keys.current.add(code);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.current.delete(e.code);
    };
    const onBlur = () => keys.current.clear();
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  // ------------------------------------------------------------- mouse / pointer-lock camera
  useEffect(() => {
    const canvas = gl.domElement;
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const ui = useUI.getState();
      if (!useGame.getState().started || ui.cinematic || ui.panel !== "none" || ui.dialogue) return;
      dragPointer.current = true;
      if (e.button === 0 && typeof canvas.requestPointerLock === "function" && document.pointerLockElement !== canvas) {
        try {
          const maybe = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybe && typeof maybe.catch === "function") maybe.catch(() => undefined);
        } catch {
          /* pointer lock unavailable: drag-to-look still works */
        }
      }
    };
    const onMouseUp = () => {
      dragPointer.current = false;
    };
    const onMouseMove = (e: MouseEvent) => {
      if (document.pointerLockElement !== canvas && !dragPointer.current) return;
      const ui = useUI.getState();
      if (ui.panel !== "none" || ui.cinematic || !useGame.getState().started) return;
      const sens = useGame.getState().settings.sensitivity || 1;
      const dx = e.movementX ?? 0;
      const dy = (useGame.getState().settings.invertY ? -1 : 1) * (e.movementY ?? 0);
      cameraRuntime.yaw -= dx * 0.0024 * sens;
      cameraRuntime.pitch = clamp(cameraRuntime.pitch + dy * 0.002 * sens, 0.05, 1.2);
    };
    const onWheel = (e: WheelEvent) => {
      const ui = useUI.getState();
      if (ui.panel !== "none" || ui.cinematic) return;
      cameraRuntime.distance = clamp(cameraRuntime.distance + Math.sign(e.deltaY) * 0.6, 2.6, 11);
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  // release pointer lock when overlays open
  useEffect(() => {
    const unsub = useUI.subscribe((ui) => {
      if ((ui.panel !== "none" || ui.dialogue || ui.cinematic || ui.financeTask || ui.eventId) && document.pointerLockElement) {
        try {
          document.exitPointerLock();
        } catch {
          /* noop */
        }
        keys.current.clear();
      }
    });
    return unsub;
  }, []);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const game = useGame.getState();
    const ui = useUI.getState();
    const sceneDef = getScene(game.scene);
    const blocked =
      controlRuntime.frozen ||
      controlRuntime.cinematic ||
      !!ui.cinematic ||
      ui.panel !== "none" ||
      !!ui.dialogue ||
      !!ui.financeTask ||
      !!ui.eventId ||
      !!ui.boardResult ||
      ui.missionBriefQueue.length > 0 ||
      ui.completionQueue.length > 0 ||
      !game.started;

    // ---- camera key/touch look
    const k = keys.current;
    const sens = game.settings.sensitivity || 1;
    if (!blocked) {
      let yawKey = 0;
      let pitchKey = 0;
      if (k.has("ArrowLeft")) yawKey += 1;
      if (k.has("ArrowRight")) yawKey -= 1;
      if (k.has("ArrowUp")) pitchKey -= 1;
      if (k.has("ArrowDown")) pitchKey += 1;
      cameraRuntime.yaw += yawKey * dt * 1.9 * sens;
      cameraRuntime.pitch = clamp(cameraRuntime.pitch + pitchKey * dt * 1.2 * sens, 0.05, 1.2);
      if (touchRuntime.lookDx !== 0 || touchRuntime.lookDy !== 0) {
        cameraRuntime.yaw -= touchRuntime.lookDx * 0.0052 * sens;
        cameraRuntime.pitch = clamp(cameraRuntime.pitch + touchRuntime.lookDy * 0.0042 * sens, 0.05, 1.2);
        touchRuntime.lookDx = 0;
        touchRuntime.lookDy = 0;
      }
    }
    // ---- movement input
    let fwd = 0;
    let str = 0;
    let sprint = false;
    if (!blocked) {
      if (k.has("KeyW")) fwd += 1;
      if (k.has("KeyS")) fwd -= 1;
      if (k.has("KeyD")) str += 1;
      if (k.has("KeyA")) str -= 1;
      if (touchRuntime.active) {
        fwd += touchRuntime.forward;
        str += touchRuntime.strafe;
        sprint = sprint || touchRuntime.sprint;
      }
      if (k.has("ShiftLeft") || k.has("ShiftRight")) sprint = true;
    }
    const mag = Math.hypot(fwd, str);
    if (mag > 1) {
      fwd /= mag;
      str /= mag;
    }
    const canSprint = sprint && game.player.energy > 4;
    const speedTarget = canSprint ? 6.7 : 4.2;
    const cy = cameraRuntime.yaw;
    const dx = Math.sin(cy) * fwd - Math.cos(cy) * str;
    const dz = Math.cos(cy) * fwd + Math.sin(cy) * str;
    const moving = !blocked && (Math.abs(dx) > 0.02 || Math.abs(dz) > 0.02);

    let px = playerRuntime.x;
    let pz = playerRuntime.z;
    let movedDist = 0;
    if (moving) {
      const res = resolveMovement(sceneDef, px, pz, dx * speedTarget * dt, dz * speedTarget * dt, PLAYER_RADIUS);
      movedDist = Math.hypot(res.x - px, res.z - pz);
      // push out of minor snags
      if (res.x === px && res.z === pz && collidesAt(sceneDef, px, pz, PLAYER_RADIUS)) {
        const free = nearestFree(sceneDef, px, pz, PLAYER_RADIUS);
        res.x = free.x;
        res.z = free.z;
      }
      px = res.x;
      pz = res.z;
      playerRuntime.x = px;
      playerRuntime.z = pz;
      const desired = Math.atan2(dx, dz);
      let diff = desired - playerRuntime.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      playerRuntime.yaw += diff * Math.min(1, dt * 13);
    }
    playerRuntime.speed = dt > 0 ? movedDist / dt : 0;
    playerRuntime.moving = moving && movedDist > 0.001;
    playerRuntime.sprinting = canSprint && playerRuntime.moving;
    playerRuntime.grounded = grounded.current;

    // ---- jump / gravity
    if (inputRuntime.jump) {
      inputRuntime.jump = false;
      jumpQueued.current = true;
    }
    if (jumpQueued.current) {
      jumpQueued.current = false;
      if (!blocked && grounded.current) {
        vy.current = 5.4;
        grounded.current = false;
        audio.jump();
      }
    }
    if (!grounded.current) {
      vy.current -= 15.5 * dt;
      playerRuntime.y += vy.current * dt;
      if (playerRuntime.y <= 0) {
        playerRuntime.y = 0;
        vy.current = 0;
        grounded.current = true;
        audio.land();
      }
    } else {
      playerRuntime.y = 0;
    }

    // ---- footsteps
    if (playerRuntime.moving && grounded.current) {
      stepAcc.current += movedDist;
      const stride = canSprint ? 2.3 : 1.75;
      if (stepAcc.current > stride) {
        stepAcc.current = 0;
        audio.footstep(surfaceFor(sceneDef));
      }
    } else {
      stepAcc.current = Math.min(stepAcc.current, 1.0);
    }

    // ---- visual model transform
    if (visual.current) {
      visual.current.position.set(px, playerRuntime.y, pz);
      visual.current.rotation.y = playerRuntime.yaw;
    }
    motion.speed = playerRuntime.speed;
    motion.activity = playerRuntime.speed > 0.3 ? (playerRuntime.sprinting ? "run" : "walk") : "idle";
    motion.talking = false;
    motion.presenting = false;
    motion.eyeContact = ui.dialogue ? 0.7 : 0;
    motion.celebrate = false;
    if (modelGroup.current) {
      // subtle model lean into movement direction
      void modelGroup.current;
    }

    // ---- location/goto objective check (throttled)
    locAcc.current += dt;
    if (locAcc.current > 0.22) {
      locAcc.current = 0;
      useUI.getState().setPlayerPos(px, pz);
      if (!ui.cinematic && game.started) {
        useGame.getState().checkLocation(game.scene, px, pz);
      }
    }

    // ---- proximity interaction scan (throttled)
    scanAcc.current += dt;
    if (scanAcc.current < 0.08) return;
    scanAcc.current = 0;
    if (blocked || ui.screen !== "game") {
      if (interactionRuntime.target) {
        interactionRuntime.target = null;
        interactionRuntime.trigger = null;
        ui.setPrompt(null);
      }
      return;
    }

    let best: {
      dist: number;
      target: NonNullable<typeof interactionRuntime.target>;
      run: () => void;
    } | null = null;

    for (const npc of npcPositions) {
      if (npc.scene !== game.scene) continue;
      const d = Math.hypot(npc.x - px, npc.z - pz);
      if (d > 2.6) continue;
      if (best && d >= best.dist) continue;
      const c = CHARACTER_MAP[npc.id];
      if (!c) continue;
      best = {
        dist: d,
        target: { type: "npc", id: npc.id, label: `Talk to ${c.name}`, x: npc.x, z: npc.z },
        run: () => handleNpc(npc.id),
      };
    }

    for (const it of sceneDef.interactables) {
      if (it.kind === "npc") continue;
      if (!isInteractableAvailable(it, game.flags)) continue;
      if (it.oneShot && game.flags[`used_${it.id}`]) continue;
      if (it.kind === "collectible" && game.flags[`collected_${it.id}`]) continue;
      const r = it.radius ?? 2.2;
      const d = Math.hypot(it.position[0] - px, it.position[2] - pz);
      if (d > r) continue;
      if (best && d >= best.dist) continue;
      const def = it;
      best = {
        dist: d,
        target: { type: "interactable", id: def.id, label: def.label, x: def.position[0], z: def.position[2] },
        run: () => {
          if (def.kind === "npc" || (def.kind === "custom" && def.payload && CHARACTER_MAP[def.payload] && !def.id.includes("_")) ) {
            handleNpc(def.payload!);
          } else {
            handleInteract(def);
          }
          if (def.oneShot) {
            useGame.getState().applyEffects([{ type: "flag", key: `used_${def.id}`, value: true }]);
          }
        },
      };
    }

    const prev = interactionRuntime.target;
    interactionRuntime.target = best ? best.target : null;
    interactionRuntime.trigger = best ? best.run : null;
    const promptText = best ? best.target.label : null;
    if (prev?.label !== promptText) {
      if (promptText) {
        const icon =
          best?.target.type === "npc"
            ? "message-circle"
            : sceneDef.interactables.find((i) => i.id === best?.target.id)?.icon ?? "hand";
        ui.setPrompt({ key: best?.target.type === "npc" ? "talk" : "use", text: promptText, icon });
      } else {
        ui.setPrompt(null);
      }
    }
    void state;
  });

  return (
    <group ref={visual}>
      <group ref={modelGroup}>
        <CharacterModel appearance={player.appearance} outfitMode={player.outfitMode} motion={motion} seed={1} />
      </group>
    </group>
  );
}
