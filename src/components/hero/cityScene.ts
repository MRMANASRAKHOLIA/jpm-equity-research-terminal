/**
 * Pure, DOM-free description of the hero city: scene generation plus the
 * perspective maths used to project it. Keeping this module free of browser
 * APIs means the composition can be verified headlessly (see
 * `src/tests/cityScene.test.ts`, which renders an ASCII preview of the frame).
 */

/* ------------------------------------------------------------------ */
/* Math                                                                */
/* ------------------------------------------------------------------ */

export interface Camera {
  x: number;
  y: number;
  z: number;
  /** Yaw in radians. 0 looks down −Z. */
  yaw: number;
  /** Pitch in radians. Negative looks up, positive looks down. */
  pitch: number;
}

export interface Proj {
  x: number;
  y: number;
  depth: number;
  /** Screen pixels per world unit at this depth. */
  scale: number;
}

/**
 * Project a world point through a yaw → pitch → perspective camera.
 * Returns null when the point sits behind the near plane.
 */
export function project(
  px: number,
  py: number,
  pz: number,
  cam: Camera,
  w: number,
  h: number,
  focal: number,
): Proj | null {
  const dx = px - cam.x;
  const dy = py - cam.y;
  const dz = pz - cam.z;

  const cy = Math.cos(cam.yaw);
  const sy = Math.sin(cam.yaw);
  const rx = dx * cy + dz * sy;
  const df = dx * sy - dz * cy;

  const cp = Math.cos(cam.pitch);
  const sp = Math.sin(cam.pitch);
  const ry = dy * cp + df * sp;
  const depth = df * cp - dy * sp;

  if (depth < 1.5) return null;

  const scale = focal / depth;
  return { x: w * 0.5 + rx * scale, y: h * 0.5 - ry * scale, depth, scale };
}

/** Screen-space Y of the horizon for a given camera (independent of depth). */
export function horizonY(cam: Camera, h: number, focal: number): number {
  return h * 0.5 - focal * Math.sin(cam.pitch);
}

/** Deterministic 32-bit hash → [0,1). Stable across runs and frames. */
export function hash01(a: number, b: number, c: number): number {
  let n = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 1274126177)) | 0;
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177) | 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/** Small deterministic PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** 0..1 facade lightness. */
  tone: number;
  winCols: number;
  winRows: number;
  seed: number;
  /** Lit vertical data column on the facade. */
  column: boolean;
  /** Roof beacon. */
  beacon: boolean;
  /** Distant band: drawn flat, no windows, heavy fog. */
  far: boolean;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

export interface Link {
  a: number;
  b: number;
  phase: number;
}

export interface CityScene {
  buildings: Building[];
  links: Link[];
  /** Market line hovering behind the skyline: y follows a smooth growth series. */
  line: { x: number; y: number; z: number }[];
  particles: Particle[];
}

/** Central avenue half-width — kept clear so the camera looks down a canyon. */
export const AVENUE = 7;

/**
 * Build the deterministic city: a mid/near district either side of a central
 * avenue, a fogged far skyline that closes the composition, an abstract market
 * line behind it, rooftop-to-rooftop network links and ambient data motes.
 */
export function makeCity(seed = 20261221): CityScene {
  const rnd = mulberry32(seed);
  const buildings: Building[] = [];

  const CELL_W = 15;
  const CELL_D = 21;
  const ROWS = 9;
  const COLS = 6;

  for (let iz = 0; iz < ROWS; iz++) {
    const zBase = -4 - iz * CELL_D;
    const crossStreet = iz % 4 === 3;
    for (let ix = -COLS; ix <= COLS; ix++) {
      if (ix === 0) continue; // the avenue
      if (crossStreet && Math.abs(ix) <= 2) continue; // cross street
      if (rnd() < 0.17) continue; // plazas / gaps

      const x = ix * CELL_W + (rnd() - 0.5) * 3.2;
      const z = zBase + (rnd() - 0.5) * 4.5;
      const center = 1 - Math.min(1, Math.abs(x) / 95);

      let h = 4.5 + Math.pow(rnd(), 1.8) * 16;
      h *= 0.74 + center * 0.46;
      if (rnd() < 0.06) h *= 1.38; // landmark tower
      h = Math.max(4, Math.min(33, h));

      const w = 7 + rnd() * 5.5;
      const d = 9 + rnd() * 7;

      buildings.push({
        x,
        z,
        w,
        d,
        h,
        tone: 0.18 + rnd() * 0.82,
        winCols: Math.max(3, Math.round(w / 1.9)),
        winRows: Math.max(3, Math.round(h / 3.1)),
        seed: (rnd() * 1e9) | 0,
        column: rnd() < 0.22,
        beacon: h > 26 && rnd() < 0.5,
        far: false,
      });
    }
  }

  // Far skyline: a smooth ridge that closes the view down the avenue.
  const FAR_COUNT = 30;
  for (let i = 0; i < FAR_COUNT; i++) {
    const t = i / (FAR_COUNT - 1);
    const x = -118 + t * 236 + (rnd() - 0.5) * 4;
    const z = -212 - rnd() * 24;
    let h = 9 + Math.sin(t * Math.PI) * 15 + Math.sin(t * 7.3 + 1.1) * 3.4 + rnd() * 3.5;
    if (i === 8 || i === 21) h *= 1.5;
    buildings.push({
      x,
      z,
      w: 8 + rnd() * 7,
      d: 10 + rnd() * 6,
      h: Math.max(6, h),
      tone: 0.2 + rnd() * 0.6,
      winCols: 0,
      winRows: 0,
      seed: (rnd() * 1e9) | 0,
      column: false,
      beacon: false,
      far: true,
    });
  }

  // Network links between nearby rooftops.
  const links: Link[] = [];
  const near = buildings.filter((b) => !b.far);
  for (let i = 0; i < near.length; i++) {
    let made = 0;
    for (let j = i + 1; j < near.length && made < 2; j++) {
      const a = near[i];
      const b = near[j];
      const dx = a.x - b.x;
      const dz = a.z - b.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 26 || dist < 6) continue;
      if (Math.abs(a.h - b.h) > 14) continue;
      if (rnd() < 0.55) continue;
      links.push({
        a: buildings.indexOf(a),
        b: buildings.indexOf(b),
        phase: rnd() * Math.PI * 2,
      });
      made++;
    }
  }

  // Abstract market line behind the skyline: smooth, monotone growth series.
  const line: { x: number; y: number; z: number }[] = [];
  const LINE_N = 26;
  for (let i = 0; i < LINE_N; i++) {
    const t = i / (LINE_N - 1);
    line.push({
      x: -124 + t * 248,
      y: 42 + t * 26 + Math.sin(t * 6.1) * 3.4 + Math.sin(t * 13.7) * 1.5,
      z: -278,
    });
  }

  // Ambient data motes.
  const particles: Particle[] = [];
  for (let i = 0; i < 150; i++) {
    particles.push({
      x: (rnd() - 0.5) * 170,
      y: 2 + rnd() * 58,
      z: 24 - rnd() * 250,
      vx: (rnd() - 0.5) * 0.5,
      vy: 0.15 + rnd() * 0.5,
      size: 0.6 + rnd() * 1.6,
      phase: rnd() * Math.PI * 2,
    });
  }

  return { buildings, links, line, particles };
}
