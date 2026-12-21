"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { AnimatePresence, motion } from "framer-motion";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { BACKGROUNDS, BACKGROUND_MAP } from "@/game/data/characters";
import type { Appearance, BackgroundId, FaceShape, FacialHair, Gender, HairStyle, OutfitStyle } from "@/game/types";
import { CharacterModel, makeMotion, type CharacterMotion } from "@/game/world/CharacterModel";
import { audio } from "@/game/systems/audio";
import { Btn, Icon, Kicker, PanelShell, Pill, inr } from "./kit";
import { Portrait } from "./Portrait";

const SKIN_TONES = ["#f6d5bd", "#efc4a4", "#e0aa84", "#c98d64", "#a96e48", "#8a5636", "#6c4128", "#52301d"];
const HAIR_COLORS = ["#14100d", "#2b1c14", "#4a2f1f", "#6e4426", "#9b6b3d", "#c79a62", "#d9c3a3", "#8b8b8f", "#e8e6e2", "#7a2d2d"];
const EYE_COLORS = ["#3a2a1c", "#5b3a1e", "#3f6b5a", "#3f6e9e", "#6b7683", "#4a3a55"];
const HAIR_STYLES: { id: HairStyle; label: string }[] = [
  { id: "short", label: "Short" },
  { id: "buzz", label: "Buzz" },
  { id: "slick", label: "Slick" },
  { id: "curly", label: "Curly" },
  { id: "fade", label: "Fade" },
  { id: "long", label: "Long" },
  { id: "bob", label: "Bob" },
  { id: "bun", label: "Bun" },
  { id: "ponytail", label: "Ponytail" },
  { id: "bald", label: "Shaved" },
];
const FACIAL_HAIR: { id: FacialHair; label: string }[] = [
  { id: "none", label: "Clean" },
  { id: "stubble", label: "Stubble" },
  { id: "goatee", label: "Goatee" },
  { id: "mustache", label: "Mustache" },
  { id: "beard", label: "Beard" },
];
const FACE_SHAPES: { id: FaceShape; label: string }[] = [
  { id: "oval", label: "Oval" },
  { id: "square", label: "Square" },
  { id: "round", label: "Round" },
  { id: "angular", label: "Angular" },
  { id: "heart", label: "Heart" },
];
const GENDERS: { id: Gender; label: string }[] = [
  { id: "male", label: "Masculine" },
  { id: "female", label: "Feminine" },
  { id: "nonbinary", label: "Androgynous" },
];
const JACKETS = ["#1c2333", "#2f2a26", "#3b3f4a", "#101114", "#3d3340", "#243b3a", "#4a3a2c", "#5c2c2c", "#2c3e5a", "#e6e1d8", "#6b5a3e"];
const SHIRTS = ["#f2efe9", "#c9d6e8", "#d9c8d8", "#1c1d22", "#8fa3c0", "#e8dcc0", "#b7c7bd"];
const PANTS = ["#1e222c", "#2a2d36", "#3a3228", "#121316", "#4a4f5c", "#3b3a44"];
const SHOES = ["#15120f", "#3a2418", "#1e1e1e", "#e9e4dc", "#5a3a22", "#2c2f3a"];
const ACCENTS = ["#e3b341", "#c9a34a", "#5ab8ff", "#d9d9d9", "#e07a5f", "#7bd4a4", "#b388eb", "#f2f2f2"];
const CASUAL_JACKETS = ["#3f5a6e", "#7a3b3b", "#4e5a3a", "#2c2f3a", "#b59b6b", "#6e4b7a", "#1d1f24"];

const DEFAULT_FORMAL: OutfitStyle = {
  jacket: "#1c2333",
  shirt: "#f2efe9",
  pants: "#1e222c",
  shoes: "#15120f",
  accent: "#e3b341",
  tie: "#7a1f2b",
  glasses: null,
  watch: "#c9a34a",
  formal: true,
};

const DEFAULT_CASUAL: OutfitStyle = {
  jacket: "#3f5a6e",
  shirt: "#e8e2d6",
  pants: "#2a2d3a",
  shoes: "#e9e4dc",
  accent: "#5ab8ff",
  tie: null,
  glasses: null,
  watch: "#c9a34a",
  formal: false,
};

function defaultAppearance(): Appearance {
  return {
    gender: "male",
    skin: SKIN_TONES[2],
    faceShape: "oval",
    eyeColor: EYE_COLORS[0],
    hairStyle: "short",
    hairColor: HAIR_COLORS[1],
    facialHair: "none",
    browStyle: 0.45,
    noseSize: 1,
    mouthSize: 1,
    height: 1,
    build: 1,
    shoulders: 1,
    formal: { ...DEFAULT_FORMAL },
    casual: { ...DEFAULT_CASUAL },
    outfitMode: "formal",
  };
}

type PreviewDrag = { current: { active: boolean; x: number; rot: number } };

function PreviewRig({ appearance, motion, drag }: { appearance: Appearance; motion: CharacterMotion; drag: PreviewDrag }) {
  const spin = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    camera.position.set(0, 1.12, 4.15);
    camera.lookAt(0, 0.93, 0);
    camera.updateProjectionMatrix();
  }, [camera]);
  useFrame((_, dt) => {
    if (!spin.current) return;
    if (!drag.current.active) drag.current.rot += dt * 0.22;
    spin.current.rotation.y += (drag.current.rot - spin.current.rotation.y) * Math.min(1, dt * 6);
  });
  return (
    <>
      <group ref={spin} position={[0, 0, 0]} rotation={[0, 0.22, 0]}>
        <CharacterModel appearance={appearance} outfitMode={appearance.outfitMode} motion={motion} seed={2} castShadow />
      </group>
      {/* pedestal */}
      <mesh position={[0, -0.04, 0]} receiveShadow>
        <cylinderGeometry args={[0.72, 0.8, 0.08, 48]} />
        <meshStandardMaterial color="#10141c" roughness={0.45} metalness={0.5} />
      </mesh>
      <mesh position={[0, -0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.68, 0.76, 64]} />
        <meshBasicMaterial color="#e3b341" toneMapped={false} transparent opacity={0.55} />
      </mesh>
    </>
  );
}

function PreviewStage({ appearance }: { appearance: Appearance }) {
  const motion = useMemo<CharacterMotion>(() => makeMotion("idle"), []);
  const drag = useRef({ active: false, x: 0, rot: 0.22 });

  return (
    <div
      className="relative h-full w-full cursor-grab select-none active:cursor-grabbing"
      onPointerDown={(e) => {
        drag.current.active = true;
        drag.current.x = e.clientX;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (!drag.current.active) return;
        drag.current.rot += (e.clientX - drag.current.x) * 0.012;
        drag.current.x = e.clientX;
      }}
      onPointerUp={() => {
        drag.current.active = false;
      }}
      onPointerCancel={() => {
        drag.current.active = false;
      }}
    >
      <Canvas shadows dpr={[1, 2]} camera={{ fov: 28, position: [0, 1.42, 3.6], near: 0.1, far: 40 }}>
        <color attach="background" args={["#070b12"]} />
        <fog attach="fog" args={["#070b12", 4, 10]} />
        <ambientLight intensity={0.75} color="#dfe7f5" />
        <directionalLight position={[2.5, 4, 3.5]} intensity={2.4} color="#fff1d6" castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-3, 2.5, -2]} intensity={1.1} color="#5ab8ff" />
        <spotLight position={[0, 4.5, 1]} angle={0.5} penumbra={1} intensity={25} color="#e3b341" distance={9} />
        <PreviewRig appearance={appearance} motion={motion} drag={drag} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-[10px] uppercase tracking-[0.22em] text-white/35">
        Drag to rotate
      </div>
    </div>
  );
}

function Swatches({
  label,
  colors,
  value,
  onPick,
}: {
  label: string;
  colors: string[];
  value: string | null;
  onPick: (c: string | null) => void;
}) {
  const allowNone = value === null || colors.includes(value) === false;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <span className="text-xs font-medium text-white/60">{label}</span>
        {value && <span className="font-mono text-[10px] uppercase text-white/30">{value}</span>}
      </div>
      <div className="flex flex-wrap gap-2">
        {allowNone && (
          <button
            type="button"
            onClick={() => onPick(null)}
            title="None"
            className={`flex h-8 w-8 items-center justify-center rounded-full border text-white/45 transition ${
              value === null ? "border-gold-400 ring-2 ring-gold-500/30" : "border-white/15 hover:border-white/35"
            }`}
          >
            <Icon name="x" size={13} />
          </button>
        )}
        {colors.map((c) => (
          <button
            type="button"
            key={c}
            onClick={() => onPick(c)}
            title={c}
            style={{ background: c }}
            className={`h-8 w-8 rounded-full border transition hover:scale-105 ${
              value?.toLowerCase() === c.toLowerCase()
                ? "border-white ring-2 ring-gold-500/60"
                : "border-white/15"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

const STEPS = [
  { id: "identity", label: "Identity", icon: "user" },
  { id: "look", label: "Face & Hair", icon: "smile" },
  { id: "build", label: "Build", icon: "move-vertical" },
  { id: "wardrobe", label: "Wardrobe", icon: "shirt" },
  { id: "review", label: "Review", icon: "check-circle-2" },
] as const;

export function CharacterCreator({ slot, onBack }: { slot: number; onBack: () => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [background, setBackground] = useState<BackgroundId>("finance_prodigy");
  const [appearance, setAppearance] = useState<Appearance>(() => defaultAppearance());
  const [helpOpen, setHelpOpen] = useState(false);

  const patch = (p: Partial<Appearance>) => setAppearance((a) => ({ ...a, ...p }));
  const patchFormal = (p: Partial<OutfitStyle>) =>
    setAppearance((a) => ({ ...a, formal: { ...a.formal, ...p }, outfitMode: "formal" }));
  const patchCasual = (p: Partial<OutfitStyle>) =>
    setAppearance((a) => ({ ...a, casual: { ...a.casual, ...p }, outfitMode: "casual" }));
  const setMode = (mode: "formal" | "casual") => setAppearance((a) => ({ ...a, outfitMode: mode }));

  const bg = BACKGROUND_MAP[background];
  const outfit = appearance[appearance.outfitMode];
  const cleanName = name.trim();

  const lowEnergy = appearance.hairStyle === "bald" ? 0 : 1;

  const randomize = () => {
    audio.click();
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const gender = pick(GENDERS).id;
    const female = gender === "female";
    const hairChoices: HairStyle[] = female
      ? ["long", "bob", "bun", "ponytail", "curly", "short", "fade"]
      : ["short", "buzz", "slick", "curly", "fade", "bald"];
    const jacket = pick(JACKETS.filter((c) => c !== "#e6e1d8"));
    setAppearance({
      ...appearance,
      gender,
      skin: pick(SKIN_TONES),
      faceShape: pick(FACE_SHAPES).id,
      eyeColor: pick(EYE_COLORS),
      hairStyle: pick(hairChoices),
      hairColor: pick(HAIR_COLORS),
      facialHair: female ? "none" : pick(FACIAL_HAIR).id,
      browStyle: Math.round((0.25 + Math.random() * 0.55) * 100) / 100,
      noseSize: Math.round((0.9 + Math.random() * 0.2) * 100) / 100,
      mouthSize: Math.round((0.9 + Math.random() * 0.2) * 100) / 100,
      height: Math.round((0.96 + Math.random() * 0.08) * 100) / 100,
      build: Math.round((0.92 + Math.random() * 0.14) * 100) / 100,
      shoulders: Math.round((0.92 + Math.random() * 0.14) * 100) / 100,
      formal: { ...appearance.formal, jacket, accent: pick(ACCENTS), tie: pick(["#7a1f2b", "#1f3b6e", "#2b2b2b", "#3d5a45", "#b98a22"]) },
      casual: { ...appearance.casual, jacket: pick(CASUAL_JACKETS) },
    });
  };

  const start = () => {
    audio.confirm();
    useGame.getState().startNewGame(slot, { name: cleanName || "Analyst", background, appearance });
  };

  return (
    <div className="slide-bg relative h-full w-full overflow-hidden">
      <div className="pointer-events-none absolute -left-40 top-1/4 h-[500px] w-[500px] rounded-full bg-gold-500/[0.06] blur-[130px]" />
      <header className="relative z-10 flex items-center justify-between gap-4 px-5 py-4 sm:px-9">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              audio.click();
              onBack();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label="Back to menu"
          >
            <Icon name="arrow-left" size={17} />
          </button>
          <div>
            <Kicker>New career · Slot 0{slot}</Kicker>
            <div className="text-base font-semibold tracking-tight text-white sm:text-lg">Create your analyst</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Btn size="sm" variant="subtle" icon="dices" onClick={randomize}>
            Surprise me
          </Btn>
          <Btn size="sm" variant="subtle" icon="help-circle" onClick={() => setHelpOpen(true)}>
            Basics
          </Btn>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid h-[calc(100%-150px)] w-full max-w-[1440px] grid-cols-1 gap-5 overflow-y-auto px-5 pb-5 sm:px-9 lg:grid-cols-[minmax(0,1fr)_420px] lg:overflow-hidden xl:grid-cols-[minmax(0,1fr)_470px]">
        {/* form column */}
        <section className="glass order-2 flex min-h-[420px] flex-col overflow-hidden rounded-3xl lg:order-1">
          <div className="flex flex-none gap-1 overflow-x-auto border-b border-white/[0.06] p-2 no-scrollbar">
            {STEPS.map((s, i) => (
              <button
                key={s.id}
                onClick={() => {
                  audio.click();
                  setStep(i);
                }}
                className={`flex flex-none items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                  i === step
                    ? "bg-gold-500/15 text-gold-300 ring-1 ring-gold-500/35"
                    : "text-white/45 hover:bg-white/[0.05] hover:text-white/80"
                }`}
              >
                <Icon name={s.icon} size={14} />
                {s.label}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={STEP_ID(step)}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.2 }}
                className="space-y-6"
              >
                {step === 0 && (
                  <>
                    <div>
                      <label className="mb-2 block text-xs font-medium text-white/60">Full name</label>
                      <input
                        value={name}
                        maxLength={22}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className="panel-input text-lg"
                        autoFocus
                      />
                      <div className="mt-1.5 text-[11px] text-white/35">Colleagues will use this on the floor. You can leave it blank for “Analyst”.</div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-white/60">Background</span>
                        <span className="text-[11px] text-white/35">Choose the story you walk in with</span>
                      </div>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        {BACKGROUNDS.map((b) => {
                          const active = background === b.id;
                          return (
                            <button
                              key={b.id}
                              type="button"
                              onClick={() => {
                                setBackground(b.id);
                                audio.hover();
                              }}
                              className={`rounded-2xl border p-4 text-left transition ${
                                active
                                  ? "border-gold-500/55 bg-gold-500/[0.08] shadow-[0_0_0_1px_rgba(227,179,65,0.2)]"
                                  : "border-white/[0.07] bg-black/25 hover:border-white/20"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="text-sm font-semibold text-white">{b.name}</div>
                                  <div className="mt-0.5 text-[11px] italic text-gold-300/70">{b.tagline}</div>
                                </div>
                                <div className={`mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border ${active ? "border-gold-400 bg-gold-500/25 text-gold-300" : "border-white/15 text-transparent"}`}>
                                  <Icon name="check" size={12} />
                                </div>
                              </div>
                              <p className="mt-2 text-xs leading-relaxed text-white/50">{b.description}</p>
                              <div className="mt-3 rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-2 text-[11px] leading-relaxed text-white/55">
                                <span className="mr-1 inline-flex text-gold-300"><Icon name="sparkles" size={11} /></span>
                                {b.perk}
                              </div>
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                <Pill tone="gold">Start {inr(b.startingMoney)}</Pill>
                                <Pill tone="neutral">Rep {b.startingReputation}</Pill>
                                {Object.entries(b.startingSkills).map(([k, v]) => (
                                  <Pill key={k} tone="neutral">
                                    {k} {v}
                                  </Pill>
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    <div>
                      <div className="mb-2 text-xs font-medium text-white/60">Presentation</div>
                      <div className="grid grid-cols-3 gap-2">
                        {GENDERS.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => patch({ gender: g.id })}
                            className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                              appearance.gender === g.id
                                ? "border-gold-500/55 bg-gold-500/10 text-gold-300"
                                : "border-white/[0.08] bg-black/25 text-white/55 hover:border-white/20"
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1.5 text-[11px] text-white/35">Presentation only adjusts the starting hairstyle suggestion — every option is always available.</p>
                    </div>
                    <Swatches label="Skin tone" colors={SKIN_TONES} value={appearance.skin} onPick={(c) => patch({ skin: c ?? SKIN_TONES[2] })} />
                    <div>
                      <div className="mb-2 text-xs font-medium text-white/60">Face shape</div>
                      <div className="flex flex-wrap gap-2">
                        {FACE_SHAPES.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => patch({ faceShape: f.id })}
                            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                              appearance.faceShape === f.id
                                ? "border-gold-500/55 bg-gold-500/10 text-gold-300"
                                : "border-white/[0.08] bg-black/25 text-white/55 hover:border-white/20"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-2 text-xs font-medium text-white/60">Hairstyle</div>
                      <div className="flex flex-wrap gap-2">
                        {HAIR_STYLES.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => patch({ hairStyle: h.id })}
                            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                              appearance.hairStyle === h.id
                                ? "border-gold-500/55 bg-gold-500/10 text-gold-300"
                                : "border-white/[0.08] bg-black/25 text-white/55 hover:border-white/20"
                            }`}
                          >
                            {h.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    {lowEnergy === 1 && (
                      <Swatches label="Hair colour" colors={HAIR_COLORS} value={appearance.hairColor} onPick={(c) => patch({ hairColor: c ?? HAIR_COLORS[1] })} />
                    )}
                    <div>
                      <div className="mb-2 text-xs font-medium text-white/60">Facial hair</div>
                      <div className="flex flex-wrap gap-2">
                        {FACIAL_HAIR.map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => patch({ facialHair: h.id })}
                            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                              appearance.facialHair === h.id
                                ? "border-gold-500/55 bg-gold-500/10 text-gold-300"
                                : "border-white/[0.08] bg-black/25 text-white/55 hover:border-white/20"
                            }`}
                          >
                            {h.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <Swatches label="Eye colour" colors={EYE_COLORS} value={appearance.eyeColor} onPick={(c) => patch({ eyeColor: c ?? EYE_COLORS[0] })} />
                    <div className="rounded-2xl border border-white/[0.06] bg-black/25 p-4">
                      <div className="mb-2 flex items-center gap-2 text-xs font-medium text-white/60">
                        <Icon name="scan-face" size={14} className="text-gold-300" /> Fine detail
                      </div>
                      <div className="grid gap-4 sm:grid-cols-3">
                        {(
                          [
                            ["browStyle", "Brow strength", 0, 1, 0.05],
                            ["noseSize", "Nose", 0.82, 1.22, 0.02],
                            ["mouthSize", "Mouth", 0.82, 1.22, 0.02],
                          ] as const
                        ).map(([key, label, min, max, st]) => (
                          <label key={key} className="block">
                            <div className="mb-1.5 flex justify-between text-[11px] text-white/45">
                              <span>{label}</span>
                              <span className="font-mono">{Number(appearance[key]).toFixed(2)}</span>
                            </div>
                            <input
                              type="range"
                              min={min}
                              max={max}
                              step={st}
                              value={appearance[key] as number}
                              onChange={(e) => patch({ [key]: Number(e.target.value) } as Partial<Appearance>)}
                              className="w-full"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <div className="rounded-2xl border border-white/[0.06] bg-black/25 p-4">
                      <div className="mb-4 flex items-center gap-2 text-xs font-medium text-white/60">
                        <Icon name="ruler" size={14} className="text-gold-300" /> Proportions
                      </div>
                      <div className="space-y-5">
                        {(
                          [
                            ["height", "Height", 0.92, 1.08],
                            ["build", "Build", 0.86, 1.18],
                            ["shoulders", "Shoulders", 0.86, 1.18],
                          ] as const
                        ).map(([key, label, min, max]) => (
                          <label key={key} className="block">
                            <div className="mb-1.5 flex justify-between text-xs text-white/55">
                              <span>{label}</span>
                              <span className="font-mono text-white/40">{Math.round(Number(appearance[key]) * 100)}%</span>
                            </div>
                            <input
                              type="range"
                              min={min}
                              max={max}
                              step={0.01}
                              value={appearance[key] as number}
                              onChange={(e) => patch({ [key]: Number(e.target.value) } as Partial<Appearance>)}
                              className="w-full"
                            />
                          </label>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed text-white/40">
                      Purely cosmetic — height and build never change gameplay, speed, or how NPCs treat you.
                    </p>
                  </>
                )}

                {step === 3 && (
                  <>
                    <div className="flex gap-2 rounded-xl border border-white/[0.07] bg-black/30 p-1">
                      {(["formal", "casual"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMode(m)}
                          className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ${
                            appearance.outfitMode === m ? "bg-gold-500 text-[#1b1405]" : "text-white/50 hover:text-white"
                          }`}
                        >
                          <Icon name={m === "formal" ? "briefcase" : "coffee"} size={14} />
                          {m === "formal" ? "Office formal" : "Off-duty casual"}
                        </button>
                      ))}
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <Swatches label="Jacket / top" colors={appearance.outfitMode === "formal" ? JACKETS : CASUAL_JACKETS} value={outfit.jacket} onPick={(c) => (appearance.outfitMode === "formal" ? patchFormal({ jacket: c ?? JACKETS[0] }) : patchCasual({ jacket: c ?? CASUAL_JACKETS[0] }))} />
                      <Swatches label="Shirt" colors={SHIRTS} value={outfit.shirt} onPick={(c) => (appearance.outfitMode === "formal" ? patchFormal({ shirt: c ?? SHIRTS[0] }) : patchCasual({ shirt: c ?? SHIRTS[0] }))} />
                      <Swatches label="Trousers" colors={PANTS} value={outfit.pants} onPick={(c) => (appearance.outfitMode === "formal" ? patchFormal({ pants: c ?? PANTS[0] }) : patchCasual({ pants: c ?? PANTS[0] }))} />
                      <Swatches label="Shoes" colors={SHOES} value={outfit.shoes} onPick={(c) => (appearance.outfitMode === "formal" ? patchFormal({ shoes: c ?? SHOES[0] }) : patchCasual({ shoes: c ?? SHOES[0] }))} />
                      <Swatches label="Accent (pin & trim)" colors={ACCENTS} value={outfit.accent} onPick={(c) => (appearance.outfitMode === "formal" ? patchFormal({ accent: c ?? ACCENTS[0] }) : patchCasual({ accent: c ?? ACCENTS[0] }))} />
                      {appearance.outfitMode === "formal" && (
                        <Swatches label="Tie" colors={["#7a1f2b", "#1f3b6e", "#2b2b2b", "#3d5a45", "#b98a22", "#4b2a5e", "#8a8f99"]} value={outfit.tie} onPick={(c) => patchFormal({ tie: c })} />
                      )}
                    </div>
                    <p className="text-[11px] leading-relaxed text-white/35">
                      Starting clothes are always free. Later you can buy suits, watches and glasses at Aster &amp; Co. in Meridian Mall and equip them from your Briefcase. Cosmetics give no competitive advantage.
                    </p>
                  </>
                )}

                {step === 4 && (
                  <>
                    <div className="rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-gold-500/35 bg-gold-500/10 text-gold-300">
                          <Icon name="badge-check" size={22} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-base font-semibold text-white">{cleanName || "Analyst"}</div>
                          <div className="text-xs text-white/45">
                            {bg.name} · {bg.tagline}
                          </div>
                          <p className="mt-2 text-xs leading-relaxed text-white/55">{bg.perk}</p>
                        </div>
                      </div>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {[
                        ["wallet", "Starting cash", inr(bg.startingMoney)],
                        ["trending-up", "Reputation", `${bg.startingReputation} / 100`],
                        ["graduation-cap", "Starting skills", Object.entries(bg.startingSkills).map(([k, v]) => `${k} ${v}`).join(" · ")],
                        ["building-2", "First posting", "Meridian Capital · Floor 14"],
                        ["home", "Apartment", "Riverside Residences · Studio 4B"],
                      ].map(([icon, label, value]) => (
                        <div key={label} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-black/25 p-3.5">
                          <div className="flex h-9 w-9 flex-none items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-gold-300">
                            <Icon name={icon} size={16} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">{label}</div>
                            <div className="truncate text-sm font-medium text-white/85">{value}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs leading-relaxed text-white/40">
                      Your career begins with a short opening cinematic, then you wake up in your apartment on Day 1. The game autosaves to slot 0{slot} and to this browser. Nothing here can be changed later except your wardrobe, so make the name count.
                    </p>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="flex flex-none items-center justify-between gap-3 border-t border-white/[0.06] bg-black/25 px-5 py-4 sm:px-7">
            <Btn
              variant="ghost"
              icon="arrow-left"
              disabled={step === 0}
              onClick={() => {
                audio.click();
                setStep((s) => Math.max(0, s - 1));
              }}
            >
              Back
            </Btn>
            <div className="flex items-center gap-1.5">
              {STEPS.map((s, i) => (
                <span key={s.id} className={`h-1.5 rounded-full transition-all ${i === step ? "w-6 bg-gold-400" : i < step ? "w-1.5 bg-gold-500/50" : "w-1.5 bg-white/15"}`} />
              ))}
            </div>
            {step < STEPS.length - 1 ? (
              <Btn
                variant="gold"
                icon="arrow-right"
                onClick={() => {
                  if (step === 0 && !cleanName) {
                    // allow empty but nudge
                    setName("");
                  }
                  audio.click();
                  setStep((s) => Math.min(STEPS.length - 1, s + 1));
                }}
              >
                Continue
              </Btn>
            ) : (
              <Btn variant="gold" icon="play" onClick={start}>
                Begin Career
              </Btn>
            )}
          </div>
        </section>

        {/* preview column */}
        <aside className="order-1 flex flex-col gap-4 lg:order-2 lg:h-full">
          <div className="glass relative min-h-[340px] flex-1 overflow-hidden rounded-3xl">
            <div className="absolute left-4 top-4 z-10">
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/45 px-3 py-1.5 backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-signal-green" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/65">Live preview</span>
              </div>
            </div>
            <div className="absolute right-4 top-4 z-10 text-right">
              <div className="text-[10px] uppercase tracking-[0.2em] text-white/35">Day one</div>
              <div className="font-mono text-xs text-gold-300">₹{(bg.startingMoney).toLocaleString("en-IN")}</div>
            </div>
            <PreviewStage appearance={appearance} />
          </div>
          <div className="glass flex items-center gap-3 rounded-2xl p-3">
            <Portrait appearance={appearance} outfitMode={appearance.outfitMode} size={54} accent={outfit.accent} rounded="rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{cleanName || "Unnamed Analyst"}</div>
              <div className="truncate text-xs text-white/40">{bg.name} · {appearance.outfitMode === "formal" ? "Formal" : "Casual"}</div>
            </div>
            <div className="hidden gap-1 sm:flex">
              <Pill tone="gold">{appearance.outfitMode === "formal" ? "Office" : "Casual"}</Pill>
            </div>
          </div>
        </aside>
      </main>

      <footer className="relative z-10 flex items-center justify-between gap-4 border-t border-white/[0.05] px-5 py-4 text-[11px] text-white/35 sm:px-9">
        <div className="flex items-center gap-2">
          <Icon name="shield-check" size={13} />
          <span>All customization is saved to your career slot and cloud save — cosmetic only.</span>
        </div>
        <div className="hidden items-center gap-4 sm:flex">
          <span><span className="text-white/60">WASD</span> move</span>
          <span><span className="text-white/60">Mouse</span> look</span>
          <span><span className="text-white/60">E</span> interact</span>
          <span><span className="text-white/60">Esc</span> pause</span>
        </div>
      </footer>

      {helpOpen && (
        <PanelShell title="The Basics" kicker="Before you start" icon="compass" onClose={() => setHelpOpen(false)} width="max-w-lg">
          <div className="space-y-3 text-sm leading-relaxed text-white/65">
            <p>
              You are a new analyst at <span className="text-white">Meridian Capital</span>. Explore the district in third person, talk to colleagues who remember how you treat them, and complete missions that teach real finance.
            </p>
            <ul className="space-y-2 text-[13px] text-white/55">
              <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 flex-none text-gold-300" /> Your background changes starting money, skills and how some people treat you.</li>
              <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 flex-none text-gold-300" /> Appearance is purely cosmetic and can be changed any time via Wardrobe for outfit presets.</li>
              <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 flex-none text-gold-300" /> The game autosaves. Use the pause menu to save to a slot any time.</li>
              <li className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 flex-none text-gold-300" /> Finance labs always give hints; mistakes cost only a little XP.</li>
            </ul>
          </div>
        </PanelShell>
      )}
    </div>
  );
}

function STEP_ID(i: number): string {
  return STEPS[i]?.id ?? String(i);
}
