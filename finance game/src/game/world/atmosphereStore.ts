import { create } from "zustand";
import type { TimePhase } from "@/game/systems/clock";

export interface AtmoState {
  phase: TimePhase;
  top: string;
  bottom: string;
  fog: string;
  sun: number;
  ambient: number;
  sunColor: string;
  ambientColor: string;
  lit: boolean;
  indoor: boolean;
  /** 0..1 cloud cover currently rendered */
  cloud: number;
  /** 0..1 lightning flash intensity (decays quickly) */
  flash: number;
  /** 0..1 golden-hour warmth */
  golden: number;
  /** 0..1 night factor */
  night: number;
  setAtmo: (patch: Partial<Omit<AtmoState, "setAtmo">>) => void;
}

export const useAtmosphere = create<AtmoState>((set) => ({
  phase: "morning",
  top: "#3c7fc4",
  bottom: "#cfe4f4",
  fog: "#b9d2e6",
  sun: 1.5,
  ambient: 0.85,
  sunColor: "#fff1d6",
  ambientColor: "#cfe0f5",
  lit: false,
  indoor: false,
  cloud: 0,
  flash: 0,
  golden: 0,
  night: 0,
  setAtmo: (patch) => set(patch),
}));
