"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ActivityId, Appearance, OutfitStyle } from "@/game/types";

export type CharacterActivity =
  | ActivityId
  | "idle"
  | "walk"
  | "run"
  | "sit"
  | "talk"
  | "typing"
  | "phone"
  | "read"
  | "handshake"
  | "celebrate"
  | "think"
  | "arms";

export interface CharacterMotion {
  speed: number;
  activity: CharacterActivity;
  talking: boolean;
  presenting: boolean;
  /** Raised-hand greeting wave when the player walks up. */
  acknowledge: boolean;
  /** Optional explicit pose cues (derived from activity when omitted). */
  phone?: boolean;
  typing?: boolean;
  celebrate?: boolean;
  handshake?: boolean;
  think?: boolean;
  armsCrossed?: boolean;
  /** Blend weight 0..1 toward looking at the camera/player. */
  eyeContact?: number;
}

export function makeMotion(activity: CharacterActivity = "idle"): CharacterMotion {
  return { speed: 0, activity, talking: false, presenting: false, acknowledge: false };
}

interface Props {
  appearance: Appearance;
  outfitMode?: "formal" | "casual";
  motion: CharacterMotion;
  seed?: number;
  mood?: string;
  castShadow?: boolean;
}

const SKIN_SHADOW = 0.82;

function shade(hex: string, amount: number): string {
  try {
    const c = new THREE.Color(hex);
    if (amount >= 0) c.lerp(new THREE.Color("#ffffff"), amount);
    else c.lerp(new THREE.Color("#000000"), -amount);
    return `#${c.getHexString()}`;
  } catch {
    return hex;
  }
}

/** Frame-rate independent exponential smoothing. */
function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

interface BlendState {
  phase: number;
  walk: number;
  run: number;
  sit: number;
  type: number;
  phone: number;
  present: number;
  wave: number;
  talk: number;
  celebrate: number;
  handshake: number;
  think: number;
  crossed: number;
  hipsY: number;
  bodyX: number;
  bodyZ: number;
  bodyTwist: number;
  legLX: number;
  legRX: number;
  legLZ: number;
  legRZ: number;
  kneeL: number;
  kneeR: number;
  armLX: number;
  armRX: number;
  armLZ: number;
  armRZ: number;
  elbowL: number;
  elbowR: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  breathe: number;
  tapL: number;
  tapR: number;
  blinkT: number;
  nextBlink: number;
  blink: number;
  mouthOpen: number;
  smile: number;
  brow: number;
  browY: number;
  eyeOpen: number;
  lookX: number;
  lookY: number;
}

const FINGER_OFFSETS: [number, number][] = [
  [-0.026, 0.012],
  [-0.009, 0.004],
  [0.009, 0.004],
  [0.026, 0.012],
];

export function CharacterModel({ appearance, outfitMode, motion, seed = 0, mood = "neutral", castShadow = true }: Props) {
  const outfit: OutfitStyle = appearance[outfitMode ?? appearance.outfitMode] ?? appearance.formal;
  const skin = appearance.skin;
  const hair = appearance.hairColor;
  const h = appearance.height;
  const build = appearance.build;
  const shoulder = appearance.shoulders * (appearance.gender === "female" ? 0.92 : 1);
  const female = appearance.gender === "female";

  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const pelvis = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const hipL = useRef<THREE.Group>(null);
  const hipR = useRef<THREE.Group>(null);
  const kneeL = useRef<THREE.Group>(null);
  const kneeR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const elbowL = useRef<THREE.Group>(null);
  const elbowR = useRef<THREE.Group>(null);
  const handL = useRef<THREE.Group>(null);
  const handR = useRef<THREE.Group>(null);
  const eyeL = useRef<THREE.Group>(null);
  const eyeR = useRef<THREE.Group>(null);
  const browL = useRef<THREE.Mesh>(null);
  const browR = useRef<THREE.Mesh>(null);
  const mouthOpenMesh = useRef<THREE.Mesh>(null);
  const lipLower = useRef<THREE.Mesh>(null);
  const cornerL = useRef<THREE.Mesh>(null);
  const cornerR = useRef<THREE.Mesh>(null);
  const hairBack = useRef<THREE.Mesh>(null);

  const blend = useRef<BlendState>({
    phase: seed * 1.7,
    walk: 0,
    run: 0,
    sit: 0,
    type: 0,
    phone: 0,
    present: 0,
    wave: 0,
    talk: 0,
    celebrate: 0,
    handshake: 0,
    think: 0,
    crossed: 0,
    hipsY: 0,
    bodyX: 0,
    bodyZ: 0,
    bodyTwist: 0,
    legLX: 0,
    legRX: 0,
    legLZ: 0,
    legRZ: 0,
    kneeL: 0,
    kneeR: 0,
    armLX: 0,
    armRX: 0,
    armLZ: 0,
    armRZ: 0,
    elbowL: -0.14,
    elbowR: -0.14,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    breathe: 0,
    tapL: 0,
    tapR: 0,
    blinkT: 0,
    nextBlink: 1.5 + (seed % 5) * 0.37,
    blink: 0,
    mouthOpen: 0,
    smile: 0,
    brow: 0,
    browY: 0,
    eyeOpen: 1,
    lookX: 0,
    lookY: 0,
  });

  const faceScale = useMemo(() => {
    switch (appearance.faceShape) {
      case "square":
        return [1.05, 1.03, 0.97] as [number, number, number];
      case "round":
        return [1.08, 0.98, 1.04] as [number, number, number];
      case "angular":
        return [0.97, 1.05, 0.96] as [number, number, number];
      case "heart":
        return [1.05, 0.99, 0.97] as [number, number, number];
      default:
        return [1.0, 1.0, 1.0] as [number, number, number];
    }
  }, [appearance.faceShape]);

  const mats = useMemo(() => {
    const jacket = outfit.jacket;
    const shirt = outfit.shirt;
    const pants = outfit.pants;
    const shoes = outfit.shoes;
    const accent = outfit.accent;
    const tie = outfit.tie;
    return {
      skin: new THREE.MeshStandardMaterial({ color: skin, roughness: 0.52, metalness: 0.02 }),
      skinShade: new THREE.MeshStandardMaterial({ color: shade(skin, -0.12), roughness: 0.58 }),
      lip: new THREE.MeshStandardMaterial({ color: shade(skin, -0.32), roughness: 0.4 }),
      mouthIn: new THREE.MeshStandardMaterial({ color: "#2a1215", roughness: 0.7 }),
      eyeWhite: new THREE.MeshStandardMaterial({ color: "#f6f2ea", roughness: 0.18 }),
      iris: new THREE.MeshStandardMaterial({ color: appearance.eyeColor, roughness: 0.12, metalness: 0.05 }),
      pupil: new THREE.MeshStandardMaterial({ color: "#0c0c10", roughness: 0.1 }),
      hair: new THREE.MeshStandardMaterial({ color: hair, roughness: 0.58, metalness: 0.04 }),
      brow: new THREE.MeshStandardMaterial({ color: shade(hair, -0.08), roughness: 0.7 }),
      jacket: new THREE.MeshStandardMaterial({ color: jacket, roughness: 0.74, metalness: 0.03 }),
      jacketDark: new THREE.MeshStandardMaterial({ color: shade(jacket, -0.12), roughness: 0.7 }),
      lapel: new THREE.MeshStandardMaterial({ color: shade(jacket, 0.09), roughness: 0.62 }),
      shirt: new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.78 }),
      pants: new THREE.MeshStandardMaterial({ color: pants, roughness: 0.8 }),
      pantsDark: new THREE.MeshStandardMaterial({ color: shade(pants, -0.1), roughness: 0.82 }),
      shoes: new THREE.MeshStandardMaterial({ color: shoes, roughness: 0.32, metalness: 0.18 }),
      tie: new THREE.MeshStandardMaterial({ color: tie ?? accent, roughness: 0.42, metalness: 0.08 }),
      accent: new THREE.MeshStandardMaterial({ color: accent, roughness: 0.35, metalness: 0.35 }),
      metal: new THREE.MeshStandardMaterial({ color: outfit.watch ?? "#d8c08a", roughness: 0.22, metalness: 0.88 }),
      glass: new THREE.MeshStandardMaterial({
        color: outfit.glasses ?? "#1a1d24",
        roughness: 0.12,
        metalness: 0.55,
        transparent: true,
        opacity: 0.72,
      }),
      button: new THREE.MeshStandardMaterial({ color: shade(jacket, -0.25), roughness: 0.3, metalness: 0.5 }),
    };
  }, [appearance.eyeColor, outfit, skin, hair]);

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const t = state.clock.elapsedTime + seed * 3.1;
    const m = motion;
    const b = blend.current;

    const act = m.activity;
    const walking = m.speed > 0.12;
    const running = m.speed > 4.2;
    const seated = act === "sit" || act === "relax" || act === "lunch" || act === "meeting" || act === "coffee" || act === "read" || act === "phone";
    const typing = !!m.typing || act === "typing" || (act === "work" && !walking);
    const phoning = !!m.phone || act === "phone";
    const reading = act === "read";
    const celebrating = !!m.celebrate || act === "celebrate";
    const handshake = !!m.handshake || act === "handshake";
    const thinking = !!m.think || act === "think";
    const crossed = !!m.armsCrossed || act === "arms";
    const presenting = m.presenting && !walking;
    const waving = m.acknowledge && !walking && !typing && !phoning;
    const talking = m.talking && !walking;
    const eyeContact = m.eyeContact ?? (talking ? 0.85 : 0);

    // ---- blend weights
    b.walk = damp(b.walk, walking && !seated ? 1 : 0, 8, dt);
    b.run = damp(b.run, running ? 1 : 0, 6, dt);
    b.sit = damp(b.sit, seated ? 1 : 0, 7, dt);
    b.type = damp(b.type, typing ? 1 : 0, 7, dt);
    b.phone = damp(b.phone, phoning && !walking ? 1 : 0, 8, dt);
    b.present = damp(b.present, presenting ? 1 : 0, 7, dt);
    b.wave = damp(b.wave, waving ? 1 : 0, 9, dt);
    b.talk = damp(b.talk, talking ? 1 : 0, 6, dt);
    b.celebrate = damp(b.celebrate, celebrating ? 1 : 0, 6, dt);
    b.handshake = damp(b.handshake, handshake ? 1 : 0, 9, dt);
    b.think = damp(b.think, thinking && !walking ? 1 : 0, 6, dt);
    b.crossed = damp(b.crossed, crossed && !typing && !phoning ? 1 : 0, 6, dt);

    // stride phase advances with actual speed so feet don't skate
    const strideSpeed = Math.max(0, m.speed);
    b.phase += dt * (b.sit > 0.5 ? 0 : Math.max(3.4, strideSpeed * 1.9 + (running ? 2.2 : 0)));
    const step = b.phase;
    const strideAmp = Math.min(0.82, 0.3 + strideSpeed * 0.11) * (1 - b.sit) * b.walk;
    const idle = 1 - b.walk;

    // ---- mood / expression targets
    let smileT = 0.05;
    let browT = 0;
    let browYT = 0;
    let eyeOpenT = 1;
    switch (mood) {
      case "happy":
      case "confident":
        smileT = mood === "happy" ? 0.95 : 0.45;
        browYT = 0.004;
        break;
      case "sad":
        smileT = -0.7;
        browT = -0.2;
        eyeOpenT = 0.82;
        break;
      case "angry":
        smileT = -0.45;
        browT = 0.3;
        eyeOpenT = 0.9;
        break;
      case "nervous":
        smileT = -0.2;
        browT = -0.12;
        eyeOpenT = 1.04;
        break;
      case "surprised":
        smileT = 0.1;
        browYT = 0.02;
        eyeOpenT = 1.26;
        break;
      case "thinking":
      case "skeptical":
        smileT = -0.1;
        browT = 0.12;
        eyeOpenT = 0.92;
        break;
      default:
        break;
    }
    if (talking) {
      browYT += 0.006 + Math.sin(t * 3.3) * 0.005;
      smileT += Math.sin(t * 1.1) * 0.12;
    }
    if (waving) smileT = Math.max(smileT, 0.7);
    if (celebrating) smileT = Math.max(smileT, 0.9);
    b.smile = damp(b.smile, smileT, 5, dt);
    b.brow = damp(b.brow, browT, 6, dt);
    b.browY = damp(b.browY, browYT, 7, dt);

    // ---- blinking
    b.nextBlink -= dt;
    if (b.nextBlink <= 0) {
      b.nextBlink = 2.2 + ((Math.sin(t * 12.9898 + seed) + 1) * 0.5) * 3.4;
      b.blinkT = 0.14;
    }
    if (b.blinkT > 0) {
      b.blinkT = Math.max(0, b.blinkT - dt);
      b.blink = b.blinkT > 0.07 ? 1 - (b.blinkT - 0.07) / 0.07 : b.blinkT / 0.07;
    } else {
      b.blink = 0;
    }
    b.eyeOpen = damp(b.eyeOpen, eyeOpenT, 6, dt);
    const eyeScaleY = Math.max(0.08, b.eyeOpen * (1 - b.blink * 0.92));
    // tiny saccades + gaze lock while conversing
    b.lookX = damp(b.lookX, eyeContact * Math.sin(t * 0.9) * 0.06 + Math.sin(t * 0.43 + seed) * 0.035, 4, dt);
    b.lookY = damp(b.lookY, eyeContact * Math.sin(t * 1.3) * 0.025 + (thinking ? 0.12 : 0), 4, dt);

    // ---- talking mouth
    let mouthTarget = 0;
    if (talking) {
      // pseudo-viseme envelope
      const env = 0.5 + 0.5 * Math.sin(t * 11.5 + Math.sin(t * 3.1) * 1.7);
      const word = Math.sin(t * 2.2 + seed) > -0.55 ? 1 : 0.15;
      mouthTarget = Math.max(0, env * word) * 0.9;
    } else if (celebrating) {
      mouthTarget = 0.55;
    } else if (mood === "surprised") {
      mouthTarget = 0.45;
    }
    b.mouthOpen = damp(b.mouthOpen, mouthTarget, 16, dt);

    // ---- root / body
    const bob = walking ? Math.abs(Math.sin(step)) * (running ? 0.055 : 0.028) : Math.sin(t * 1.35) * 0.006;
    const sitDrop = -0.44 * b.sit;
    b.hipsY = damp(b.hipsY, sitDrop + bob, 12, dt);
    const breathe = Math.sin(t * 1.45) * 0.012;
    b.breathe = breathe;

    // dynamic pose targets (world-relative angles for joints)
    let bodyX = -0.03 * b.sit + (running ? 0.16 : walking ? 0.05 : 0);
    let bodyZ = walking ? Math.sin(step) * 0.022 : Math.sin(t * 0.7 + seed) * 0.018 * idle;
    let bodyTwist = walking ? Math.sin(step) * 0.09 : 0;
    if (b.present > 0.05) bodyX -= 0.03 * b.present;
    if (b.type > 0.05) bodyX += 0.08 * b.type;
    if (b.think > 0.05) bodyZ += 0.03 * b.think;

    // legs
    let legLX = walking && !seated ? Math.sin(step) * strideAmp : 0;
    let legRX = walking && !seated ? -Math.sin(step) * strideAmp : 0;
    let legLZ = 0;
    let legRZ = 0;
    let kneeLT = Math.max(0, -Math.sin(step + 0.5)) * strideAmp * 1.15;
    let kneeRT = Math.max(0, Math.sin(step + 0.5)) * strideAmp * 1.15;
    if (b.sit > 0.01) {
      legLX = legLX * (1 - b.sit) + -1.48 * b.sit;
      legRX = legRX * (1 - b.sit) + -1.48 * b.sit;
      legLZ += 0.05 * b.sit;
      legRZ += -0.05 * b.sit;
      kneeLT = kneeLT * (1 - b.sit) + 1.42 * b.sit;
      kneeRT = kneeRT * (1 - b.sit) + 1.42 * b.sit;
      if (phoning || reading) {
        // cross one leg over the other
        legRX += -0.22 * b.phone;
        legRZ += 0.16 * b.phone;
        legLX += -0.18 * b.phone * 0.6;
      }
    }
    b.legLX = damp(b.legLX, legLX, 14, dt);
    b.legRX = damp(b.legRX, legRX, 14, dt);
    b.legLZ = damp(b.legLZ, legLZ, 10, dt);
    b.legRZ = damp(b.legRZ, legRZ, 10, dt);
    b.kneeL = damp(b.kneeL, kneeLT, 14, dt);
    b.kneeR = damp(b.kneeR, kneeRT, 14, dt);

    // arms — start from relaxed / walk swing
    const swing = Math.sin(step) * strideAmp * 0.72 * (1 - b.sit * 0.4);
    const baseElbow = -0.16 - (running ? 0.75 * b.run : 0) - (seated ? 0.35 * b.sit : 0);
    let armLX = walking ? swing : Math.sin(t * 1.2 + seed) * 0.025;
    let armRX = walking ? -swing : -Math.sin(t * 1.15 + seed) * 0.025;
    let armLZ = 0.08 + (running ? 0.1 * b.run : 0);
    let armRZ = -0.08 - (running ? 0.1 * b.run : 0);
    let elbowLX = baseElbow;
    let elbowRX = baseElbow;

    // typing pose overrides both arms
    if (b.type > 0.01) {
      const tapSpeed = 15;
      const tapL = Math.sin(t * tapSpeed) * 0.05 + Math.sin(t * 9.3) * 0.03;
      const tapR = Math.sin(t * tapSpeed + 1.9) * 0.05 + Math.sin(t * 8.1 + 1) * 0.03;
      b.tapL = tapL;
      b.tapR = tapR;
      const targetArmX = -0.72;
      const targetElbow = -1.12;
      armLX = armLX * (1 - b.type) + targetArmX * b.type;
      armRX = armRX * (1 - b.type) + targetArmX * b.type;
      armLZ = armLZ * (1 - b.type) + -0.16 * b.type;
      armRZ = armRZ * (1 - b.type) + 0.16 * b.type;
      elbowLX = elbowLX * (1 - b.type) + (targetElbow + tapL) * b.type;
      elbowRX = elbowRX * (1 - b.type) + (targetElbow + tapR) * b.type;
    }
    // phone call: right hand to ear
    if (b.phone > 0.01) {
      armRX = armRX * (1 - b.phone) + (-0.42 + Math.sin(t * 0.9) * 0.04) * b.phone;
      armRZ = armRZ * (1 - b.phone) + -1.15 * b.phone;
      elbowRX = elbowRX * (1 - b.phone) + -2.25 * b.phone;
      // head tilts into the phone
      bodyZ += 0.05 * b.phone;
    }
    // reading: both hands raised holding paper/tablet
    if (reading && !walking) {
      armLX = armLX * 0.2 + -0.9 * 0.8;
      armRX = armRX * 0.2 + -0.9 * 0.8;
      armLZ += -0.22;
      armRZ += 0.22;
      elbowLX = -1.25;
      elbowRX = -1.25;
    }
    // presenting / pointing
    if (b.present > 0.01) {
      const gesture = Math.sin(t * 1.25) * 0.12;
      armRX = armRX * (1 - b.present) + (-1.28 + gesture) * b.present;
      armRZ = armRZ * (1 - b.present) + 0.18 * b.present;
      elbowRX = elbowRX * (1 - b.present) + (-0.28 + Math.sin(t * 1.25 + 0.7) * 0.14) * b.present;
    }
    // greeting wave
    if (b.wave > 0.01) {
      armRX = armRX * (1 - b.wave) + (-2.42 + Math.sin(t * 8.4) * 0.1) * b.wave;
      armRZ = armRZ * (1 - b.wave) + (-0.32 + Math.sin(t * 8.4) * 0.26) * b.wave;
      elbowRX = elbowRX * (1 - b.wave) + (-0.55 + Math.sin(t * 8.4 + 0.9) * 0.32) * b.wave;
    }
    // talking gestures (only when hands are free)
    if (b.talk > 0.01 && b.type < 0.5 && b.phone < 0.5 && !reading) {
      const g1 = Math.sin(t * 2.7 + seed) * 0.22;
      const g2 = Math.sin(t * 1.9 + 0.8) * 0.14;
      const free = b.talk * (1 - b.present) * (1 - b.wave);
      armRX = armRX * (1 - free) + (-0.34 + g1) * free;
      armRZ = armRZ * (1 - free) + (0.2 + g2) * free;
      elbowRX = elbowRX * (1 - free) + (-0.95 + Math.sin(t * 2.7 + 0.6) * 0.34) * free;
      armLX = armLX * (1 - free * 0.45) + (-0.18 + g2 * 0.6) * free * 0.45;
      elbowLX = elbowLX * (1 - free * 0.45) + (-0.62 + Math.sin(t * 2.1) * 0.18) * free * 0.45;
    }
    // celebrate: both arms up, bouncing
    if (b.celebrate > 0.01) {
      armLX = armLX * (1 - b.celebrate) + (-2.42 + Math.sin(t * 6) * 0.12) * b.celebrate;
      armRX = armRX * (1 - b.celebrate) + (-2.42 - Math.sin(t * 6) * 0.12) * b.celebrate;
      armLZ += 0.28 * b.celebrate;
      armRZ -= 0.28 * b.celebrate;
      elbowLX = elbowLX * (1 - b.celebrate) + -0.25 * b.celebrate;
      elbowRX = elbowRX * (1 - b.celebrate) + -0.25 * b.celebrate;
    }
    // handshake: right arm extended forward, pumping
    if (b.handshake > 0.01) {
      const pump = Math.sin(t * 9) * 0.09;
      armRX = armRX * (1 - b.handshake) + (-1.18 + pump) * b.handshake;
      armRZ = armRZ * (1 - b.handshake) + 0.06 * b.handshake;
      elbowRX = elbowRX * (1 - b.handshake) + (-0.32 - pump * 0.6) * b.handshake;
    }
    // thinking: hand to chin
    if (b.think > 0.01) {
      const fidget = Math.sin(t * 1.6) * 0.05;
      armRX = armRX * (1 - b.think) + (-0.75 + fidget) * b.think;
      armRZ = armRZ * (1 - b.think) + -0.52 * b.think;
      elbowRX = elbowRX * (1 - b.think) + -2.25 * b.think;
    }
    // arms crossed
    if (b.crossed > 0.01) {
      armLX = armLX * (1 - b.crossed) + -0.58 * b.crossed;
      armRX = armRX * (1 - b.crossed) + -0.5 * b.crossed;
      armLZ = armLZ * (1 - b.crossed) + -0.72 * b.crossed;
      armRZ = armRZ * (1 - b.crossed) + 0.72 * b.crossed;
      elbowLX = elbowLX * (1 - b.crossed) + -1.62 * b.crossed;
      elbowRX = elbowRX * (1 - b.crossed) + -1.52 * b.crossed;
    }

    b.bodyX = damp(b.bodyX, bodyX, 8, dt);
    b.bodyZ = damp(b.bodyZ, bodyZ, 8, dt);
    b.bodyTwist = damp(b.bodyTwist, bodyTwist, 10, dt);
    b.armLX = damp(b.armLX, armLX, 13, dt);
    b.armRX = damp(b.armRX, armRX, 13, dt);
    b.armLZ = damp(b.armLZ, armLZ, 11, dt);
    b.armRZ = damp(b.armRZ, armRZ, 11, dt);
    b.elbowL = damp(b.elbowL, elbowLX, 13, dt);
    b.elbowR = damp(b.elbowR, elbowRX, 13, dt);

    // head: subtle life, glance around, look at player in conversation
    const lookYaw = Math.sin(t * 0.42 + seed * 0.7) * 0.13 * (1 - eyeContact) + eyeContact * Math.sin(t * 0.8) * 0.05;
    const lookPitch = (thinking ? -0.12 : 0) + eyeContact * -0.03 + Math.sin(t * 0.9 + seed) * 0.03;
    const headYawT = talking ? lookYaw + Math.sin(t * 1.4) * 0.06 : lookYaw - b.bodyTwist * 0.6;
    const headPitchT = lookPitch + (talking ? Math.sin(t * 2.3) * 0.045 : 0) + b.sit * 0.04;
    const headRollT = (talking ? Math.sin(t * 1.1 + 0.5) * 0.045 : Math.sin(t * 0.6 + seed) * 0.02) + b.phone * -0.1;
    b.headYaw = damp(b.headYaw, headYawT, 6, dt);
    b.headPitch = damp(b.headPitch, headPitchT, 6, dt);
    b.headRoll = damp(b.headRoll, headRollT, 5, dt);

    // ---- apply transforms
    if (root.current) {
      root.current.position.y = b.hipsY;
      root.current.position.x = Math.sin(t * 0.55 + seed) * 0.012 * idle * (1 - b.sit);
    }
    if (body.current) {
      body.current.rotation.x = b.bodyX;
      body.current.rotation.z = b.bodyZ;
      body.current.rotation.y = b.bodyTwist;
    }
    if (pelvis.current) pelvis.current.rotation.y = -b.bodyTwist * 0.5;
    if (torso.current) {
      torso.current.scale.y = 1 + breathe;
      torso.current.scale.x = 1 + breathe * 0.35;
      torso.current.rotation.x = -b.bodyX * 0.35;
    }
    if (hipL.current && hipR.current) {
      hipL.current.rotation.x = b.legLX;
      hipR.current.rotation.x = b.legRX;
      hipL.current.rotation.z = b.legLZ;
      hipR.current.rotation.z = b.legRZ;
    }
    if (kneeL.current && kneeR.current) {
      kneeL.current.rotation.x = b.kneeL;
      kneeR.current.rotation.x = b.kneeR;
    }
    if (armL.current && armR.current) {
      armL.current.rotation.x = b.armLX;
      armR.current.rotation.x = b.armRX;
      armL.current.rotation.z = b.armLZ;
      armR.current.rotation.z = b.armRZ;
    }
    if (elbowL.current && elbowR.current) {
      elbowL.current.rotation.x = b.elbowL;
      elbowR.current.rotation.x = b.elbowR;
    }
    if (handL.current && handR.current) {
      handL.current.rotation.x = -0.1 + Math.sin(t * 2 + seed) * 0.04;
      handR.current.rotation.x = -0.1 + Math.sin(t * 2.2 + 1 + seed) * 0.04 - b.type * (0.2 + Math.sin(t * 15) * 0.08);
    }
    if (head.current) {
      head.current.rotation.y = b.headYaw;
      head.current.rotation.x = b.headPitch;
      head.current.rotation.z = b.headRoll;
    }
    // eyes
    const eyeY = eyeScaleY;
    for (const eye of [eyeL.current, eyeR.current]) {
      if (!eye) continue;
      eye.scale.y = eyeY;
      eye.position.x = (eye === eyeL.current ? -0.052 : 0.052) + b.lookX * 0.045;
      eye.position.y = 0.018 + b.lookY * 0.03;
    }
    if (browL.current && browR.current) {
      const by = 0.062 + b.browY + (talking ? Math.sin(t * 3.3) * 0.003 : 0);
      browL.current.position.y = by;
      browR.current.position.y = by;
      browL.current.rotation.z = b.brow;
      browR.current.rotation.z = -b.brow;
    }
    if (mouthOpenMesh.current) {
      const open = b.mouthOpen;
      mouthOpenMesh.current.scale.set(0.06 * appearance.mouthSize, 0.006 + open * 0.032, 0.012);
      mouthOpenMesh.current.position.y = -0.082 - open * 0.011;
      mouthOpenMesh.current.visible = open > 0.03;
    }
    if (lipLower.current) {
      const open = b.mouthOpen;
      lipLower.current.position.y = -0.092 - open * 0.03 + b.smile * 0.004;
      lipLower.current.scale.x = appearance.mouthSize * (1 - open * 0.12);
    }
    if (cornerL.current && cornerR.current) {
      const lift = b.smile * 0.016;
      cornerL.current.position.y = -0.088 + lift;
      cornerR.current.position.y = -0.088 + lift;
      cornerL.current.rotation.z = -b.smile * 0.55;
      cornerR.current.rotation.z = b.smile * 0.55;
    }
    // hair follow-through
    if (hairBack.current) {
      hairBack.current.rotation.x = Math.sin(t * 1.6 + seed) * 0.03 + (walking ? Math.abs(Math.sin(step)) * 0.04 : 0);
    }
  });

  const jacket = outfit.jacket;
  const tie = outfit.tie;
  const legY = 0.86;
  const hipX = 0.098 * shoulder;
  const shoulderX = 0.21 * shoulder * build + 0.035;
  const armY = 1.385;
  const headScale = appearance.gender === "female" ? 0.96 : 1;

  return (
    <group ref={root} scale={[1, h, 1]}>
      <group ref={body}>
        {/* ---------------- legs ---------------- */}
        <group ref={hipL} position={[-hipX, legY, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow={castShadow} material={mats.pants}>
            <capsuleGeometry args={[0.072 * build, 0.26, 4, 10]} />
            
          </mesh>
          <group ref={kneeL} position={[0, -0.4, 0]}>
            <mesh position={[0, -0.18, 0]} castShadow={castShadow} material={mats.pants}>
              <capsuleGeometry args={[0.06 * build, 0.25, 4, 10]} />
              
            </mesh>
            {/* shoe */}
            <group position={[0, -0.4, 0.045]}>
              <mesh castShadow={castShadow} scale={[1, 0.62, 1]} material={mats.shoes}>
                <capsuleGeometry args={[0.062 * build, 0.16, 4, 10]} />
                
              </mesh>
              <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.jacketDark}>
                <boxGeometry args={[0.115 * build, 0.25, 0.022]} />
                
              </mesh>
            </group>
          </group>
        </group>
        <group ref={hipR} position={[hipX, legY, 0]}>
          <mesh position={[0, -0.19, 0]} castShadow={castShadow} material={mats.pants}>
            <capsuleGeometry args={[0.072 * build, 0.26, 4, 10]} />
            
          </mesh>
          <group ref={kneeR} position={[0, -0.4, 0]}>
            <mesh position={[0, -0.18, 0]} castShadow={castShadow} material={mats.pants}>
              <capsuleGeometry args={[0.06 * build, 0.25, 4, 10]} />
              
            </mesh>
            <group position={[0, -0.4, 0.045]}>
              <mesh castShadow={castShadow} scale={[1, 0.62, 1]} material={mats.shoes}>
                <capsuleGeometry args={[0.062 * build, 0.16, 4, 10]} />
                
              </mesh>
              <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.jacketDark}>
                <boxGeometry args={[0.115 * build, 0.25, 0.022]} />
                
              </mesh>
            </group>
          </group>
        </group>

        {/* ---------------- pelvis ---------------- */}
        <group ref={pelvis} position={[0, 0.9, 0]}>
          <mesh castShadow={castShadow} scale={[shoulder * 0.86, 1, 0.72 * build]} material={mats.pants}>
            <cylinderGeometry args={[0.185 * build, 0.165 * build, 0.24, 14]} />
            
          </mesh>
          {/* belt */}
          <mesh position={[0, 0.075, 0]} scale={[shoulder * 0.9, 1, 0.76 * build]} material={mats.jacketDark}>
            <cylinderGeometry args={[0.187 * build, 0.19 * build, 0.045, 14]} />
            
          </mesh>
          <mesh position={[0, 0.075, 0.142 * build]} material={mats.metal}>
            <boxGeometry args={[0.055, 0.05, 0.02]} />
            
          </mesh>
        </group>

        {/* ---------------- torso ---------------- */}
        <group ref={torso} position={[0, 1.16, 0]}>
          {/* chest / jacket */}
          <mesh castShadow={castShadow} position={[0, 0.12, 0]} scale={[shoulder * 1.0, 1, 0.68 * build]} material={mats.jacket}>
            <cylinderGeometry args={[0.225 * build, 0.172 * build, 0.5 + (female ? 0.02 : 0), 16]} />
            
          </mesh>
          {/* upper chest roundness */}
          <mesh position={[0, 0.33, 0.01]} scale={[shoulder * 1.62, 0.5, 1.1 * build]} material={mats.jacket}>
            <sphereGeometry args={[0.15 * build, 14, 10]} />
            
          </mesh>
          {/* shirt V */}
          <mesh position={[0, 0.21, 0.125 * build]} rotation={[-0.06, 0, 0]} material={mats.shirt}>
            <boxGeometry args={[0.145 * shoulder, 0.34, 0.035]} />
            
          </mesh>
          {tie && (
            <group position={[0, 0.18, 0.148 * build]}>
              <mesh material={mats.tie}>
                <boxGeometry args={[0.042, 0.3, 0.018]} />
                
              </mesh>
              <mesh position={[0, 0.17, 0]} material={mats.tie}>
                <boxGeometry args={[0.055, 0.055, 0.03]} />
                
              </mesh>
            </group>
          )}
          {/* lapels */}
          <mesh position={[-0.09 * shoulder, 0.2, 0.142 * build]} rotation={[-0.05, 0, 0.26]} material={mats.lapel}>
            <boxGeometry args={[0.055, 0.34, 0.024]} />
            
          </mesh>
          <mesh position={[0.09 * shoulder, 0.2, 0.142 * build]} rotation={[-0.05, 0, -0.26]} material={mats.lapel}>
            <boxGeometry args={[0.055, 0.34, 0.024]} />
            
          </mesh>
          {/* pocket square */}
          <mesh position={[-0.145 * shoulder, 0.305, 0.128 * build]} rotation={[0, 0, 0.08]} material={mats.accent}>
            <boxGeometry args={[0.06, 0.028, 0.016]} />
            
          </mesh>
          {/* buttons */}
          {[0.06, -0.08, -0.2].map((y, i) => (
            <mesh key={i} position={[0, y, 0.158 * build]} rotation={[Math.PI / 2, 0, 0]} material={mats.button}>
              <cylinderGeometry args={[0.014, 0.014, 0.012, 10]} />
              
            </mesh>
          ))}
          {/* collar */}
          <mesh position={[0, 0.39, 0.015]} rotation={[0.12, 0, 0]} scale={[shoulder, 1, 1]} material={mats.shirt}>
            <cylinderGeometry args={[0.092, 0.118, 0.075, 12, 1, true]} />
            
          </mesh>
        </group>

        {/* ---------------- arms ---------------- */}
        <group ref={armL} position={[-shoulderX, armY, 0]}>
          <mesh castShadow={castShadow} position={[0, -0.03, 0]} material={mats.jacket}>
            <sphereGeometry args={[0.085 * build, 12, 10]} />
            
          </mesh>
          <mesh position={[0, -0.19, 0]} castShadow={castShadow} material={mats.jacket}>
            <capsuleGeometry args={[0.063 * build, 0.22, 4, 10]} />
            
          </mesh>
          <group ref={elbowL} position={[0, -0.36, 0]}>
            <mesh position={[0, -0.15, 0]} castShadow={castShadow} material={mats.jacket}>
              <capsuleGeometry args={[0.056 * build, 0.2, 4, 10]} />
            </mesh>
            {/* cuff */}
            <mesh position={[0, -0.29, 0]} material={mats.shirt}>
              <cylinderGeometry args={[0.052, 0.058, 0.045, 10]} />
              
            </mesh>
            <group ref={handL} position={[0, -0.33, 0]}>
              <mesh castShadow={castShadow} scale={[0.9, 1, 0.62]} material={mats.skin}>
                <sphereGeometry args={[0.05, 10, 8]} />
                
              </mesh>
              {FINGER_OFFSETS.map(([fx, fz], i) => (
                <mesh key={i} position={[fx * 0.8, -0.068 - (i === 3 ? 0.006 : 0), fz]} rotation={[0.12, 0, 0]} material={mats.skin}>
                  <capsuleGeometry args={[0.0125, 0.04, 3, 6]} />
                  
                </mesh>
              ))}
              <mesh position={[-0.05, -0.02, 0.012]} rotation={[0, 0, 0.7]} material={mats.skin}>
                <capsuleGeometry args={[0.014, 0.032, 3, 6]} />
                
              </mesh>
              {outfit.watch && (
                <mesh position={[0, 0.025, 0]} material={mats.metal}>
                  <cylinderGeometry args={[0.052, 0.052, 0.028, 12]} />
                  
                </mesh>
              )}
            </group>
          </group>
        </group>
        <group ref={armR} position={[shoulderX, armY, 0]}>
          <mesh castShadow={castShadow} position={[0, -0.03, 0]} material={mats.jacket}>
            <sphereGeometry args={[0.085 * build, 12, 10]} />
            
          </mesh>
          <mesh position={[0, -0.19, 0]} castShadow={castShadow} material={mats.jacket}>
            <capsuleGeometry args={[0.063 * build, 0.22, 4, 10]} />
            
          </mesh>
          <group ref={elbowR} position={[0, -0.36, 0]}>
            <mesh position={[0, -0.15, 0]} castShadow={castShadow} material={mats.jacket}>
              <capsuleGeometry args={[0.056 * build, 0.2, 4, 10]} />
            </mesh>
            <mesh position={[0, -0.29, 0]} material={mats.shirt}>
              <cylinderGeometry args={[0.052, 0.058, 0.045, 10]} />
              
            </mesh>
            <group ref={handR} position={[0, -0.33, 0]}>
              <mesh castShadow={castShadow} scale={[0.9, 1, 0.62]} material={mats.skin}>
                <sphereGeometry args={[0.05, 10, 8]} />
                
              </mesh>
              {FINGER_OFFSETS.map(([fx, fz], i) => (
                <mesh key={i} position={[fx * 0.8, -0.068 - (i === 3 ? 0.006 : 0), fz]} rotation={[0.12, 0, 0]} material={mats.skin}>
                  <capsuleGeometry args={[0.0125, 0.04, 3, 6]} />
                  
                </mesh>
              ))}
              <mesh position={[0.05, -0.02, 0.012]} rotation={[0, 0, -0.7]} material={mats.skin}>
                <capsuleGeometry args={[0.014, 0.032, 3, 6]} />
                
              </mesh>
            </group>
          </group>
        </group>

        {/* ---------------- neck + head ---------------- */}
        <mesh position={[0, 1.455, 0.005]} castShadow={castShadow} material={mats.skin}>
          <cylinderGeometry args={[0.056, 0.072, 0.12, 12]} />
          
        </mesh>
        <group ref={head} position={[0, 1.63, 0]} scale={[headScale, headScale, headScale]}>
          {/* skull / face */}
          <mesh castShadow={castShadow} position={[0, 0.015, 0]} scale={[faceScale[0] * 0.98, faceScale[1] * 1.06, faceScale[2] * 0.94]} material={mats.skin}>
            <sphereGeometry args={[0.128, 20, 18]} />
            
          </mesh>
          {/* jaw / chin shaping */}
          <mesh position={[0, -0.072, 0.018]} scale={[faceScale[0] * (appearance.faceShape === "square" ? 0.98 : appearance.faceShape === "angular" ? 0.86 : 0.9), appearance.faceShape === "square" ? 0.76 : 0.72, faceScale[2] * 0.86]} material={mats.skin}>
            <sphereGeometry args={[0.105, 16, 12]} />
            
          </mesh>
          {/* cheekbones */}
          <mesh position={[-0.062, -0.022, 0.083]} scale={[1, 0.8, 0.6]} material={mats.skin}>
            <sphereGeometry args={[0.04, 10, 8]} />
            
          </mesh>
          <mesh position={[0.062, -0.022, 0.083]} scale={[1, 0.8, 0.6]} material={mats.skin}>
            <sphereGeometry args={[0.04, 10, 8]} />
            
          </mesh>
          {/* ears */}
          <mesh position={[-0.128, 0.005, -0.005]} scale={[0.5, 1, 0.72]} material={mats.skinShade}>
            <sphereGeometry args={[0.04, 10, 8]} />
            
          </mesh>
          <mesh position={[0.128, 0.005, -0.005]} scale={[0.5, 1, 0.72]} material={mats.skinShade}>
            <sphereGeometry args={[0.04, 10, 8]} />
            
          </mesh>
          {/* eyes */}
          <group ref={eyeL} position={[-0.052, 0.018, 0.108]}>
            <mesh scale={[1.05, 0.82, 0.7]} material={mats.eyeWhite}>
              <sphereGeometry args={[0.024, 12, 10]} />
              
            </mesh>
            <mesh position={[0, 0, 0.015]} material={mats.iris}>
              <sphereGeometry args={[0.0125, 10, 8]} />
              
            </mesh>
            <mesh position={[0, 0, 0.0225]} material={mats.pupil}>
              <sphereGeometry args={[0.0062, 8, 6]} />
              
            </mesh>
            <mesh position={[0.004, 0.005, 0.027]}>
              <sphereGeometry args={[0.0022, 6, 4]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            {/* upper lash line */}
            <mesh position={[0, 0.012, 0.012]} rotation={[0.2, 0, 0]} material={mats.brow}>
              <boxGeometry args={[0.045, 0.006, 0.012]} />
              
            </mesh>
          </group>
          <group ref={eyeR} position={[0.052, 0.018, 0.108]}>
            <mesh scale={[1.05, 0.82, 0.7]} material={mats.eyeWhite}>
              <sphereGeometry args={[0.024, 12, 10]} />
              
            </mesh>
            <mesh position={[0, 0, 0.015]} material={mats.iris}>
              <sphereGeometry args={[0.0125, 10, 8]} />
              
            </mesh>
            <mesh position={[0, 0, 0.0225]} material={mats.pupil}>
              <sphereGeometry args={[0.0062, 8, 6]} />
              
            </mesh>
            <mesh position={[0.004, 0.005, 0.027]}>
              <sphereGeometry args={[0.0022, 6, 4]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
            <mesh position={[0, 0.012, 0.012]} rotation={[0.2, 0, 0]} material={mats.brow}>
              <boxGeometry args={[0.045, 0.006, 0.012]} />
              
            </mesh>
          </group>
          {/* brows */}
          <mesh ref={browL} position={[-0.053, 0.064, 0.108]} material={mats.brow}>
            <boxGeometry args={[0.058, 0.011 + appearance.browStyle * 0.008, 0.014]} />
            
          </mesh>
          <mesh ref={browR} position={[0.053, 0.064, 0.108]} material={mats.brow}>
            <boxGeometry args={[0.058, 0.011 + appearance.browStyle * 0.008, 0.014]} />
            
          </mesh>
          {/* nose */}
          <mesh position={[0, -0.022, 0.118]} scale={[appearance.noseSize, appearance.noseSize, 1]} material={mats.skin}>
            <coneGeometry args={[0.022, 0.07, 8]} />
            
          </mesh>
          <mesh position={[0, -0.055, 0.124]} scale={[appearance.noseSize * 0.9, 0.7, 0.8]} material={mats.skinShade}>
            <sphereGeometry args={[0.022, 8, 6]} />
            
          </mesh>
          {/* mouth */}
          <group position={[0, -0.086, 0.104]}>
            <mesh ref={mouthOpenMesh} position={[0, -0.082, 0.005]} visible={false} material={mats.mouthIn}>
              <sphereGeometry args={[1, 10, 8]} />
              
            </mesh>
            {/* lower lip */}
            <mesh ref={lipLower} position={[0, -0.092, 0.012]} scale={[appearance.mouthSize, 1, 1]} material={mats.lip}>
              <boxGeometry args={[0.072, 0.013, 0.022]} />
              
            </mesh>
            {/* mouth corners */}
            <mesh ref={cornerL} position={[-0.038 * appearance.mouthSize, -0.088, 0.011]} material={mats.lip}>
              <boxGeometry args={[0.026, 0.012, 0.02]} />
              
            </mesh>
            <mesh ref={cornerR} position={[0.038 * appearance.mouthSize, -0.088, 0.011]} material={mats.lip}>
              <boxGeometry args={[0.026, 0.012, 0.02]} />
              
            </mesh>
          </group>
          {/* facial hair */}
          {appearance.facialHair === "mustache" && (
            <mesh position={[0, -0.072, 0.112]} material={mats.hair}>
              <boxGeometry args={[0.082, 0.02, 0.022]} />
              
            </mesh>
          )}
          {appearance.facialHair === "goatee" && (
            <mesh position={[0, -0.118, 0.084]} scale={[1, 1, 0.8]} material={mats.hair}>
              <sphereGeometry args={[0.045, 10, 8]} />
              
            </mesh>
          )}
          {appearance.facialHair === "beard" && (
            <mesh position={[0, -0.088, 0.036]} scale={[0.94, 0.82, 0.78]} material={mats.hair}>
              <sphereGeometry args={[0.125, 16, 12]} />
              
            </mesh>
          )}
          {appearance.facialHair === "stubble" && (
            <mesh position={[0, -0.088, 0.04]} scale={[0.95, 0.8, 0.8]}>
              <sphereGeometry args={[0.122, 16, 12]} />
              <meshStandardMaterial color={shade(skin, -0.16)} roughness={0.95} transparent opacity={0.55} />
            </mesh>
          )}
          {/* glasses */}
          {outfit.glasses && (
            <group>
              <mesh position={[-0.053, 0.018, 0.122]} material={mats.glass}>
                <boxGeometry args={[0.075, 0.055, 0.008]} />
                
              </mesh>
              <mesh position={[0.053, 0.018, 0.122]} material={mats.glass}>
                <boxGeometry args={[0.075, 0.055, 0.008]} />
                
              </mesh>
              <mesh position={[0, 0.024, 0.124]} material={mats.glass}>
                <boxGeometry args={[0.042, 0.008, 0.01]} />
                
              </mesh>
              <mesh position={[-0.098, 0.022, 0.07]} rotation={[0, 0.55, 0]} material={mats.glass}>
                <boxGeometry args={[0.008, 0.008, 0.12]} />
                
              </mesh>
              <mesh position={[0.098, 0.022, 0.07]} rotation={[0, -0.55, 0]} material={mats.glass}>
                <boxGeometry args={[0.008, 0.008, 0.12]} />
                
              </mesh>
            </group>
          )}
          {/* hair */}
          {appearance.hairStyle !== "bald" && (
            <group position={[0, 0.09, 0]}>
              <mesh castShadow={castShadow} position={[0, 0.03, -0.022]} scale={[1.04, 0.82, 1.06]} material={mats.hair}>
                <sphereGeometry args={[0.128, 18, 14]} />
                
              </mesh>
              {/* front hairline / fringe */}
              <mesh position={[0, 0.062, 0.052]} rotation={[0.35, 0, 0]} scale={[0.98, appearance.hairStyle === "buzz" || appearance.hairStyle === "fade" ? 0.5 : 0.78, 0.78]} material={mats.hair}>
                <sphereGeometry args={[0.118, 16, 10]} />
                
              </mesh>
              {appearance.hairStyle === "curly" && (
                <>
                  {[
                    [-0.09, 0.09, 0.06, 0.06],
                    [0.09, 0.09, 0.06, 0.06],
                    [0, 0.115, 0.065, 0.065],
                    [-0.115, 0.065, -0.04, 0.06],
                    [0.115, 0.065, -0.04, 0.06],
                    [0, 0.09, -0.105, 0.065],
                    [-0.07, 0.02, -0.105, 0.055],
                    [0.07, 0.02, -0.105, 0.055],
                  ].map((p, i) => (
                    <mesh key={i} position={[p[0], p[1], p[2]]} castShadow={castShadow} material={mats.hair}>
                      <sphereGeometry args={[p[3], 10, 8]} />
                      
                    </mesh>
                  ))}
                </>
              )}
              {appearance.hairStyle === "slick" && (
                <mesh position={[-0.02, 0.075, 0.05]} rotation={[0.22, 0, -0.1]} scale={[1, 0.62, 0.8]}>
                  <sphereGeometry args={[0.105, 14, 10]} />
                  <meshStandardMaterial color={shade(hair, 0.08)} roughness={0.32} metalness={0.1} />
                </mesh>
              )}
              {appearance.hairStyle === "buzz" && (
                <mesh position={[0, 0.045, -0.01]} scale={[1.02, 0.68, 1.02]}>
                  <sphereGeometry args={[0.131, 18, 12]} />
                  <meshStandardMaterial color={shade(hair, -0.03)} roughness={0.92} />
                </mesh>
              )}
              {appearance.hairStyle === "long" && (
                <>
                  <mesh ref={hairBack} position={[0, -0.17, -0.095]} castShadow={castShadow} scale={[1.05, 1.1, 0.55]} material={mats.hair}>
                    <capsuleGeometry args={[0.105, 0.34, 4, 12]} />
                    
                  </mesh>
                  <mesh position={[-0.118, -0.06, 0.02]} rotation={[0, 0, 0.06]} castShadow={castShadow} material={mats.hair}>
                    <capsuleGeometry args={[0.036, 0.28, 4, 8]} />
                    
                  </mesh>
                  <mesh position={[0.118, -0.06, 0.02]} rotation={[0, 0, -0.06]} castShadow={castShadow} material={mats.hair}>
                    <capsuleGeometry args={[0.036, 0.28, 4, 8]} />
                    
                  </mesh>
                </>
              )}
              {appearance.hairStyle === "bun" && (
                <mesh position={[0, 0.015, -0.15]} material={mats.hair}>
                  <sphereGeometry args={[0.07, 12, 10]} />
                  
                </mesh>
              )}
              {appearance.hairStyle === "ponytail" && (
                <mesh position={[0, -0.09, -0.155]} rotation={[0.55, 0, 0]} castShadow={castShadow} material={mats.hair}>
                  <capsuleGeometry args={[0.038, 0.24, 4, 8]} />
                  
                </mesh>
              )}
              {appearance.hairStyle === "bob" && (
                <>
                  <mesh position={[-0.112, -0.055, 0.01]} castShadow={castShadow} material={mats.hair}>
                    <capsuleGeometry args={[0.048, 0.16, 4, 8]} />
                    
                  </mesh>
                  <mesh position={[0.112, -0.055, 0.01]} castShadow={castShadow} material={mats.hair}>
                    <capsuleGeometry args={[0.048, 0.16, 4, 8]} />
                    
                  </mesh>
                  <mesh position={[0, -0.05, -0.075]} castShadow={castShadow} material={mats.hair}>
                    <boxGeometry args={[0.24, 0.16, 0.1]} />
                    
                  </mesh>
                </>
              )}
              {(appearance.hairStyle === "fade" || appearance.hairStyle === "buzz") && (
                <>
                  <mesh position={[-0.124, 0.002, 0]} scale={[0.3, 1.1, 1]}>
                    <sphereGeometry args={[0.05, 10, 8]} />
                    <meshStandardMaterial color={shade(skin, -0.12)} roughness={0.8} />
                  </mesh>
                  <mesh position={[0.124, 0.002, 0]} scale={[0.3, 1.1, 1]}>
                    <sphereGeometry args={[0.05, 10, 8]} />
                    <meshStandardMaterial color={shade(skin, -0.12)} roughness={0.8} />
                  </mesh>
                </>
              )}
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

export const SKIN_SHADOW_TINT = SKIN_SHADOW;
