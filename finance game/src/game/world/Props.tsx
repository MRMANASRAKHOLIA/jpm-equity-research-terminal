"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ScenePropDef, Vec3 } from "@/game/types";
import { makeSignTexture, makeWhiteboardTexture, makeWindowViewTexture, makeGlowTexture } from "./textures";
import { useWeather } from "@/game/systems/weather";

/** Wind-swayed street tree: canopy pivots gently with the live weather wind. */
function TreeProp({ color, accent }: { color: string; accent: string }) {
  const canopy = useRef<THREE.Group>(null);
  const seed = useMemo(() => (Math.random() * 10) | 0, []);
  useFrame(({ clock }) => {
    const g = canopy.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const wind = useWeather.getState().wind;
    const amp = 0.012 + wind * 0.055;
    g.rotation.z = Math.sin(t * 0.9 + seed) * amp + Math.sin(t * 2.3 + seed) * amp * 0.3;
    g.rotation.x = Math.cos(t * 0.7 + seed * 1.3) * amp * 0.7;
  });
  return (
    <group>
      <mesh position={[0, 1.3, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.32, 2.6, 8]} />
        <meshStandardMaterial color="#4a3628" roughness={0.95} />
      </mesh>
      <group ref={canopy} position={[0, 2.6, 0]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <sphereGeometry args={[1.5, 12, 9]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
        <mesh position={[0.8, 1.1, 0.3]} castShadow>
          <sphereGeometry args={[1.05, 10, 8]} />
          <meshStandardMaterial color={lighten(color, 0.08)} roughness={0.9} />
        </mesh>
        <mesh position={[-0.75, 0.9, -0.25]} castShadow>
          <sphereGeometry args={[1.0, 10, 8]} />
          <meshStandardMaterial color={accent} roughness={0.9} />
        </mesh>
        <mesh position={[-0.15, 1.45, 0.1]} castShadow>
          <sphereGeometry args={[0.85, 10, 8]} />
          <meshStandardMaterial color={lighten(color, 0.04)} roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}

function darken(hex: string, amt: number): string {
  try {
    const c = new THREE.Color(hex);
    c.lerp(new THREE.Color("#000000"), amt);
    return `#${c.getHexString()}`;
  } catch {
    return hex;
  }
}
function lighten(hex: string, amt: number): string {
  try {
    const c = new THREE.Color(hex);
    c.lerp(new THREE.Color("#ffffff"), amt);
    return `#${c.getHexString()}`;
  } catch {
    return hex;
  }
}

const texCache = new Map<string, THREE.Texture | null>();
function cachedTexture(key: string, make: () => THREE.Texture | null): THREE.Texture | null {
  if (texCache.has(key)) return texCache.get(key) ?? null;
  const t = make();
  texCache.set(key, t);
  return t;
}

function LabelSign({ text, color, position, width = 3.2 }: { text: string; color: string; position?: Vec3; width?: number }) {
  const tex = cachedTexture(`prop-sign:${text}:${color}`, () => makeSignTexture(text, color));
  if (!tex) return null;
  return (
    <mesh position={position ?? [0, 2.1, 0]}>
      <planeGeometry args={[width, width * 0.25]} />
      <meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}

function WindowProp({ p }: { p: ScenePropDef }) {
  const view = useMemo(() => cachedTexture("window-view", () => makeWindowViewTexture()), []);
  const color = p.accent ?? "#6fb0d4";
  return (
    <group>
      <mesh>
        <boxGeometry args={[2.8, 2.5, 0.12]} />
        <meshStandardMaterial color="#1a2029" roughness={0.6} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.08]}>
        <planeGeometry args={[2.5, 2.2]} />
        <meshBasicMaterial map={view} toneMapped={false} />
      </mesh>
      {/* mullions */}
      <mesh position={[0, 0, 0.12]}>
        <boxGeometry args={[0.08, 2.3, 0.05]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.2, 0.12]}>
        <boxGeometry args={[2.5, 0.06, 0.05]} />
        <meshStandardMaterial color={color} roughness={0.4} metalness={0.5} />
      </mesh>
    </group>
  );
}

function CoffeeCornerProp({ p }: { p: ScenePropDef }) {
  const body = p.color ?? "#343a44";
  const accent = p.accent ?? "#d4af5a";
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[2.2, 0.9, 0.9]} />
        <meshStandardMaterial color={body} roughness={0.72} />
      </mesh>
      <mesh position={[0, 0.92, 0.05]} castShadow>
        <boxGeometry args={[2.3, 0.07, 1.02]} />
        <meshStandardMaterial color={lighten(body, 0.16)} roughness={0.45} />
      </mesh>
      {/* espresso machine */}
      <mesh position={[-0.45, 1.28, 0]} castShadow>
        <boxGeometry args={[0.7, 0.62, 0.55]} />
        <meshStandardMaterial color="#9aa4ae" roughness={0.3} metalness={0.75} />
      </mesh>
      <mesh position={[-0.45, 1.2, 0.285]}>
        <boxGeometry args={[0.5, 0.06, 0.02]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.4} toneMapped={false} />
      </mesh>
      {/* cups */}
      {[0.15, 0.42, 0.68].map((x, i) => (
        <mesh key={i} position={[x, 1.04, 0.12]}>
          <cylinderGeometry args={[0.075, 0.06, 0.13, 10]} />
          <meshStandardMaterial color={i === 1 ? accent : "#e9e4da"} roughness={0.35} />
        </mesh>
      ))}
      {/* sign board */}
      <mesh position={[0, 2.15, 0]} rotation={[0, 0, 0]}>
        <boxGeometry args={[1.5, 0.42, 0.08]} />
        <meshStandardMaterial color="#151a21" roughness={0.6} />
      </mesh>
      <LabelSign text={p.label ?? "COFFEE"} color={accent} position={[0, 2.15, 0.06]} width={1.35} />
    </group>
  );
}

export function PropMesh({ prop }: { prop: ScenePropDef }) {
  const p = prop;
  const color = p.color ?? "#3a4250";
  const accent = p.accent ?? "#d4af5a";
  const accentDark = darken(accent, 0.2);

  const whiteboardTex = useMemo(
    () => (p.type === "whiteboard" || p.type === "monitorWall" ? cachedTexture(`wb:${accent}`, () => makeWhiteboardTexture(accent)) : null),
    [p.type, accent]
  );
  const labelTex = useMemo(
    () => (p.label && p.type !== "coffee" && p.type !== "reception" ? cachedTexture(`lbl:${p.label}:${accent}`, () => makeSignTexture(p.label!, accent)) : null),
    [p.label, p.type, accent]
  );

  const body = (() => {
    switch (p.type) {
      case "desk":
        return (
          <group>
            <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.4, 0.09, 1.12]} />
              <meshStandardMaterial color={lighten(color, 0.12)} roughness={0.45} />
            </mesh>
            <mesh position={[-0.86, 0.36, 0]} castShadow>
              <boxGeometry args={[0.5, 0.72, 1.0]} />
              <meshStandardMaterial color={darken(color, 0.2)} roughness={0.7} />
            </mesh>
            <mesh position={[0.86, 0.36, 0]} castShadow>
              <boxGeometry args={[0.5, 0.72, 1.0]} />
              <meshStandardMaterial color={darken(color, 0.2)} roughness={0.7} />
            </mesh>
            {/* monitor */}
            <mesh position={[0.15, 1.06, -0.32]} rotation={[-0.08, 0, 0]} castShadow>
              <boxGeometry args={[0.95, 0.56, 0.05]} />
              <meshStandardMaterial color="#10141b" roughness={0.4} />
            </mesh>
            <mesh position={[0.15, 1.06, -0.285]} rotation={[-0.08, 0, 0]}>
              <planeGeometry args={[0.86, 0.47]} />
              <meshBasicMaterial color="#3d6f9e" toneMapped={false} />
            </mesh>
            <mesh position={[0.15, 0.82, -0.34]}>
              <boxGeometry args={[0.18, 0.1, 0.1]} />
              <meshStandardMaterial color="#1b2028" roughness={0.5} />
            </mesh>
            {/* keyboard */}
            <mesh position={[0.15, 0.8, 0.15]}>
              <boxGeometry args={[0.72, 0.025, 0.24]} />
              <meshStandardMaterial color="#20252d" roughness={0.6} />
            </mesh>
            {/* papers */}
            <mesh position={[-0.55, 0.795, 0.12]} rotation={[0, 0.25, 0]}>
              <boxGeometry args={[0.4, 0.01, 0.55]} />
              <meshStandardMaterial color="#eeeae0" roughness={0.85} />
            </mesh>
          </group>
        );
      case "chair":
        return (
          <group>
            <mesh position={[0, 0.47, 0]} castShadow>
              <boxGeometry args={[0.56, 0.09, 0.56]} />
              <meshStandardMaterial color={color} roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.86, -0.27]} castShadow>
              <boxGeometry args={[0.54, 0.62, 0.09]} />
              <meshStandardMaterial color={color} roughness={0.78} />
            </mesh>
            <mesh position={[0, 0.25, 0]}>
              <cylinderGeometry args={[0.045, 0.06, 0.4, 8]} />
              <meshStandardMaterial color="#1b1f26" roughness={0.4} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.05, 0]}>
              <boxGeometry args={[0.56, 0.06, 0.56]} />
              <meshStandardMaterial color="#1b1f26" roughness={0.5} metalness={0.4} />
            </mesh>
          </group>
        );
      case "meetingTable":
        return (
          <group>
            <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
              <boxGeometry args={[5.2, 0.11, 1.9]} />
              <meshStandardMaterial color={color} roughness={0.32} metalness={0.15} />
            </mesh>
            <mesh position={[0, 0.74, 0]}>
              <boxGeometry args={[4.7, 0.02, 1.45]} />
              <meshStandardMaterial color={accent} roughness={0.5} metalness={0.3} transparent opacity={0.25} />
            </mesh>
            <mesh position={[-2.0, 0.37, 0]} castShadow>
              <boxGeometry args={[0.32, 0.74, 1.5]} />
              <meshStandardMaterial color={darken(color, 0.3)} roughness={0.6} />
            </mesh>
            <mesh position={[2.0, 0.37, 0]} castShadow>
              <boxGeometry args={[0.32, 0.74, 1.5]} />
              <meshStandardMaterial color={darken(color, 0.3)} roughness={0.6} />
            </mesh>
            {/* chairs around the table */}
            {[-1.8, -0.6, 0.6, 1.8].map((x) => (
              <group key={`c-${x}`} position={[x, 0, 1.45]}>
                <mesh position={[0, 0.46, 0]} castShadow>
                  <boxGeometry args={[0.48, 0.08, 0.48]} />
                  <meshStandardMaterial color={darken(color, 0.45)} roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.8, -0.24]} castShadow>
                  <boxGeometry args={[0.48, 0.52, 0.08]} />
                  <meshStandardMaterial color={darken(color, 0.45)} roughness={0.8} />
                </mesh>
              </group>
            ))}
            {[-1.4, 0, 1.4].map((x) => (
              <mesh key={`paper-${x}`} position={[x, 0.81, -0.25]} rotation={[0, 0.2, 0]}>
                <boxGeometry args={[0.34, 0.012, 0.46]} />
                <meshStandardMaterial color="#ece8de" roughness={0.9} />
              </mesh>
            ))}
            <mesh position={[0.7, 0.86, -0.5]}>
              <cylinderGeometry args={[0.07, 0.06, 0.16, 10]} />
              <meshStandardMaterial color="#dfe5ea" roughness={0.25} metalness={0.3} />
            </mesh>
          </group>
        );
      case "sofa":
        return (
          <group>
            <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.5, 0.42, 1.0]} />
              <meshStandardMaterial color={color} roughness={0.88} />
            </mesh>
            <mesh position={[0, 0.72, -0.36]} castShadow>
              <boxGeometry args={[2.5, 0.62, 0.26]} />
              <meshStandardMaterial color={darken(color, 0.12)} roughness={0.88} />
            </mesh>
            <mesh position={[-1.2, 0.55, 0]} castShadow>
              <boxGeometry args={[0.22, 0.56, 1.0]} />
              <meshStandardMaterial color={darken(color, 0.12)} roughness={0.88} />
            </mesh>
            <mesh position={[1.2, 0.55, 0]} castShadow>
              <boxGeometry args={[0.22, 0.56, 1.0]} />
              <meshStandardMaterial color={darken(color, 0.12)} roughness={0.88} />
            </mesh>
            {[-0.6, 0.6].map((x) => (
              <mesh key={x} position={[x, 0.56, 0.04]} castShadow>
                <boxGeometry args={[1.0, 0.16, 0.82]} />
                <meshStandardMaterial color={lighten(color, 0.08)} roughness={0.9} />
              </mesh>
            ))}
            <mesh position={[-0.8, 0.72, 0.05]} rotation={[0.4, 0.2, 0.1]} castShadow>
              <boxGeometry args={[0.42, 0.42, 0.14]} />
              <meshStandardMaterial color={accent} roughness={0.85} />
            </mesh>
          </group>
        );
      case "plant":
        return (
          <group>
            <mesh position={[0, 0.3, 0]} castShadow>
              <cylinderGeometry args={[0.36, 0.28, 0.6, 10]} />
              <meshStandardMaterial color="#2a3038" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.95, 0]} castShadow>
              <sphereGeometry args={[0.62, 9, 7]} />
              <meshStandardMaterial color={color} roughness={0.95} />
            </mesh>
            <mesh position={[0.32, 1.32, 0.12]} castShadow>
              <sphereGeometry args={[0.42, 8, 6]} />
              <meshStandardMaterial color={lighten(color, 0.1)} roughness={0.95} />
            </mesh>
            <mesh position={[-0.3, 1.28, -0.12]} castShadow>
              <sphereGeometry args={[0.38, 8, 6]} />
              <meshStandardMaterial color={darken(color, 0.12)} roughness={0.95} />
            </mesh>
          </group>
        );
      case "window":
        return <WindowProp p={p} />;
      case "whiteboard":
        return (
          <group>
            <mesh castShadow>
              <boxGeometry args={[4.1, 2.2, 0.1]} />
              <meshStandardMaterial color="#d9dde2" roughness={0.5} />
            </mesh>
            {whiteboardTex && (
              <mesh position={[0, 0, 0.06]}>
                <planeGeometry args={[3.9, 2.02]} />
                <meshBasicMaterial map={whiteboardTex} toneMapped={false} />
              </mesh>
            )}
            <mesh position={[0, 0.5, 0.075]}>
              <planeGeometry args={[3.85, 0.08]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
            <mesh position={[0, -1.13, 0.1]}>
              <boxGeometry args={[3.0, 0.05, 0.12]} />
              <meshStandardMaterial color="#6a7480" roughness={0.5} metalness={0.4} />
            </mesh>
          </group>
        );
      case "screen":
        return (
          <group>
            <mesh position={[0, 0.12, 0]} castShadow>
              <boxGeometry args={[2.6, 0.24, 0.8]} />
              <meshStandardMaterial color="#20252e" roughness={0.55} />
            </mesh>
            <mesh position={[0, 1.15, 0]} castShadow>
              <boxGeometry args={[2.4, 1.45, 0.12]} />
              <meshStandardMaterial color="#0d1118" roughness={0.35} />
            </mesh>
            <mesh position={[0, 1.15, 0.07]}>
              <planeGeometry args={[2.2, 1.28]} />
              <meshBasicMaterial color="#12253d" toneMapped={false} />
            </mesh>
            {[0, 1, 2, 3].map((i) => (
              <mesh key={i} position={[-0.78 + i * 0.42, 0.85 + (i % 3) * 0.16, 0.08]}>
                <planeGeometry args={[0.26, 0.4 + (i % 2) * 0.35]} />
                <meshBasicMaterial color={i % 2 ? accent : "#5ab8ff"} toneMapped={false} />
              </mesh>
            ))}
            <mesh position={[0.6, 1.42, 0.08]}>
              <planeGeometry args={[0.75, 0.08]} />
              <meshBasicMaterial color="#f2efe6" toneMapped={false} />
            </mesh>
          </group>
        );
      case "counter":
        return (
          <group>
            <mesh position={[0, 0.52, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.2, 1.04, 0.92]} />
              <meshStandardMaterial color={color} roughness={0.7} />
            </mesh>
            <mesh position={[0, 1.07, 0.03]} castShadow>
              <boxGeometry args={[3.34, 0.08, 1.05]} />
              <meshStandardMaterial color={lighten(color, 0.18)} roughness={0.42} />
            </mesh>
            <mesh position={[0, 0.55, 0.47]}>
              <boxGeometry args={[2.8, 0.5, 0.03]} />
              <meshStandardMaterial color={accent} roughness={0.6} metalness={0.2} />
            </mesh>
            <mesh position={[-0.7, 1.24, 0.1]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.26, 10]} />
              <meshStandardMaterial color="#b7bec6" roughness={0.3} metalness={0.7} />
            </mesh>
            {[0.2, 0.55, 0.9].map((x, i) => (
              <mesh key={i} position={[x, 1.16, 0.1]} castShadow>
                <boxGeometry args={[0.26, 0.1 + i * 0.04, 0.26]} />
                <meshStandardMaterial color={i === 1 ? accent : "#d9d2c2"} roughness={0.75} />
              </mesh>
            ))}
          </group>
        );
      case "shelf":
      case "bookshelf":
        return (
          <group>
            <mesh position={[0, 1.05, 0]} castShadow>
              <boxGeometry args={[2.2, 2.1, 0.38]} />
              <meshStandardMaterial color={color} roughness={0.72} />
            </mesh>
            {[0.32, 0.85, 1.38, 1.9].map((y) => (
              <mesh key={y} position={[0, y, 0.02]}>
                <boxGeometry args={[2.02, 0.04, 0.4]} />
                <meshStandardMaterial color={darken(color, 0.25)} roughness={0.8} />
              </mesh>
            ))}
            {Array.from({ length: 18 }).map((_, i) => {
              const row = Math.floor(i / 6);
              const col = i % 6;
              return (
                <mesh key={i} position={[-0.82 + col * 0.32, 0.5 + row * 0.53, 0.12]} castShadow>
                  <boxGeometry args={[0.11, 0.3 + ((i * 7) % 3) * 0.05, 0.2]} />
                  <meshStandardMaterial color={i % 3 === 0 ? accent : i % 3 === 1 ? accentDark : "#d8d2c4"} roughness={0.8} />
                </mesh>
              );
            })}
          </group>
        );
      case "bed":
        return (
          <group>
            <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
              <boxGeometry args={[2.0, 0.36, 2.2]} />
              <meshStandardMaterial color="#2c313a" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.5, 0.08]} castShadow>
              <boxGeometry args={[1.86, 0.24, 2.0]} />
              <meshStandardMaterial color="#d8d6d0" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0.56, 0.55]} castShadow>
              <boxGeometry args={[1.92, 0.14, 1.25]} />
              <meshStandardMaterial color={color} roughness={0.92} />
            </mesh>
            <mesh position={[-0.45, 0.66, -0.68]} rotation={[0.14, 0, 0]} castShadow>
              <boxGeometry args={[0.72, 0.16, 0.42]} />
              <meshStandardMaterial color="#f1efe8" roughness={0.92} />
            </mesh>
            <mesh position={[0.45, 0.66, -0.68]} rotation={[0.14, 0, 0]} castShadow>
              <boxGeometry args={[0.72, 0.16, 0.42]} />
              <meshStandardMaterial color="#f1efe8" roughness={0.92} />
            </mesh>
            <mesh position={[0, 0.85, -1.12]} castShadow>
              <boxGeometry args={[2.08, 1.15, 0.14]} />
              <meshStandardMaterial color={darken(color, 0.35)} roughness={0.8} />
            </mesh>
          </group>
        );
      case "rug":
        return (
          <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[3.4, 2.3]} />
            <meshStandardMaterial color={accent} roughness={0.98} />
          </mesh>
        );
      case "lamp": {
        if (p.id.includes("street")) {
          return (
            <group>
              <mesh position={[0, 2.2, 0]} castShadow>
                <cylinderGeometry args={[0.08, 0.11, 4.4, 8]} />
                <meshStandardMaterial color={color} roughness={0.5} metalness={0.5} />
              </mesh>
              <mesh position={[0, 4.45, 0.55]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.05, 0.05, 1.2, 6]} />
                <meshStandardMaterial color={color} roughness={0.5} metalness={0.5} />
              </mesh>
              <mesh position={[0, 4.36, 1.1]}>
                <sphereGeometry args={[0.24, 10, 8]} />
                <meshStandardMaterial color="#fff0d0" emissive="#ffd9a0" emissiveIntensity={2.2} toneMapped={false} />
              </mesh>
              <pointLight position={[0, 4.2, 1.1]} intensity={7} distance={12} color="#ffd9a0" />
            </group>
          );
        }
        return (
          <group>
            <mesh position={[0, 0.03, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.2, 0.06, 12]} />
              <meshStandardMaterial color="#1c2028" roughness={0.4} metalness={0.6} />
            </mesh>
            <mesh position={[0, 0.3, 0]}>
              <cylinderGeometry args={[0.02, 0.025, 0.56, 6]} />
              <meshStandardMaterial color="#b89a5a" roughness={0.3} metalness={0.8} />
            </mesh>
            <mesh position={[0, 0.64, 0]} castShadow>
              <coneGeometry args={[0.24, 0.3, 12, 1, true]} />
              <meshStandardMaterial color={accent} roughness={0.55} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, 0.54, 0]}>
              <sphereGeometry args={[0.09, 8, 6]} />
              <meshStandardMaterial color="#fff1d2" emissive="#ffcf8a" emissiveIntensity={2} toneMapped={false} />
            </mesh>
            <pointLight position={[0, 0.55, 0]} intensity={2.2} distance={4.5} color="#ffd7a0" />
          </group>
        );
      }
      case "kitchen":
        return (
          <group>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[2.6, 0.9, 0.68]} />
              <meshStandardMaterial color={color} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.92, 0.02]} castShadow>
              <boxGeometry args={[2.72, 0.08, 0.8]} />
              <meshStandardMaterial color="#c9cdd2" roughness={0.25} metalness={0.5} />
            </mesh>
            <mesh position={[0, 1.75, -0.18]} castShadow>
              <boxGeometry args={[2.6, 0.8, 0.36]} />
              <meshStandardMaterial color={darken(color, 0.15)} roughness={0.7} />
            </mesh>
            <mesh position={[0.35, 1.2, 0.02]} castShadow>
              <boxGeometry args={[0.62, 0.5, 0.5]} />
              <meshStandardMaterial color="#9aa3ad" roughness={0.3} metalness={0.75} />
            </mesh>
            <mesh position={[0.35, 1.06, 0.28]}>
              <boxGeometry args={[0.42, 0.05, 0.02]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.4} toneMapped={false} />
            </mesh>
          </group>
        );
      case "treadmill":
        return (
          <group>
            <mesh position={[0, 0.16, 0]} castShadow>
              <boxGeometry args={[0.95, 0.2, 2.1]} />
              <meshStandardMaterial color="#1c2129" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.27, 0.05]}>
              <boxGeometry args={[0.76, 0.02, 1.8]} />
              <meshStandardMaterial color="#0d1015" roughness={0.9} />
            </mesh>
            <mesh position={[-0.42, 0.72, -0.86]} castShadow>
              <boxGeometry args={[0.07, 1.0, 0.07]} />
              <meshStandardMaterial color="#3a424d" roughness={0.4} metalness={0.6} />
            </mesh>
            <mesh position={[0.42, 0.72, -0.86]} castShadow>
              <boxGeometry args={[0.07, 1.0, 0.07]} />
              <meshStandardMaterial color="#3a424d" roughness={0.4} metalness={0.6} />
            </mesh>
            <mesh position={[0, 1.22, -0.86]} rotation={[-0.5, 0, 0]} castShadow>
              <boxGeometry args={[1.0, 0.4, 0.07]} />
              <meshStandardMaterial color="#141920" roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.22, -0.8]} rotation={[-0.5, 0, 0]}>
              <planeGeometry args={[0.82, 0.28]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          </group>
        );
      case "car":
        return (
          <group>
            <mesh position={[0, 0.55, 0]} castShadow>
              <boxGeometry args={[1.9, 0.5, 4.2]} />
              <meshStandardMaterial color={color} roughness={0.32} metalness={0.55} />
            </mesh>
            <mesh position={[0, 1.0, -0.15]} castShadow>
              <boxGeometry args={[1.66, 0.48, 2.15]} />
              <meshStandardMaterial color={darken(color, 0.12)} roughness={0.2} metalness={0.5} />
            </mesh>
            <mesh position={[0, 1.0, -0.12]}>
              <boxGeometry args={[1.7, 0.34, 1.7]} />
              <meshStandardMaterial color="#10161f" roughness={0.1} metalness={0.8} />
            </mesh>
            {[
              [-0.92, 0.34, 1.35],
              [0.92, 0.34, 1.35],
              [-0.92, 0.34, -1.35],
              [0.92, 0.34, -1.35],
            ].map((pos, i) => (
              <mesh key={i} position={pos as Vec3} rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.34, 0.34, 0.24, 12]} />
                <meshStandardMaterial color="#111418" roughness={0.85} />
              </mesh>
            ))}
            <mesh position={[-0.6, 0.62, 2.1]}>
              <boxGeometry args={[0.36, 0.12, 0.04]} />
              <meshStandardMaterial color="#fff3d6" emissive="#ffe9b8" emissiveIntensity={1.2} toneMapped={false} />
            </mesh>
            <mesh position={[0.6, 0.62, 2.1]}>
              <boxGeometry args={[0.36, 0.12, 0.04]} />
              <meshStandardMaterial color="#fff3d6" emissive="#ffe9b8" emissiveIntensity={1.2} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0.62, -2.1]}>
              <boxGeometry args={[1.5, 0.1, 0.04]} />
              <meshStandardMaterial color="#c83a3a" emissive="#c83a3a" emissiveIntensity={0.9} toneMapped={false} />
            </mesh>
          </group>
        );
      case "tree":
        return <TreeProp color={color} accent={accent} />;
      case "bench":
        return (
          <group>
            <mesh position={[0, 0.46, 0]} castShadow>
              <boxGeometry args={[1.9, 0.08, 0.55]} />
              <meshStandardMaterial color={color} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.82, -0.26]} rotation={[-0.12, 0, 0]} castShadow>
              <boxGeometry args={[1.9, 0.42, 0.07]} />
              <meshStandardMaterial color={color} roughness={0.85} />
            </mesh>
            {[-0.78, 0.78].map((x) => (
              <mesh key={x} position={[x, 0.23, 0]} castShadow>
                <boxGeometry args={[0.08, 0.46, 0.5]} />
                <meshStandardMaterial color="#22262c" roughness={0.5} metalness={0.5} />
              </mesh>
            ))}
          </group>
        );
      case "fountain":
        return (
          <group>
            <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[3.0, 3.15, 0.7, 24]} />
              <meshStandardMaterial color={color} roughness={0.7} />
            </mesh>
            <mesh position={[0, 0.72, 0]}>
              <cylinderGeometry args={[2.72, 2.72, 0.06, 24]} />
              <meshStandardMaterial color="#2a5c86" emissive="#3f8fc4" emissiveIntensity={0.22} roughness={0.08} metalness={0.55} envMapIntensity={1.4} />
            </mesh>
            <mesh position={[0, 1.15, 0]} castShadow>
              <cylinderGeometry args={[0.3, 0.45, 0.9, 12]} />
              <meshStandardMaterial color={lighten(color, 0.12)} roughness={0.6} />
            </mesh>
            <mesh position={[0, 1.75, 0]} castShadow>
              <cylinderGeometry args={[1.05, 0.7, 0.28, 16]} />
              <meshStandardMaterial color={lighten(color, 0.2)} roughness={0.55} />
            </mesh>
            <mesh position={[0, 1.9, 0]}>
              <cylinderGeometry args={[0.95, 0.95, 0.04, 16]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.6} roughness={0.15} />
            </mesh>
            <mesh position={[0, 2.5, 0]}>
              <cylinderGeometry args={[0.06, 0.08, 1.1, 8]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.9} roughness={0.2} />
            </mesh>
            <mesh position={[0, 3.1, 0]}>
              <sphereGeometry args={[0.22, 10, 8]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1} roughness={0.2} />
            </mesh>
          </group>
        );
      case "statue":
        return (
          <group>
            <mesh position={[0, 0.4, 0]} castShadow>
              <boxGeometry args={[2.0, 0.8, 2.0]} />
              <meshStandardMaterial color="#2c313a" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.86, 0]} castShadow>
              <boxGeometry args={[1.5, 0.14, 1.5]} />
              <meshStandardMaterial color={accent} roughness={0.4} metalness={0.55} />
            </mesh>
            <mesh position={[0, 1.7, 0]} castShadow>
              <cylinderGeometry args={[0.28, 0.55, 1.6, 10]} />
              <meshStandardMaterial color={color} roughness={0.55} metalness={0.35} />
            </mesh>
            <mesh position={[0, 2.78, 0]} castShadow>
              <sphereGeometry args={[0.3, 12, 10]} />
              <meshStandardMaterial color={color} roughness={0.55} metalness={0.35} />
            </mesh>
            <mesh position={[0.42, 2.4, 0]} rotation={[0, 0, -0.7]} castShadow>
              <boxGeometry args={[0.18, 1.1, 0.18]} />
              <meshStandardMaterial color={color} roughness={0.55} metalness={0.35} />
            </mesh>
            <LabelSign text={p.label ?? "THE FOUNDER"} color={accent} position={[0, 0.95, 1.22]} width={1.9} />
          </group>
        );
      case "neon":
        return (
          <group>
            <mesh position={[0, 0, 0]}>
              <boxGeometry args={[0.12, 2.2, 3.2]} />
              <meshStandardMaterial color="#10141b" roughness={0.5} />
            </mesh>
            <mesh position={[0.08, 0.3, 0]}>
              <boxGeometry args={[0.04, 1.2, 2.3]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2.4} toneMapped={false} />
            </mesh>
            <pointLight position={[0.7, 0.3, 0]} intensity={2.5} distance={6} color={accent} />
          </group>
        );
      case "divider":
        return (
          <group>
            <mesh position={[0, 0.85, 0]} castShadow>
              <boxGeometry args={[0.12, 1.7, 2.4]} />
              <meshStandardMaterial color={color} roughness={0.8} />
            </mesh>
            <mesh position={[0, 1.72, 0]}>
              <boxGeometry args={[0.16, 0.06, 2.42]} />
              <meshStandardMaterial color={accent} roughness={0.4} metalness={0.5} />
            </mesh>
          </group>
        );
      case "locker":
        return (
          <group>
            {[0, 1, 2].map((i) => (
              <group key={i} position={[(i - 1) * 0.62, 0.95, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[0.58, 1.9, 0.5]} />
                  <meshStandardMaterial color={color} roughness={0.55} metalness={0.35} />
                </mesh>
                {[0.42, -0.1, -0.56].map((y) => (
                  <mesh key={y} position={[0, y, 0.26]}>
                    <boxGeometry args={[0.44, 0.02, 0.01]} />
                    <meshStandardMaterial color="#11151b" roughness={0.7} />
                  </mesh>
                ))}
                <mesh position={[0.17, 0, 0.27]}>
                  <boxGeometry args={[0.05, 0.14, 0.03]} />
                  <meshStandardMaterial color={accent} roughness={0.3} metalness={0.7} />
                </mesh>
              </group>
            ))}
          </group>
        );
      case "stairs":
        return (
          <group>
            {[0, 1, 2, 3, 4].map((i) => (
              <mesh key={i} position={[0, 0.14 + i * 0.26, i * 0.36]} castShadow receiveShadow>
                <boxGeometry args={[2.0, 0.28, 0.38]} />
                <meshStandardMaterial color={darken(color, 0.05 + i * 0.03)} roughness={0.75} />
              </mesh>
            ))}
            <mesh position={[0, 0.9, -0.1]}>
              <boxGeometry args={[2.06, 0.06, 0.08]} />
              <meshStandardMaterial color={accent} roughness={0.4} metalness={0.5} />
            </mesh>
          </group>
        );
      case "elevator":
        return (
          <group>
            <mesh position={[0, 1.7, 0]} castShadow>
              <boxGeometry args={[3.0, 3.4, 0.45]} />
              <meshStandardMaterial color="#2a303a" roughness={0.45} metalness={0.5} />
            </mesh>
            <mesh position={[-0.58, 1.35, 0.24]}>
              <boxGeometry args={[1.1, 2.5, 0.06]} />
              <meshStandardMaterial color="#6b7480" roughness={0.22} metalness={0.85} />
            </mesh>
            <mesh position={[0.58, 1.35, 0.24]}>
              <boxGeometry args={[1.1, 2.5, 0.06]} />
              <meshStandardMaterial color="#6b7480" roughness={0.22} metalness={0.85} />
            </mesh>
            <mesh position={[0, 1.35, 0.28]}>
              <boxGeometry args={[0.05, 2.5, 0.02]} />
              <meshStandardMaterial color="#12161c" roughness={0.6} />
            </mesh>
            <mesh position={[0, 2.94, 0.27]}>
              <boxGeometry args={[1.4, 0.26, 0.06]} />
              <meshStandardMaterial color="#0d1117" roughness={0.4} />
            </mesh>
            <mesh position={[0, 2.94, 0.31]}>
              <boxGeometry args={[0.9, 0.1, 0.02]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2} toneMapped={false} />
            </mesh>
            <mesh position={[1.75, 1.3, 0.15]}>
              <boxGeometry args={[0.2, 0.42, 0.06]} />
              <meshStandardMaterial color="#0f131a" roughness={0.4} />
            </mesh>
            <mesh position={[1.75, 1.38, 0.19]}>
              <sphereGeometry args={[0.045, 8, 6]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={2} toneMapped={false} />
            </mesh>
          </group>
        );
      case "reception":
        return (
          <group>
            <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
              <boxGeometry args={[4.2, 1.12, 1.1]} />
              <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
            </mesh>
            <mesh position={[0, 1.15, 0.04]} castShadow>
              <boxGeometry args={[4.4, 0.09, 1.26]} />
              <meshStandardMaterial color={lighten(color, 0.2)} roughness={0.3} metalness={0.35} />
            </mesh>
            <mesh position={[0, 0.56, 0.57]}>
              <boxGeometry args={[3.6, 0.72, 0.04]} />
              <meshStandardMaterial color={accent} roughness={0.45} metalness={0.35} />
            </mesh>
            <mesh position={[0, 2.9, -0.5]}>
              <boxGeometry args={[5.2, 1.3, 0.18]} />
              <meshStandardMaterial color="#141a22" roughness={0.5} />
            </mesh>
            <mesh position={[0, 2.9, -0.4]}>
              <boxGeometry args={[4.9, 1.05, 0.04]} />
              <meshStandardMaterial color={darken(color, 0.35)} roughness={0.55} emissive={accent} emissiveIntensity={0.22} />
            </mesh>
            <mesh position={[0, 2.9, -0.36]}>
              <boxGeometry args={[3.4, 0.12, 0.03]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.8} toneMapped={false} />
            </mesh>
            {labelTex && (
              <mesh position={[0, 2.9, -0.33]}>
                <planeGeometry args={[3.9, 0.95]} />
                <meshBasicMaterial map={labelTex} transparent toneMapped={false} />
              </mesh>
            )}
            <mesh position={[-1.5, 1.3, 0.1]}>
              <boxGeometry args={[0.5, 0.3, 0.36]} />
              <meshStandardMaterial color="#12161d" roughness={0.4} />
            </mesh>
            <mesh position={[-1.5, 1.42, 0.29]}>
              <planeGeometry args={[0.42, 0.16]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          </group>
        );
      case "printer":
        return (
          <group>
            <mesh position={[0, 0.3, 0]} castShadow>
              <boxGeometry args={[1.2, 0.6, 0.9]} />
              <meshStandardMaterial color="#262c35" roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.78, 0]} castShadow>
              <boxGeometry args={[1.12, 0.44, 0.8]} />
              <meshStandardMaterial color="#cfd4d9" roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.62, 0.42]}>
              <boxGeometry args={[0.8, 0.04, 0.2]} />
              <meshStandardMaterial color="#e8e4da" roughness={0.9} />
            </mesh>
            <mesh position={[0.32, 0.88, 0.41]}>
              <boxGeometry args={[0.26, 0.12, 0.02]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.6} toneMapped={false} />
            </mesh>
          </group>
        );
      case "coffee":
        return <CoffeeCornerProp p={p} />;
      case "water":
        return (
          <group>
            <mesh position={[0, 0.5, 0]} castShadow>
              <boxGeometry args={[0.62, 1.0, 0.62]} />
              <meshStandardMaterial color="#c8ccd1" roughness={0.55} />
            </mesh>
            <mesh position={[0, 1.42, 0]} castShadow>
              <cylinderGeometry args={[0.26, 0.28, 0.82, 12]} />
              <meshStandardMaterial color="#6fb4e8" roughness={0.15} metalness={0.1} transparent opacity={0.82} />
            </mesh>
            <mesh position={[0, 0.86, 0.32]}>
              <boxGeometry args={[0.2, 0.06, 0.08]} />
              <meshStandardMaterial color={accent} roughness={0.4} metalness={0.5} />
            </mesh>
            <mesh position={[0, 0.62, 0.32]}>
              <boxGeometry args={[0.26, 0.04, 0.1]} />
              <meshStandardMaterial color="#262c35" roughness={0.5} />
            </mesh>
          </group>
        );
      case "vending":
        return (
          <group>
            <mesh position={[0, 0.95, 0]} castShadow>
              <boxGeometry args={[1.3, 1.9, 0.75]} />
              <meshStandardMaterial color={color} roughness={0.5} />
            </mesh>
            <mesh position={[-0.18, 1.05, 0.385]}>
              <boxGeometry args={[0.78, 1.34, 0.02]} />
              <meshStandardMaterial color="#101822" emissive={accent} emissiveIntensity={0.5} roughness={0.2} />
            </mesh>
            {[0, 1, 2].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <mesh key={`${r}-${c}`} position={[-0.46 + c * 0.19, 0.55 + r * 0.42, 0.4]}>
                  <boxGeometry args={[0.12, 0.22, 0.02]} />
                  <meshStandardMaterial color={r === 1 ? accent : lighten(color, 0.25)} roughness={0.5} />
                </mesh>
              ))
            )}
            <mesh position={[0.48, 0.9, 0.39]}>
              <boxGeometry args={[0.16, 0.5, 0.03]} />
              <meshStandardMaterial color="#10141b" roughness={0.4} />
            </mesh>
            <mesh position={[0.48, 0.98, 0.41]}>
              <planeGeometry args={[0.12, 0.2]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
            <pointLight position={[0, 1.2, 0.9]} intensity={1.4} distance={4} color={accent} />
          </group>
        );
      case "art":
        return (
          <group>
            <mesh castShadow>
              <boxGeometry args={[1.7, 2.1, 0.08]} />
              <meshStandardMaterial color="#c9b27a" roughness={0.4} metalness={0.45} />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <planeGeometry args={[1.46, 1.86]} />
              <meshStandardMaterial color={color} roughness={0.85} />
            </mesh>
            <mesh position={[-0.25, 0.32, 0.07]}>
              <circleGeometry args={[0.42, 20]} />
              <meshStandardMaterial color={accent} roughness={0.8} />
            </mesh>
            <mesh position={[0.28, -0.3, 0.075]}>
              <boxGeometry args={[0.6, 0.5, 0.02]} />
              <meshStandardMaterial color={lighten(color, 0.3)} roughness={0.85} />
            </mesh>
            <mesh position={[0.1, 0.1, 0.08]}>
              <boxGeometry args={[0.9, 0.06, 0.02]} />
              <meshStandardMaterial color="#14171d" roughness={0.8} />
            </mesh>
          </group>
        );
      case "monitorWall":
        return (
          <group>
            <mesh castShadow>
              <boxGeometry args={[6.2, 2.6, 0.14]} />
              <meshStandardMaterial color="#0b0f15" roughness={0.35} />
            </mesh>
            {whiteboardTex && (
              <mesh position={[0, 0, 0.08]}>
                <planeGeometry args={[5.9, 2.32]} />
                <meshStandardMaterial map={whiteboardTex} emissiveMap={whiteboardTex} emissive="#ffffff" emissiveIntensity={0.55} roughness={0.4} />
              </mesh>
            )}
            <mesh position={[0, -1.22, 0.1]}>
              <boxGeometry args={[5.9, 0.06, 0.06]} />
              <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1.8} toneMapped={false} />
            </mesh>
          </group>
        );
      case "bar":
        return (
          <group>
            <mesh position={[0, 0.55, 0]} castShadow>
              <boxGeometry args={[3.6, 1.1, 0.8]} />
              <meshStandardMaterial color={color} roughness={0.45} />
            </mesh>
            <mesh position={[0, 1.13, 0.02]} castShadow>
              <boxGeometry args={[3.8, 0.08, 0.96]} />
              <meshStandardMaterial color={lighten(color, 0.2)} roughness={0.28} metalness={0.3} />
            </mesh>
            <mesh position={[0, 0.55, 0.42]}>
              <boxGeometry args={[3.2, 0.62, 0.03]} />
              <meshStandardMaterial color={accent} roughness={0.5} />
            </mesh>
            {[-1.0, -0.55, -0.1, 0.35, 0.8].map((x, i) => (
              <mesh key={i} position={[x, 1.35, -0.1]} castShadow>
                <cylinderGeometry args={[0.06, 0.07, 0.34 + (i % 2) * 0.1, 8]} />
                <meshStandardMaterial color={i % 2 ? "#7a4a2a" : "#3a5a4a"} roughness={0.2} />
              </mesh>
            ))}
            <mesh position={[0, 2.2, -0.25]}>
              <boxGeometry args={[3.4, 0.9, 0.3]} />
              <meshStandardMaterial color={darken(color, 0.3)} roughness={0.7} />
            </mesh>
            {[-0.9, -0.3, 0.3, 0.9].map((x) => (
              <mesh key={x} position={[x, 2.2, -0.09]}>
                <planeGeometry args={[0.34, 0.56]} />
                <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.5} roughness={0.3} />
              </mesh>
            ))}
            <pointLight position={[0, 2.0, 0.8]} intensity={2.4} distance={6} color="#ffb87a" />
          </group>
        );
      default:
        return (
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[1, 1, 1]} />
            <meshStandardMaterial color={color} roughness={0.7} />
          </mesh>
        );
    }
  })();

  return (
    <group position={p.position} rotation={[0, p.rotation ?? 0, 0]} scale={p.scale ?? [1, 1, 1]}>
      {body}
      {p.type !== "reception" && p.type !== "coffee" && labelTex && (
        <mesh position={[0, p.type === "statue" ? 3.8 : 2.4, 0]}>
          <planeGeometry args={[Math.min(3.4, p.label!.length * 0.22), Math.min(3.4, p.label!.length * 0.22) * 0.25]} />
          <meshBasicMaterial map={labelTex} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

/** Floating interaction beacon + floor ring (purely visual; proximity is handled by Player). */
export function InteractBeacon({ position, accent = "#d4af5a" }: { position: Vec3; accent?: string }) {
  const gem = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const glowTex = useMemo(() => cachedTexture(`glow:${accent}`, () => makeGlowTexture(accent)), [accent]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (gem.current) {
      gem.current.position.y = 2.1 + Math.sin(t * 2.1) * 0.12;
      gem.current.rotation.y = t * 1.4;
    }
    if (ring.current) {
      const s = 1 + Math.sin(t * 2.1) * 0.08;
      ring.current.scale.set(s, s, s);
    }
  });
  return (
    <group position={[position[0], 0, position[2]]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.6, 0.74, 28]} />
        <meshBasicMaterial color={accent} transparent opacity={0.65} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh ref={gem} position={[0, 2.1, 0]}>
        <octahedronGeometry args={[0.11, 0]} />
        <meshBasicMaterial color={accent} toneMapped={false} />
      </mesh>
      {glowTex && (
        <sprite position={[0, 2.1, 0]} scale={[0.9, 0.9, 0.9]}>
          <spriteMaterial map={glowTex} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} />
        </sprite>
      )}
    </group>
  );
}
