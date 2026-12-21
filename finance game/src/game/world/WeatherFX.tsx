"use client";

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useWeather } from "@/game/systems/weather";
import { useGame } from "@/game/state/gameStore";
import type { SceneDef } from "@/game/types";

function makeStreakTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, "rgba(210,230,255,0)");
  g.addColorStop(0.35, "rgba(210,230,255,0.85)");
  g.addColorStop(1, "rgba(210,230,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(6, 0, 4, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeDotTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.4, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/**
 * Rain streaks surrounding the active camera. Only rendered outdoors while the
 * weather system reports rain / drizzle. Opacity and fall speed follow intensity.
 */
export function RainFX() {
  const camera = useThree((s) => s.camera);
  const ambient = useGame((s) => s.settings.ambientEffects);
  const viewDistance = useGame((s) => s.settings.viewDistance);
  const intensity = useWeather((s) => s.intensity);
  const kind = useWeather((s) => s.kind);
  const group = useRef<THREE.Group>(null);
  const points = useRef<THREE.Points>(null);
  const matRef = useRef<THREE.PointsMaterial>(null);

  const count = ambient ? 1500 : 0;
  const data = useMemo(() => {
    const pos = new Float32Array(Math.max(1, count) * 3);
    const speed = new Float32Array(Math.max(1, count));
    const len = new Float32Array(Math.max(1, count));
    const spread = 21;
    const height = 20;
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * spread;
      pos[i * 3 + 1] = Math.random() * height;
      pos[i * 3 + 2] = (Math.random() * 2 - 1) * spread;
      speed[i] = 14 + Math.random() * 9;
      len[i] = 0.9 + Math.random() * 0.8;
    }
    return { pos, speed, len, spread, height };
  }, [count]);

  const streakTex = useMemo(() => makeStreakTexture(), []);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const g = group.current;
    const p = points.current;
    if (!g || !p) return;
    const active = ambient && (kind === "rain" || kind === "drizzle") && intensity > 0.02;
    p.visible = active;
    if (!active) return;
    g.position.set(camera.position.x, 0, camera.position.z);
    const wind = useWeather.getState().wind;
    const arr = data.pos;
    const { spread, height, speed, len } = data;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      arr[k + 1] -= speed[i] * (0.55 + intensity * 0.75) * dt * 1.4;
      arr[k] += wind * dt * 2.2;
      if (arr[k + 1] < 0) {
        arr[k] = (Math.random() * 2 - 1) * spread;
        arr[k + 1] = height + Math.random() * 3;
        arr[k + 2] = (Math.random() * 2 - 1) * spread;
      }
      if (arr[k] > spread) arr[k] -= spread * 2;
    }
    const geom = p.geometry as THREE.BufferGeometry;
    const attr = geom.getAttribute("position") as THREE.BufferAttribute;
    attr.needsUpdate = true;
    if (matRef.current) {
      matRef.current.opacity = Math.min(0.85, 0.35 + intensity * 0.55);
      matRef.current.size = (kind === "rain" ? 0.62 : 0.46) * (0.85 + viewDistance * 0.2);
    }
    void len;
  });

  if (!ambient) return null;
  return (
    <group ref={group}>
      <points ref={points} frustumCulled={false} renderOrder={12}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
        </bufferGeometry>
        <pointsMaterial
          ref={matRef}
          map={streakTex ?? undefined}
          size={0.6}
          sizeAttenuation
          transparent
          opacity={0.6}
          depthWrite={false}
          color="#cfe3f8"
          toneMapped={false}
        />
      </points>
    </group>
  );
}

/** Slow drifting dust motes / pollen that catch the light. */
export function DustMotes({ def }: { def: SceneDef }) {
  const ambient = useGame((s) => s.settings.ambientEffects);
  const low = useGame((s) => s.settings.quality === "low");
  const points = useRef<THREE.Points>(null);
  const b = def.bounds;
  const width = b.maxX - b.minX;
  const depth = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const count = ambient && !low ? 90 : 0;
  const pos = useMemo(() => {
    const arr = new Float32Array(Math.max(1, count) * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = b.minX + Math.random() * width;
      arr[i * 3 + 1] = 0.4 + Math.random() * 2.7;
      arr[i * 3 + 2] = b.minZ + Math.random() * depth;
    }
    return arr;
  }, [count, b.minX, b.maxX, b.minZ, b.maxZ, width, depth]);
  const tex = useMemo(() => makeDotTexture(), []);

  useFrame((state) => {
    if (!points.current || count === 0) return;
    const t = state.clock.elapsedTime;
    points.current.rotation.y = Math.sin(t * 0.05) * 0.02;
    points.current.position.set(cx + Math.sin(t * 0.12) * 0.3, Math.sin(t * 0.2) * 0.18, cz + Math.cos(t * 0.1) * 0.25);
  });

  if (count === 0) return null;
  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[pos, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={tex ?? undefined}
        size={0.11}
        sizeAttenuation
        transparent
        opacity={0.34}
        depthWrite={false}
        color={def.accentColor}
        toneMapped={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
