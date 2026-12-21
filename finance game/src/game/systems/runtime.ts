// Mutable, non-reactive runtime state shared between the 3D loop and systems.
// Kept outside React/Zustand so per-frame updates never trigger re-renders.

export const playerRuntime = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  speed: 0,
  grounded: true,
  sprinting: false,
  moving: false,
};

export const cameraRuntime = {
  yaw: 0,
  pitch: 0.32,
  distance: 6.2,
  targetX: 0,
  targetY: 1.5,
  targetZ: 0,
  actualDistance: 6.2,
};

export const inputRuntime = {
  forward: 0,
  strafe: 0,
  sprint: false,
  jump: false,
  lookDx: 0,
  lookDy: 0,
  zoom: 0,
};

export const touchRuntime = {
  active: false,
  forward: 0,
  strafe: 0,
  sprint: false,
  lookDx: 0,
  lookDy: 0,
};

/** Current interaction target resolved by the player proximity loop. */
export interface InteractionTarget {
  type: "npc" | "interactable";
  id: string;
  label: string;
  x: number;
  z: number;
}

export const interactionRuntime: {
  target: InteractionTarget | null;
  trigger: (() => void) | null;
} = {
  target: null,
  trigger: null,
};

/** One-shot travel request consumed by the Player controller. */
export const travelRuntime: { pendingScene: string | null; x: number; z: number; yaw: number } = {
  pendingScene: null,
  x: 0,
  z: 0,
  yaw: 0,
};

/** Set by cinematic player so character controllers freeze. */
export const controlRuntime = {
  frozen: false,
  cinematic: false,
};
