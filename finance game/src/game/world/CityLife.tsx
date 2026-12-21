"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useAtmosphere } from "./atmosphereStore";
import { useWeather } from "@/game/systems/weather";
import { useGame } from "@/game/state/gameStore";

// ---------------------------------------------------------------------------
// Moving traffic on the main avenue and the west side street
// ---------------------------------------------------------------------------

interface TrafficDef {
  id: string;
  axis: "x" | "z";
  lane: number;
  dir: 1 | -1;
  offset: number;
  speed: number;
  color: string;
  kind: "car" | "taxi" | "van";
}

const TRAFFIC: TrafficDef[] = [
  { id: "t1", axis: "x", lane: 2.9, dir: 1, offset: 10, speed: 9.5, color: "#c9ccd2", kind: "car" },
  { id: "t2", axis: "x", lane: 2.9, dir: 1, offset: 74, speed: 8.2, color: "#d9a521", kind: "taxi" },
  { id: "t3", axis: "x", lane: 2.9, dir: 1, offset: 128, speed: 10.8, color: "#2f3e56", kind: "car" },
  { id: "t4", axis: "x", lane: -2.9, dir: -1, offset: 30, speed: 9.8, color: "#7a2c33", kind: "car" },
  { id: "t5", axis: "x", lane: -2.9, dir: -1, offset: 96, speed: 8.6, color: "#e6e3dc", kind: "van" },
  { id: "t6", axis: "x", lane: -2.9, dir: -1, offset: 158, speed: 11.2, color: "#1d2735", kind: "car" },
  { id: "t7", axis: "z", lane: -71, dir: 1, offset: 20, speed: 7.6, color: "#3b4a5c", kind: "car" },
  { id: "t8", axis: "z", lane: -67, dir: -1, offset: 68, speed: 7.9, color: "#d9a521", kind: "taxi" },
];

function MovingCar({ def, headOn }: { def: TrafficDef; headOn: boolean }) {
  const group = useRef<THREE.Group>(null);
  const isVan = def.kind === "van";
  const isTaxi = def.kind === "taxi";
  const L = isVan ? 4.4 : 3.8;
  const W = isVan ? 1.9 : 1.74;
  const H = isVan ? 1.15 : 0.62;
  const span = def.axis === "x" ? 184 : 118;
  const start = def.axis === "x" ? -92 : -46;

  useFrame((state) => {
    const g = group.current;
    if (!g) return;
    const raw = (state.clock.elapsedTime * def.speed + def.offset) % span;
    const along = def.dir > 0 ? start + raw : start + span - raw;
    if (def.axis === "x") {
      g.position.set(along, 0, def.lane);
      g.rotation.y = def.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      g.position.set(def.lane, 0, along);
      g.rotation.y = def.dir > 0 ? 0 : Math.PI;
    }
  });

  const bodyY = 0.5 + H * 0.3;
  const lightIntensity = headOn ? 2.6 : 0.25;

  return (
    <group ref={group}>
      {/* lower body */}
      <mesh position={[0, bodyY, 0]} castShadow>
        <boxGeometry args={[W, H, L]} />
        <meshStandardMaterial color={def.color} roughness={0.32} metalness={0.55} envMapIntensity={1.3} />
      </mesh>
      {/* cabin */}
      <mesh position={[0, bodyY + H * 0.5 + 0.24, isVan ? -0.25 : -0.2]} castShadow>
        <boxGeometry args={[W * 0.86, isVan ? 0.72 : 0.5, L * (isVan ? 0.72 : 0.5)]} />
        <meshStandardMaterial color="#141a23" roughness={0.16} metalness={0.6} envMapIntensity={1.6} />
      </mesh>
      {/* roof */}
      <mesh position={[0, bodyY + H * 0.5 + (isVan ? 0.6 : 0.5), isVan ? -0.25 : -0.2]}>
        <boxGeometry args={[W * 0.84, 0.06, L * (isVan ? 0.7 : 0.46)]} />
        <meshStandardMaterial color={def.color} roughness={0.3} metalness={0.55} />
      </mesh>
      {/* wheels */}
      {[
        [-W / 2 + 0.05, L * 0.31],
        [W / 2 - 0.05, L * 0.31],
        [-W / 2 + 0.05, -L * 0.31],
        [W / 2 - 0.05, -L * 0.31],
      ].map(([wx, wz], i) => (
        <mesh key={i} position={[wx, 0.34, wz]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.34, 0.34, 0.24, 12]} />
          <meshStandardMaterial color="#111318" roughness={0.85} />
        </mesh>
      ))}
      {/* headlights (+z forward) */}
      {[-W * 0.32, W * 0.32].map((hx, i) => (
        <mesh key={`h${i}`} position={[hx, bodyY + 0.06, L / 2 + 0.01]}>
          <boxGeometry args={[0.36, 0.16, 0.05]} />
          <meshStandardMaterial color="#fff6dc" emissive="#fff0c8" emissiveIntensity={lightIntensity} toneMapped={false} />
        </mesh>
      ))}
      {/* tail lights */}
      {[-W * 0.32, W * 0.32].map((hx, i) => (
        <mesh key={`t${i}`} position={[hx, bodyY + 0.06, -L / 2 - 0.01]}>
          <boxGeometry args={[0.36, 0.14, 0.05]} />
          <meshStandardMaterial color="#c81e28" emissive="#ff2a32" emissiveIntensity={headOn ? 2.2 : 0.8} toneMapped={false} />
        </mesh>
      ))}
      {isTaxi && (
        <mesh position={[0, bodyY + H * 0.5 + (isVan ? 0.55 : 0.42), -0.1]}>
          <boxGeometry args={[0.56, 0.16, 0.9]} />
          <meshStandardMaterial color="#ffe9a8" emissive="#ffd35c" emissiveIntensity={headOn ? 1.6 : 0.7} />
        </mesh>
      )}
    </group>
  );
}

export function TrafficLayer() {
  const lit = useAtmosphere((s) => s.lit);
  const cloud = useWeather((s) => s.cloud);
  const ambient = useGame((s) => s.settings.ambientEffects);
  const low = useGame((s) => s.settings.quality === "low");
  const headOn = lit || cloud > 0.55;
  const list = ambient && !low ? TRAFFIC : TRAFFIC.slice(0, 4);
  return (
    <>
      {list.map((d) => (
        <MovingCar key={d.id} def={d} headOn={headOn} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Pedestrians strolling the plaza, forecourt and shopfronts
// ---------------------------------------------------------------------------

type PedPath =
  | { kind: "ring"; cx: number; cz: number; rx: number; rz: number }
  | { kind: "line"; x1: number; z1: number; x2: number; z2: number };

const PED_PATHS: PedPath[] = [
  { kind: "ring", cx: 0, cz: 28, rx: 10.2, rz: 10.2 },
  { kind: "ring", cx: 0, cz: 28, rx: 15.6, rz: 12.2 },
  { kind: "ring", cx: 0, cz: 28, rx: 7.2, rz: 7.2 },
  { kind: "line", x1: -27, z1: -11.5, x2: 27, z2: -11.5 },
  { kind: "line", x1: 40, z1: 16.5, x2: 76, z2: 16.5 },
  { kind: "line", x1: -74, z1: 23.5, x2: -50, z2: 23.5 },
  { kind: "line", x1: 40, z1: 42, x2: 66, z2: 42 },
  { kind: "line", x1: -38, z1: -27, x2: -10, z2: -27 },
];

const COAT_COLORS = ["#2b3444", "#3c2f2a", "#1f2a2e", "#4a3a44", "#2e3f36", "#5a4a3a", "#26303d", "#6a3b3b", "#434a56", "#3a3a3c"];
const PANT_COLORS = ["#1b1f27", "#25262c", "#3a3128", "#1d2430", "#2c2c30"];
const SKIN_TONES = ["#e8b98f", "#c98e63", "#8a5a3c", "#f0c9a6", "#6b452c", "#d9a273"];
const HAIR_TONES = ["#1b1613", "#2e2118", "#4a3020", "#141414", "#5a4632", "#2a2a2e"];
const UMBRELLA_COLORS = ["#1f2836", "#2a2a2e", "#5a2d2d", "#2f3f48", "#3a3a44"];

function CrowdWalker({ index, path, wet }: { index: number; path: PedPath; wet: boolean }) {
  const group = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const stride = useRef(0);
  const rnd = useMemo(() => {
    let s = (index + 1) * 9301 + 49297;
    return () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }, [index]);
  const cfg = useMemo(
    () => ({
      speed: 0.055 + rnd() * 0.035,
      phase: rnd() * Math.PI * 2,
      height: 0.92 + rnd() * 0.16,
      coat: COAT_COLORS[Math.floor(rnd() * COAT_COLORS.length)],
      pants: PANT_COLORS[Math.floor(rnd() * PANT_COLORS.length)],
      skin: SKIN_TONES[Math.floor(rnd() * SKIN_TONES.length)],
      hair: HAIR_TONES[Math.floor(rnd() * HAIR_TONES.length)],
      umbrella: UMBRELLA_COLORS[Math.floor(rnd() * UMBRELLA_COLORS.length)],
      bag: rnd() > 0.6,
    }),
    [rnd]
  );

  useFrame((state, rawDt) => {
    const g = group.current;
    if (!g) return;
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime;
    let x = 0;
    let z = 0;
    let yaw = 0;
    if (path.kind === "ring") {
      const a = t * cfg.speed * 2.2 + cfg.phase;
      x = path.cx + Math.cos(a) * path.rx;
      z = path.cz + Math.sin(a) * path.rz;
      yaw = Math.atan2(-Math.sin(a) * path.rx, Math.cos(a) * path.rz);
    } else {
      const len = Math.hypot(path.x2 - path.x1, path.z2 - path.z1);
      const u = ((t * cfg.speed * 1.4 + cfg.phase) / len) % 2;
      const f = u <= 1 ? u : 2 - u;
      const dir = u <= 1 ? 1 : -1;
      x = path.x1 + (path.x2 - path.x1) * f;
      z = path.z1 + (path.z2 - path.z1) * f;
      yaw = Math.atan2((path.x2 - path.x1) * dir, (path.z2 - path.z1) * dir);
    }
    g.position.set(x, 0, z);
    // face travel direction (model faces +z)
    let diff = yaw - g.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    g.rotation.y += diff * Math.min(1, dt * 5);
    stride.current += dt * 6.4;
    const s = Math.sin(stride.current + index);
    if (legL.current) legL.current.rotation.x = s * 0.55;
    if (legR.current) legR.current.rotation.x = -s * 0.55;
    if (armL.current) armL.current.rotation.x = -s * 0.42;
    if (armR.current) armR.current.rotation.x = wet ? -1.9 : s * 0.42;
  });

  const h = cfg.height;
  return (
    <group ref={group} scale={[1, h, 1]}>
      <group ref={legL} position={[-0.095, 0.84, 0]}>
        <mesh position={[0, -0.42, 0]}>
          <capsuleGeometry args={[0.068, 0.6, 3, 8]} />
          <meshStandardMaterial color={cfg.pants} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.82, 0.05]}>
          <boxGeometry args={[0.14, 0.09, 0.27]} />
          <meshStandardMaterial color="#15161a" roughness={0.5} />
        </mesh>
      </group>
      <group ref={legR} position={[0.095, 0.84, 0]}>
        <mesh position={[0, -0.42, 0]}>
          <capsuleGeometry args={[0.068, 0.6, 3, 8]} />
          <meshStandardMaterial color={cfg.pants} roughness={0.82} />
        </mesh>
        <mesh position={[0, -0.82, 0.05]}>
          <boxGeometry args={[0.14, 0.09, 0.27]} />
          <meshStandardMaterial color="#15161a" roughness={0.5} />
        </mesh>
      </group>
      {/* torso / coat */}
      <mesh position={[0, 1.16, 0]} scale={[1, 1, 0.66]} castShadow>
        <capsuleGeometry args={[0.16, 0.42, 4, 10]} />
        <meshStandardMaterial color={cfg.coat} roughness={0.76} />
      </mesh>
      {/* shoulders */}
      <mesh position={[0, 1.42, 0]} scale={[1.42, 0.5, 0.8]}>
        <sphereGeometry args={[0.15, 10, 8]} />
        <meshStandardMaterial color={cfg.coat} roughness={0.76} />
      </mesh>
      {/* arms */}
      <group ref={armL} position={[-0.23, 1.4, 0]}>
        <mesh position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.05, 0.36, 3, 8]} />
          <meshStandardMaterial color={cfg.coat} roughness={0.76} />
        </mesh>
        <mesh position={[0, -0.5, 0]}>
          <sphereGeometry args={[0.045, 8, 6]} />
          <meshStandardMaterial color={cfg.skin} roughness={0.6} />
        </mesh>
      </group>
      <group ref={armR} position={[0.23, 1.4, 0]}>
        <mesh position={[0, -0.27, 0]}>
          <capsuleGeometry args={[0.05, 0.36, 3, 8]} />
          <meshStandardMaterial color={cfg.coat} roughness={0.76} />
        </mesh>
        <mesh position={[0, -0.5, 0]}>
          <sphereGeometry args={[0.045, 8, 6]} />
          <meshStandardMaterial color={cfg.skin} roughness={0.6} />
        </mesh>
      </group>
      {/* head */}
      <mesh position={[0, 1.66, 0]} scale={[0.9, 1.04, 0.92]} castShadow>
        <sphereGeometry args={[0.115, 12, 10]} />
        <meshStandardMaterial color={cfg.skin} roughness={0.55} />
      </mesh>
      <mesh position={[0, 1.71, -0.02]} scale={[1, 0.72, 1]}>
        <sphereGeometry args={[0.12, 10, 8]} />
        <meshStandardMaterial color={cfg.hair} roughness={0.75} />
      </mesh>
      {cfg.bag && (
        <mesh position={[0.21, 1.02, -0.02]}>
          <boxGeometry args={[0.09, 0.32, 0.3]} />
          <meshStandardMaterial color="#2b221c" roughness={0.6} />
        </mesh>
      )}
      {wet && (
        <group position={[0.26, 1.55, 0.06]}>
          <mesh position={[0, 0.28, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.75, 6]} />
            <meshStandardMaterial color="#20242c" roughness={0.4} metalness={0.5} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <coneGeometry args={[0.58, 0.24, 10, 1, true]} />
            <meshStandardMaterial color={cfg.umbrella} roughness={0.5} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export function CrowdLayer() {
  const wet = useWeather((s) => s.wetness > 0.25 || s.kind === "rain" || s.kind === "drizzle");
  const ambient = useGame((s) => s.settings.ambientEffects);
  const low = useGame((s) => s.settings.quality === "low");
  const count = low ? 3 : ambient ? 9 : 5;
  return (
    <>
      {PED_PATHS.slice(0, count).map((p, i) => (
        <CrowdWalker key={i} index={i} path={p} wet={wet} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Fountain water spray
// ---------------------------------------------------------------------------

function makeSprayTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(225,242,255,0.8)");
  g.addColorStop(1, "rgba(200,228,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

export function FountainFX() {
  const ambient = useGame((s) => s.settings.ambientEffects);
  const low = useGame((s) => s.settings.quality === "low");
  const points = useRef<THREE.Points>(null);
  const sprayTex = useMemo(() => makeSprayTexture(), []);
  const count = ambient && !low ? 110 : 40;
  const data = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    const spawn = (i: number, t0: number) => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 1.5;
      const k = i * 3;
      pos[k] = Math.cos(a) * r;
      pos[k + 1] = 0.9;
      pos[k + 2] = Math.sin(a) * r;
      const out = 0.4 + Math.random() * 0.9;
      vel[k] = Math.cos(a) * out;
      vel[k + 1] = 3.2 + Math.random() * 1.9;
      vel[k + 2] = Math.sin(a) * out;
      phase[i] = t0;
    };
    for (let i = 0; i < count; i++) spawn(i, Math.random() * 1.6);
    return { pos, vel, phase, spawn };
  }, [count]);

  useFrame((_, rawDt) => {
    const p = points.current;
    if (!p) return;
    const dt = Math.min(rawDt, 0.05);
    const { pos, vel, phase, spawn } = data;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      vel[k + 1] -= 7.5 * dt;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      if (pos[k + 1] < 0.95) spawn(i, 0);
    }
    void phase;
    const attr = p.geometry.getAttribute("position") as THREE.BufferAttribute;
    attr.needsUpdate = true;
  });

  return (
    <points ref={points} position={[0, 0.6, 28]} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
      </bufferGeometry>
      <pointsMaterial map={sprayTex ?? undefined} size={0.2} sizeAttenuation transparent opacity={0.8} color="#e2f2ff" depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}
