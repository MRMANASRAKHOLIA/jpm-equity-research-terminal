"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { getScene } from "@/game/data/scenes";
import { CITY_BUILDINGS, type CityBuilding } from "@/game/data/scenes/city";
import { CINEMATICS } from "@/game/data/cinematics";
import { ITEM_MAP } from "@/game/data/items";
import type { ColliderDef, SceneDef, SceneId, ScenePropDef } from "@/game/types";
import { WALL_H } from "@/game/data/scenes/helpers";
import { skyForTime, type TimePhase } from "@/game/systems/clock";
import { useWeather } from "@/game/systems/weather";
import { PropMesh, InteractBeacon } from "./Props";
import {
  floorStyleForScene,
  makeCityGroundTexture,
  makeFacadeTexture,
  makeInteriorFloorTexture,
  makeSignTexture,
  makeWallTexture,
} from "./textures";
import { useAtmosphere } from "./atmosphereStore";
import { DustMotes, RainFX } from "./WeatherFX";
import { CrowdLayer, FountainFX, TrafficLayer } from "./CityLife";

export { useAtmosphere } from "./atmosphereStore";

// ---------------------------------------------------------------------------
// Atmosphere: sun/moon, hemisphere, fog, PMREM environment, weather blending
// ---------------------------------------------------------------------------

const INTERIOR_FOG = "#121926";
const INTERIOR_BG = "#10151f";

const SHADOW_SIZE: Record<string, number> = { off: 512, low: 1024, medium: 2048, high: 4096 };

function Atmosphere({ sceneId, cinematic }: { sceneId: SceneId; cinematic: boolean }) {
  const scene = useThree((s) => s.scene);
  const gl = useThree((s) => s.gl);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const acc = useRef(0);
  const flashRef = useRef(0);
  const nextBolt = useRef(8 + Math.random() * 14);
  const shadowQuality = useGame((s) => s.settings.shadowQuality);
  const viewDistance = useGame((s) => s.settings.viewDistance);
  const ambientEffects = useGame((s) => s.settings.ambientEffects);
  const quality = useGame((s) => s.settings.quality);
  const fog = useMemo(() => new THREE.Fog(INTERIOR_FOG, 24, 70), []);
  const bg = useMemo(() => new THREE.Color(INTERIOR_BG), []);
  const tmpA = useMemo(() => new THREE.Color(), []);
  const tmpB = useMemo(() => new THREE.Color(), []);
  const tmpC = useMemo(() => new THREE.Color(), []);

  // scene fog/background
  useEffect(() => {
    scene.fog = fog;
    scene.background = bg;
    return () => {
      if (scene.fog === fog) scene.fog = null;
    };
  }, [scene, fog, bg]);

  // procedural PMREM environment map (no remote assets) for PBR reflections
  useEffect(() => {
    let rt: THREE.WebGLRenderTarget | null = null;
    try {
      const pmrem = new THREE.PMREMGenerator(gl);
      const room = new RoomEnvironment();
      rt = pmrem.fromScene(room, 0.04);
      scene.environment = rt.texture;
      scene.environmentIntensity = 0.55;
      room.dispose();
      pmrem.dispose();
    } catch {
      /* environment reflections are optional */
    }
    return () => {
      if (scene.environment === rt?.texture) scene.environment = null;
      rt?.dispose();
    };
  }, [gl, scene]);

  // shadow map resolution follows the quality setting
  useEffect(() => {
    const l = sun.current;
    if (!l) return;
    const size = SHADOW_SIZE[shadowQuality] ?? 2048;
    l.castShadow = shadowQuality !== "off";
    if (l.shadow.mapSize.width !== size) {
      l.shadow.mapSize.set(size, size);
      if (l.shadow.map) {
        l.shadow.map.dispose();
        l.shadow.map = null;
      }
      l.shadow.needsUpdate = true;
    }
  }, [shadowQuality, quality]);

  useFrame((_, dt) => {
    acc.current += dt;
    if (acc.current < 0.1) return;
    const step = acc.current;
    acc.current = 0;
    const minutes = useGame.getState().clock.minutes;
    const outdoor = sceneId === "city" || cinematic;
    const sky = skyForTime(minutes);
    const weather = useWeather.getState();
    const atmo = useAtmosphere.getState();

    // lightning storm envelope
    if (outdoor && ambientEffects && weather.intensity > 0.55) {
      nextBolt.current -= step;
      if (nextBolt.current <= 0) {
        flashRef.current = 0.85;
        nextBolt.current = 7 + Math.random() * 16;
      }
    }
    flashRef.current = Math.max(0, flashRef.current * Math.exp(-step * 7.5));
    const flash = flashRef.current;

    const cloud = outdoor ? Math.max(0, Math.min(1, weather.cloud)) : 0;
    tmpC.set("#8a94a4"); // grey cloud tint
    let topHexVal = atmo.top;
    let botHexVal = atmo.bottom;

    if (outdoor) {
      // sky palette modulated by weather
      topHexVal = `#${tmpA.set(sky.top).lerp(tmpB.set("#3f4757"), cloud * 0.72).getHexString()}`;
      botHexVal = `#${tmpA.set(sky.bottom).lerp(tmpB.set("#8a94a4"), cloud * 0.78).getHexString()}`;
      const fogCol = new THREE.Color(sky.fog).lerp(tmpC, cloud * 0.62);
      if (flash > 0.05) fogCol.lerp(new THREE.Color("#b9c6e0"), flash * 0.5);
      fog.color.copy(fogCol);
      fog.near = 46 * viewDistance;
      fog.far = Math.max(120, 250 * viewDistance * (1 - cloud * 0.36 - weather.intensity * 0.1));
      bg.copy(fogCol);
      scene.background = bg;

      if (sun.current) {
        const hour = (minutes % 1440) / 60;
        const dayT = Math.min(1, Math.max(0, (hour - 6) / 12));
        const angle = dayT * Math.PI;
        const isNight = sky.windowsLit && (hour >= 18.4 || hour < 5.6);
        const sunK = (1 - cloud * 0.58) * (cinematic ? 1.2 : 1);
        sun.current.intensity = sky.sun * Math.max(0.2, sunK) + flash * 2.4;
        tmpA.set(sky.sunColor).lerp(tmpB.set("#dfe8f5"), cloud * 0.62);
        sun.current.color.copy(tmpA);
        if (isNight) {
          // moonlight from the south-east so plaza-facing facades still read at night
          sun.current.position.set(28, 48, 34);
        } else {
          // arc east → west across the southern sky so street-facing facades catch light
          sun.current.position.set(Math.cos(angle) * 70, 26 + Math.sin(angle) * 60, 30 + Math.sin(angle) * 20);
        }
      }
      if (hemi.current) {
        hemi.current.intensity = sky.ambient * 1.32 * (1 - cloud * 0.2) + flash * 1.8;
        tmpA.set(sky.ambientColor).lerp(tmpB.set("#aeb8c9"), cloud * 0.55);
        hemi.current.color.copy(tmpA);
        hemi.current.groundColor.set(weather.wetness > 0.3 ? "#202733" : "#2a2f38");
      }
      scene.environmentIntensity = Math.max(0.12, 0.3 + sky.ambient * 0.32 - cloud * 0.12 + flash * 0.7);
      gl.toneMappingExposure = 1.12 + (1 - sky.night) * 0.15 + flash * 0.28 - cloud * 0.05;
    } else {
      fog.color.set(INTERIOR_FOG);
      fog.near = 30;
      fog.far = Math.max(60, 95 * viewDistance);
      topHexVal = INTERIOR_BG;
      botHexVal = INTERIOR_BG;
      bg.set(INTERIOR_BG);
      scene.background = bg;
      if (sun.current) {
        sun.current.intensity = 1.15;
        sun.current.color.set("#fff0d8");
        sun.current.position.set(12, 26, 8);
      }
      if (hemi.current) {
        hemi.current.intensity = 1.85;
        hemi.current.color.set("#f2f5fc");
        hemi.current.groundColor.set("#4a4f5c");
      }
      scene.environmentIntensity = quality === "low" ? 0.35 : 0.62;
      gl.toneMappingExposure = 1.12;
    }

    // day phase string must match TimePhase for store consumers
    const hour = minutes / 60;
    const timePhase: TimePhase = sky.windowsLit
      ? hour < 7.5
        ? "dawn"
        : hour < 18.5
          ? "afternoon"
          : "evening"
      : hour < 12
        ? "morning"
        : hour < 16
          ? "midday"
          : "afternoon";
    const lit = sky.windowsLit || cloud > 0.88;
    const round2 = (n: number) => Math.round(n * 100) / 100;
    if (
      atmo.phase !== timePhase ||
      atmo.lit !== lit ||
      atmo.indoor !== !outdoor ||
      atmo.top !== topHexVal ||
      atmo.bottom !== botHexVal ||
      atmo.cloud !== round2(cloud) ||
      Math.abs(atmo.flash - flash) > 0.03 ||
      atmo.night !== round2(sky.night) ||
      atmo.golden !== round2(sky.golden)
    ) {
      useAtmosphere.getState().setAtmo({
        phase: timePhase,
        top: topHexVal,
        bottom: botHexVal,
        fog: `#${fog.color.getHexString()}`,
        sun: sky.sun,
        ambient: sky.ambient,
        sunColor: sky.sunColor,
        ambientColor: sky.ambientColor,
        lit,
        indoor: !outdoor,
        cloud: round2(cloud),
        flash: round2(flash),
        golden: round2(sky.golden),
        night: round2(sky.night),
      });
    }
  });

  return (
    <>
      <directionalLight
        ref={sun}
        position={[40, 60, -20]}
        intensity={1.5}
        color="#fff1d6"
        castShadow={shadowQuality !== "off"}
        shadow-mapSize-width={SHADOW_SIZE[shadowQuality] ?? 2048}
        shadow-mapSize-height={SHADOW_SIZE[shadowQuality] ?? 2048}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-near={1}
        shadow-camera-far={220}
        shadow-bias={-0.0005}
        shadow-radius={shadowQuality === "high" ? 3 : 2}
      />
      <hemisphereLight ref={hemi} args={["#cfe0f5", "#2a2f38", 1]} />
    </>
  );
}

// ---------------------------------------------------------------------------
// City
// ---------------------------------------------------------------------------

const facadeCache = new Map<string, THREE.Texture | null>();
function getFacade(b: CityBuilding, lit: boolean): THREE.Texture | null {
  const key = `${b.id}:${lit ? "lit" : "day"}`;
  if (facadeCache.has(key)) return facadeCache.get(key) ?? null;
  let seed = 0;
  for (let i = 0; i < b.id.length; i++) seed = (seed * 31 + b.id.charCodeAt(i)) % 9973;
  const tex = makeFacadeTexture(b.color, b.accent, lit, seed + 11);
  if (tex) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
  }
  facadeCache.set(key, tex);
  return tex;
}

const signCache = new Map<string, THREE.Texture | null>();
function getSign(text: string, color: string): THREE.Texture | null {
  const key = `${text}:${color}`;
  if (signCache.has(key)) return signCache.get(key) ?? null;
  const tex = makeSignTexture(text, color);
  signCache.set(key, tex);
  return tex;
}

function shadeHex(hex: string, amt: number): string {
  try {
    const c = new THREE.Color(hex);
    c.lerp(new THREE.Color(amt > 0 ? "#ffffff" : "#000000"), Math.abs(amt));
    return `#${c.getHexString()}`;
  } catch {
    return hex;
  }
}

const BuildingMesh = memo(function BuildingMesh({ b, lit }: { b: CityBuilding; lit: boolean }) {
  const materials = useMemo(() => {
    const tex = getFacade(b, lit);
    const glassy = b.style === "glass";
    const params: THREE.MeshStandardMaterialParameters = {
      map: tex ?? undefined,
      color: tex ? "#ffffff" : b.color,
      roughness: glassy ? 0.24 : b.style === "brick" ? 0.82 : 0.46,
      metalness: glassy ? 0.62 : b.style === "brick" ? 0.05 : 0.34,
      envMapIntensity: glassy ? 1.35 : 0.8,
      emissive: lit ? new THREE.Color(b.accent) : new THREE.Color("#000000"),
      emissiveIntensity: lit ? 0.34 : 0,
    };
    // Only pass emissiveMap when it exists — three.js warns on an explicit
    // `undefined` value for texture slots.
    if (lit && tex) params.emissiveMap = tex;
    const facade = new THREE.MeshStandardMaterial(params);
    const roof = new THREE.MeshStandardMaterial({ color: shadeHex(b.color, 0.12), roughness: 0.85, metalness: 0.15 });
    const bottom = new THREE.MeshStandardMaterial({ color: "#0c1016", roughness: 0.9 });
    // BoxGeometry material order: +x, -x, +y, -y, +z, -z
    return [facade, facade, roof, bottom, facade, facade];
  }, [b, lit]);

  const signTex = getSign(b.sign ?? b.name, b.accent);
  const signTopY = b.h > 24 ? b.h - 5 : Math.min(b.h - 2.2, 5.5);
  const frontZ = b.z + b.d / 2 + 0.14;
  const entranceW = Math.min(b.w * 0.62, 11);
  const glow = lit ? 1 : 0.3;

  return (
    <group>
      <mesh position={[b.x, b.h / 2, b.z]} material={materials} castShadow receiveShadow>
        <boxGeometry args={[b.w, b.h, b.d]} />
      </mesh>

      {/* vertical corner pilasters for architectural depth */}
      {[-1, 1].map((sx) => (
        <mesh key={`pil${sx}`} position={[b.x + sx * (b.w / 2 - 0.35), b.h / 2, b.z + b.d / 2 - 0.1]} castShadow>
          <boxGeometry args={[0.6, b.h, 0.6]} />
          <meshStandardMaterial color={shadeHex(b.color, 0.1)} roughness={0.5} metalness={0.35} envMapIntensity={0.9} />
        </mesh>
      ))}

      {/* accent crown + vertical architectural fins */}
      <mesh position={[b.x, b.h + 0.18, b.z]}>
        <boxGeometry args={[b.w + 0.3, 0.36, b.d + 0.3]} />
        <meshStandardMaterial
          color={shadeHex(b.color, 0.18)}
          emissive={b.accent}
          emissiveIntensity={lit ? 1.6 : 0.35}
          roughness={0.38}
          metalness={0.5}
          envMapIntensity={1.2}
        />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[b.x + sx * (b.w / 2 - 0.25), b.h / 2, frontZ - 0.02]}>
          <boxGeometry args={[0.26, b.h * 0.96, 0.16]} />
          <meshStandardMaterial
            color={b.accent}
            emissive={b.accent}
            emissiveIntensity={glow * 1.15}
            roughness={0.35}
            metalness={0.55}
          />
        </mesh>
      ))}
      {/* horizontal accent bands */}
      {[0.32, 0.62, 0.86].map((f) => (
        <mesh key={f} position={[b.x, b.h * f, frontZ - 0.03]}>
          <boxGeometry args={[b.w * 0.985, 0.18, 0.12]} />
          <meshStandardMaterial color={b.accent} emissive={b.accent} emissiveIntensity={glow} roughness={0.38} metalness={0.55} />
        </mesh>
      ))}

      {/* street-level canopy & shopfront glazing */}
      <mesh position={[b.x, 0.35, b.z + b.d / 2 + 0.55]} castShadow>
        <boxGeometry args={[b.w + 0.6, 0.7, 1.1]} />
        <meshStandardMaterial color={shadeHex(b.color, -0.18)} roughness={0.55} metalness={0.3} />
      </mesh>
      <mesh position={[b.x, 4.2, b.z + b.d / 2 + 0.06]}>
        <planeGeometry args={[b.w * 0.92, 3.1]} />
        <meshStandardMaterial
          color="#10161f"
          roughness={0.12}
          metalness={0.72}
          envMapIntensity={1.4}
          emissive={b.accent}
          emissiveIntensity={lit ? 0.2 : 0.05}
        />
      </mesh>

      {/* rooftop details */}
      {b.rooftop && (
        <>
          <mesh position={[b.x, b.h + 1.4, b.z]} castShadow>
            <boxGeometry args={[b.w * 0.35, 2.2, b.d * 0.35]} />
            <meshStandardMaterial color={shadeHex(b.color, 0.16)} roughness={0.75} metalness={0.2} />
          </mesh>
          <mesh position={[b.x + b.w * 0.2, b.h + 1.0, b.z - b.d * 0.15]}>
            <boxGeometry args={[2.4, 1.3, 2.2]} />
            <meshStandardMaterial color="#3c4450" roughness={0.6} metalness={0.45} />
          </mesh>
          <mesh position={[b.x, b.h + 5.2, b.z]}>
            <cylinderGeometry args={[0.12, 0.2, 7.5, 6]} />
            <meshStandardMaterial color="#3a4250" roughness={0.42} metalness={0.65} />
          </mesh>
          <mesh position={[b.x, b.h + 9.1, b.z]}>
            <sphereGeometry args={[0.28, 8, 6]} />
            <meshStandardMaterial color="#ff6a5a" emissive="#ff4a3a" emissiveIntensity={lit ? 2.6 : 1} toneMapped={false} />
          </mesh>
        </>
      )}

      {/* main sign */}
      {signTex && (
        <mesh position={[b.x, signTopY, frontZ + 0.05]}>
          <planeGeometry args={[Math.min(b.w * 0.8, 15), Math.min(b.w * 0.8, 15) * 0.25]} />
          <meshBasicMaterial map={signTex} toneMapped={false} transparent />
        </mesh>
      )}

      {/* street-level entrance for enterable buildings */}
      {b.enterScene && (
        <>
          <mesh position={[b.x, 1.7, b.z + b.d / 2 + 0.1]}>
            <planeGeometry args={[3.6, 3.2]} />
            <meshStandardMaterial
              color="#0d1520"
              emissive={b.accent}
              emissiveIntensity={lit ? 0.85 : 0.45}
              roughness={0.15}
              metalness={0.6}
              envMapIntensity={1.4}
            />
          </mesh>
          <mesh position={[b.x, 1.7, b.z + b.d / 2 + 0.14]}>
            <planeGeometry args={[0.12, 3.1]} />
            <meshBasicMaterial color={b.accent} toneMapped={false} />
          </mesh>
          <mesh position={[b.x, 3.35, b.z + b.d / 2 + 0.65]}>
            <boxGeometry args={[4.6, 0.22, 1.5]} />
            <meshStandardMaterial color="#161c25" roughness={0.45} metalness={0.45} emissive={b.accent} emissiveIntensity={0.35} />
          </mesh>
          <mesh position={[b.x, 4.6, b.z + b.d / 2 + 0.2]}>
            <planeGeometry args={[entranceW, entranceW * 0.22]} />
            {signTex && <meshBasicMaterial map={signTex} toneMapped={false} transparent />}
          </mesh>
          {/* door planters */}
          {[-2.9, 2.9].map((dx) => (
            <group key={dx} position={[b.x + dx, 0.42, b.z + b.d / 2 + 0.85]}>
              <mesh>
                <cylinderGeometry args={[0.34, 0.28, 0.84, 10]} />
                <meshStandardMaterial color="#2a2e36" roughness={0.55} metalness={0.35} />
              </mesh>
              <mesh position={[0, 0.6, 0]}>
                <sphereGeometry args={[0.42, 10, 8]} />
                <meshStandardMaterial color="#2f5a42" roughness={0.85} />
              </mesh>
            </group>
          ))}
          <pointLight position={[b.x, 3.1, b.z + b.d / 2 + 1.6]} intensity={lit ? 7 : 3} distance={12} color={b.accent} decay={1.5} />
        </>
      )}
    </group>
  );
});

function SkyDome() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTop: { value: new THREE.Color("#3c7fc4") },
          uBottom: { value: new THREE.Color("#cfe4f4") },
          uTime: { value: 0 },
          uCloud: { value: 0 },
          uFlash: { value: 0 },
          uNight: { value: 0 },
        },
        vertexShader: `varying vec3 vPos; void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform vec3 uTop; uniform vec3 uBottom; uniform float uTime; uniform float uCloud; uniform float uFlash; uniform float uNight;
          varying vec3 vPos;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
          void main(){
            vec3 d = normalize(vPos);
            float h = d.y;
            float t = smoothstep(-0.06, 0.62, h);
            vec3 col = mix(uBottom, uTop, t);
            // stars
            if (uNight > 0.05 && h > 0.04) {
              vec3 cell = floor(d * 170.0);
              float st = hash(cell);
              float tw = 0.55 + 0.45 * sin(uTime * 2.2 + st * 80.0);
              float star = smoothstep(0.9972, 1.0, st) * tw;
              col += vec3(0.82, 0.88, 1.0) * star * uNight * (1.0 - uCloud) * smoothstep(0.04, 0.3, h) * 1.4;
            }
            // drifting layered clouds
            float n = sin(d.x * 3.1 + uTime * 0.014) * sin(d.z * 2.7 - uTime * 0.01 + d.y * 3.0);
            n += 0.55 * sin(d.x * 6.3 - uTime * 0.021 + d.z * 4.1) * sin(d.y * 5.0 + uTime * 0.016);
            n += 0.25 * sin(d.x * 11.0 + d.y * 9.0 + uTime * 0.03);
            n = n * 0.5 + 0.5;
            float bands = smoothstep(0.01, 0.38, h);
            float amt = smoothstep(0.58 - uCloud * 0.42, 0.88, n) * bands * clamp(0.25 + uCloud * 0.9, 0.0, 1.0);
            vec3 cloudCol = mix(vec3(0.9, 0.91, 0.95), vec3(0.3, 0.34, 0.43), uCloud);
            cloudCol = mix(cloudCol, vec3(0.98, 0.72, 0.52), (1.0 - uCloud) * 0.3 * smoothstep(0.0, 0.35, h));
            col = mix(col, cloudCol, clamp(amt * (0.5 + uCloud * 0.7), 0.0, 0.92));
            // horizon haze
            col = mix(col, uBottom, (1.0 - smoothstep(-0.02, 0.14, h)) * 0.45);
            // lightning flash
            col += vec3(0.72, 0.8, 1.0) * uFlash * smoothstep(0.05, 0.7, h) * 0.9;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    []
  );
  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime;
    const a = useAtmosphere.getState();
    material.uniforms.uTop.value.set(a.top);
    material.uniforms.uBottom.value.set(a.bottom);
    material.uniforms.uCloud.value = a.cloud;
    material.uniforms.uFlash.value = a.flash;
    material.uniforms.uNight.value = a.night;
  });
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[340, 32, 20]} />
    </mesh>
  );
}

/** City ground with weather-reactive wet reflections and puddles. */
function CityGround() {
  const groundTex = useMemo(() => makeCityGroundTexture(), []);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(() => {
    const m = mat.current;
    if (!m) return;
    const w = useWeather.getState();
    const wet = w.wetness;
    const night = useAtmosphere.getState().night;
    const cloud = useAtmosphere.getState().cloud;
    const lift = 1.02 + (1 - night) * (0.32 - cloud * 0.1);
    m.roughness = 0.93 - wet * 0.74;
    m.metalness = 0.04 + wet * 0.42;
    m.envMapIntensity = 0.45 + wet * 1.75;
    const dim = 1 - wet * 0.26;
    m.color.setRGB(lift * dim, lift * dim * 0.985, lift * dim * 0.95);
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.03, 0]} receiveShadow>
      <planeGeometry args={[190, 190]} />
      <meshStandardMaterial ref={mat} map={groundTex ?? undefined} color={groundTex ? "#ffffff" : "#262b33"} roughness={0.92} metalness={0.05} />
    </mesh>
  );
}

function CityScene({ cinematic }: { cinematic: boolean }) {
  const lit = useAtmosphere((s) => s.lit);
  const def = getScene("city");
  const props = def.props;
  const ambientEffects = useGame((s) => s.settings.ambientEffects);

  return (
    <group>
      <SkyDome />
      <CityGround />
      {/* outer terrain */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
        <planeGeometry args={[760, 760]} />
        <meshStandardMaterial color="#141920" roughness={1} />
      </mesh>

      {CITY_BUILDINGS.map((b) => (
        <BuildingMesh key={b.id} b={b} lit={lit} />
      ))}

      {props.map((p) => (
        <PropMesh key={p.id} prop={p} />
      ))}

      <TrafficLayer />
      <CrowdLayer />
      {ambientEffects && <FountainFX />}
      <RainFX />

      {!cinematic && <InteractMarkers sceneId="city" />}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Interiors
// ---------------------------------------------------------------------------

const FLOOR_PBR: Record<string, { roughness: number; metalness: number; envMapIntensity: number; repeat: number }> = {
  marble: { roughness: 0.2, metalness: 0.28, envMapIntensity: 1.35, repeat: 4.5 },
  wood: { roughness: 0.46, metalness: 0.04, envMapIntensity: 0.75, repeat: 3.2 },
  carpet: { roughness: 0.96, metalness: 0.0, envMapIntensity: 0.22, repeat: 2.6 },
  tile: { roughness: 0.3, metalness: 0.2, envMapIntensity: 1.05, repeat: 4 },
  concrete: { roughness: 0.62, metalness: 0.08, envMapIntensity: 0.65, repeat: 2.2 },
};

function InteriorScene({ def, cinematic }: { def: SceneDef; cinematic: boolean }) {
  const { bounds } = def;
  const width = bounds.maxX - bounds.minX;
  const depth = bounds.maxZ - bounds.minZ;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cz = (bounds.minZ + bounds.maxZ) / 2;
  const walls = useMemo(() => def.colliders.filter((c: ColliderDef) => c.kind === "wall"), [def]);
  const texQuality = useGame((s) => s.settings.textureQuality);
  const ambientEffects = useGame((s) => s.settings.ambientEffects);
  const style = useMemo(() => floorStyleForScene(def.id), [def.id]);
  const pbr = FLOOR_PBR[style] ?? FLOOR_PBR.tile;

  const floorTex = useMemo(() => {
    const tex = makeInteriorFloorTexture(style, def.floorColor, def.accentColor);
    if (tex) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(Math.max(1.5, width / pbr.repeat), Math.max(1.5, depth / pbr.repeat));
      tex.anisotropy = texQuality === "high" ? 8 : texQuality === "medium" ? 4 : 1;
    }
    return tex;
  }, [style, def.floorColor, def.accentColor, width, depth, pbr.repeat, texQuality]);

  const wallTex = useMemo(() => {
    const tex = makeWallTexture(def.wallColor, def.accentColor);
    if (tex) tex.anisotropy = texQuality === "high" ? 8 : 2;
    return tex;
  }, [def.wallColor, def.accentColor, texQuality]);

  // soft accent bounce light + warm key mix per venue
  const accentIntensity = style === "carpet" ? 9 : style === "wood" ? 7 : 11;

  // ceiling light grid
  const ceilingLights = useMemo(() => {
    const pts: [number, number][] = [];
    if (style === "carpet") return pts; // recessed downlights instead of panels
    const cols = Math.max(2, Math.min(6, Math.round(width / 8)));
    const rows = Math.max(2, Math.min(6, Math.round(depth / 8)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pts.push([bounds.minX + ((c + 0.5) / cols) * width, bounds.minZ + ((r + 0.5) / rows) * depth]);
      }
    }
    return pts;
  }, [bounds, width, depth, style]);

  const downlights = useMemo(() => {
    if (style !== "carpet") return [] as [number, number][];
    const pts: [number, number][] = [];
    const cols = Math.max(3, Math.min(7, Math.round(width / 5)));
    const rows = Math.max(3, Math.min(7, Math.round(depth / 5)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        pts.push([bounds.minX + ((c + 0.5) / cols) * width, bounds.minZ + ((r + 0.5) / rows) * depth]);
      }
    }
    return pts;
  }, [bounds, width, depth, style]);

  const lights = def.lights && def.lights.length ? def.lights : [];

  return (
    <group>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0, cz]} receiveShadow>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial
          color={def.floorColor}
          map={floorTex ?? undefined}
          roughness={pbr.roughness}
          metalness={pbr.metalness}
          envMapIntensity={pbr.envMapIntensity}
        />
      </mesh>
      {/* subtle floor reflection sheen at room centre for polished venues */}
      {(style === "marble" || style === "tile") && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.004, cz]}>
          <planeGeometry args={[width * 0.86, depth * 0.86]} />
          <meshStandardMaterial
            color={def.accentColor}
            transparent
            opacity={0.045}
            roughness={0.08}
            metalness={0.85}
            envMapIntensity={1.6}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* walls */}
      {walls.map((w, i) => (
        <mesh key={w.id ?? i} position={w.position} castShadow receiveShadow>
          <boxGeometry args={w.size} />
          <meshStandardMaterial color={def.wallColor} map={wallTex ?? undefined} roughness={0.86} metalness={0.02} envMapIntensity={0.4} />
        </mesh>
      ))}

      {/* base accent trim + picture rail around room */}
      {[
        { pos: [cx, 0.12, bounds.minZ + 0.2] as [number, number, number], size: [width - 0.3, 0.24, 0.06] as [number, number, number] },
        { pos: [cx, 0.12, bounds.maxZ - 0.2] as [number, number, number], size: [width - 0.3, 0.24, 0.06] as [number, number, number] },
        { pos: [bounds.minX + 0.2, 0.12, cz] as [number, number, number], size: [0.06, 0.24, depth - 0.3] as [number, number, number] },
        { pos: [bounds.maxX - 0.2, 0.12, cz] as [number, number, number], size: [0.06, 0.24, depth - 0.3] as [number, number, number] },
      ].map((t, i) => (
        <mesh key={`trim${i}`} position={t.pos}>
          <boxGeometry args={t.size} />
          <meshStandardMaterial color={def.accentColor} emissive={def.accentColor} emissiveIntensity={0.3} roughness={0.4} metalness={0.45} />
        </mesh>
      ))}
      {[
        { pos: [cx, 1.06, bounds.minZ + 0.215] as [number, number, number], size: [width - 0.3, 0.045, 0.05] as [number, number, number] },
        { pos: [cx, 1.06, bounds.maxZ - 0.215] as [number, number, number], size: [width - 0.3, 0.045, 0.05] as [number, number, number] },
        { pos: [bounds.minX + 0.215, 1.06, cz] as [number, number, number], size: [0.05, 0.045, depth - 0.3] as [number, number, number] },
        { pos: [bounds.maxX - 0.215, 1.06, cz] as [number, number, number], size: [0.05, 0.045, depth - 0.3] as [number, number, number] },
      ].map((t, i) => (
        <mesh key={`rail${i}`} position={t.pos}>
          <boxGeometry args={t.size} />
          <meshStandardMaterial color={shadeHexColor(def.accentColor, 0.12)} roughness={0.35} metalness={0.55} />
        </mesh>
      ))}

      {/* ceiling */}
      {def.ceiling && (
        <>
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[cx, WALL_H, cz]} receiveShadow>
            <planeGeometry args={[width, depth]} />
            <meshStandardMaterial color="#141922" roughness={0.94} />
          </mesh>
          {/* cove strip around ceiling perimeter */}
          {[
            { pos: [cx, WALL_H - 0.06, bounds.minZ + 0.35] as [number, number, number], size: [width - 0.9, 0.05, 0.08] as [number, number, number] },
            { pos: [cx, WALL_H - 0.06, bounds.maxZ - 0.35] as [number, number, number], size: [width - 0.9, 0.05, 0.08] as [number, number, number] },
            { pos: [bounds.minX + 0.35, WALL_H - 0.06, cz] as [number, number, number], size: [0.08, 0.05, depth - 0.9] as [number, number, number] },
            { pos: [bounds.maxX - 0.35, WALL_H - 0.06, cz] as [number, number, number], size: [0.08, 0.05, depth - 0.9] as [number, number, number] },
          ].map((t, i) => (
            <mesh key={`cove${i}`} position={t.pos}>
              <boxGeometry args={t.size} />
              <meshStandardMaterial color="#ffe6c0" emissive="#ffdfa8" emissiveIntensity={1.1} toneMapped={false} />
            </mesh>
          ))}
          {ceilingLights.map(([x, z], i) => (
            <group key={`panel${i}`} position={[x, WALL_H - 0.06, z]}>
              <mesh>
                <boxGeometry args={[2.6, 0.06, 0.9]} />
                <meshStandardMaterial color="#222a36" roughness={0.5} metalness={0.4} />
              </mesh>
              <mesh position={[0, -0.035, 0]}>
                <boxGeometry args={[2.4, 0.03, 0.72]} />
                <meshStandardMaterial color="#fff3dc" emissive="#ffe9c4" emissiveIntensity={1.75} toneMapped={false} />
              </mesh>
            </group>
          ))}
          {downlights.map(([x, z], i) => (
            <group key={`down${i}`} position={[x, WALL_H - 0.02, z]}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.22, 0.26, 0.05, 12]} />
                <meshStandardMaterial color="#2a303c" roughness={0.5} metalness={0.5} />
              </mesh>
              <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.16, 0.16, 0.02, 12]} />
                <meshStandardMaterial color="#fff1d6" emissive="#ffe2b0" emissiveIntensity={2.0} toneMapped={false} />
              </mesh>
            </group>
          ))}
        </>
      )}

      {/* props */}
      {def.props.map((p) => (
        <PropMesh key={p.id} prop={p} />
      ))}

      {/* dynamic apartment furniture */}
      {def.id === "apartment" && <ApartmentFurniture />}

      {/* scene-authored lights (authored in soft legacy units; scaled for physically-correct falloff) */}
      {lights.map((l, i) => (
        <pointLight
          key={i}
          position={l.position}
          intensity={l.intensity * 26}
          color={l.color ?? "#ffd9a0"}
          distance={l.distance ?? 14}
          decay={1.35}
        />
      ))}
      {/* accent bounce light */}
      <pointLight position={[cx, 2.9, cz]} intensity={accentIntensity} color={def.accentColor} distance={Math.max(width, depth) * 1.1} decay={1.7} />

      {/* floating dust motes catching the light */}
      {ambientEffects && <DustMotes def={def} />}

      {!cinematic && <InteractMarkers sceneId={def.id} />}
    </group>
  );
}

function shadeHexColor(hex: string, amt: number): string {
  try {
    const c = new THREE.Color(hex);
    c.lerp(new THREE.Color(amt > 0 ? "#ffffff" : "#000000"), Math.abs(amt));
    return `#${c.getHexString()}`;
  } catch {
    return hex;
  }
}

function ApartmentFurniture() {
  const furniture = useGame((s) => s.inventory.furniture);
  const props = useMemo(() => {
    const out: ScenePropDef[] = [];
    for (const id of furniture) {
      const item = ITEM_MAP[id];
      const f = item?.furniture;
      if (!f?.prop) continue;
      out.push({
        id: `dyn_${id}`,
        type: f.prop as ScenePropDef["type"],
        position: f.position ?? [0, 0, 0],
        color: id === "furn_sofa" ? "#3a4356" : id === "furn_art" ? "#2c3446" : id === "furn_shelf" ? "#4a3628" : "#3a4150",
        accent: id === "furn_lamp" ? "#e0b06a" : "#d4af5a",
        label: f.label,
      });
    }
    return out;
  }, [furniture]);
  return (
    <>
      {props.map((p) => (
        <PropMesh key={p.id} prop={p} />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Interaction beacons
// ---------------------------------------------------------------------------

const BEACON_ACCENT: Partial<Record<string, string>> = {
  finance: "#d4af5a",
  presentation: "#e8c46a",
  computer: "#6fb4d4",
  door: "#7fd4ff",
  elevator: "#7fd4ff",
  collectible: "#f0a6c8",
  shop: "#8be0a4",
  wardrobe: "#c9a0e8",
  bed: "#9ab4ff",
  coffee: "#e0a06a",
  food: "#e0a06a",
  bank: "#e0b06a",
};

function InteractMarkers({ sceneId }: { sceneId: SceneId }) {
  const flags = useGame((s) => s.flags);
  const cinematic = useUI((s) => s.cinematic);
  const panel = useUI((s) => s.panel);
  const def = getScene(sceneId);
  const items = useMemo(
    () =>
      def.interactables.filter((it) => {
        if (it.hidden) return false;
        if (it.requiresFlag && !flags[it.requiresFlag]) return false;
        if (it.oneShot && flags[`used_${it.id}`]) return false;
        if (it.kind === "collectible" && flags[`collected_${it.id}`]) return false;
        return true;
      }),
    [def, flags]
  );
  if (cinematic || panel === "ending") return null;
  return (
    <>
      {items.map((it) => (
        <InteractBeacon
          key={it.id}
          position={[it.position[0], it.position[1], it.position[2]]}
          accent={BEACON_ACCENT[it.kind] ?? def.accentColor ?? "#d4af5a"}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// World root
// ---------------------------------------------------------------------------

const CitySceneMemo = memo(CityScene);
const InteriorSceneMemo = memo(InteriorScene);

export function World() {
  const sceneId = useGame((s) => s.scene);
  const cinematic = useUI((s) => s.cinematic);
  const cineDef = cinematic ? CINEMATICS[cinematic] : null;
  const renderScene: SceneId = cineDef?.scene ?? sceneId;
  const def = getScene(renderScene);
  const isCity = def.kind === "city";

  return (
    <>
      <Atmosphere sceneId={renderScene} cinematic={Boolean(cineDef)} />
      {isCity ? <CitySceneMemo cinematic={Boolean(cineDef)} /> : <InteriorSceneMemo def={def} cinematic={Boolean(cineDef)} />}
    </>
  );
}
