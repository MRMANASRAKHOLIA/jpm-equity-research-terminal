import type { ColliderDef, SceneDef } from "@/game/types";

export const PLAYER_RADIUS = 0.42;
export const NPC_RADIUS = 0.4;

export function colliderBounds(c: ColliderDef): { minX: number; maxX: number; minZ: number; maxZ: number } {
  return {
    minX: c.position[0] - c.size[0] / 2,
    maxX: c.position[0] + c.size[0] / 2,
    minZ: c.position[2] - c.size[2] / 2,
    maxZ: c.position[2] + c.size[2] / 2,
  };
}

export function pointHitsCollider(x: number, z: number, radius: number, c: ColliderDef): boolean {
  const b = colliderBounds(c);
  const cx = Math.max(b.minX, Math.min(x, b.maxX));
  const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
  const dx = x - cx;
  const dz = z - cz;
  return dx * dx + dz * dz < radius * radius;
}

export function collidesAt(scene: SceneDef, x: number, z: number, radius: number, includeNpcBlocking = false): boolean {
  const { bounds } = scene;
  if (x - radius < bounds.minX || x + radius > bounds.maxX || z - radius < bounds.minZ || z + radius > bounds.maxZ) {
    return true;
  }
  for (const c of scene.colliders) {
    if (includeNpcBlocking && c.blocksNpc === false) continue;
    if (pointHitsCollider(x, z, radius, c)) return true;
  }
  return false;
}

/**
 * Slide-resolve a movement from (x,z) by (dx,dz) against scene colliders.
 * Axis-separated resolution gives a natural wall slide without tunnelling.
 */
export function resolveMovement(
  scene: SceneDef,
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius = PLAYER_RADIUS
): { x: number; z: number } {
  const maxStep = radius * 0.8;
  const dist = Math.hypot(dx, dz);
  const steps = Math.max(1, Math.ceil(dist / maxStep));
  const sx = dx / steps;
  const sz = dz / steps;
  let px = x;
  let pz = z;
  for (let i = 0; i < steps; i++) {
    // X axis
    if (!collidesAt(scene, px + sx, pz, radius)) {
      px += sx;
    } else if (sx !== 0) {
      // attempt small nudge around corners
      const nudge = Math.sign(sx) * 0.02;
      if (!collidesAt(scene, px + sx * 0.3, pz + nudge, radius) && !collidesAt(scene, px, pz + nudge, radius)) {
        px += sx * 0.3;
        pz += nudge;
      }
    }
    // Z axis
    if (!collidesAt(scene, px, pz + sz, radius)) {
      pz += sz;
    } else if (sz !== 0) {
      const nudge = Math.sign(sz) * 0.02;
      if (!collidesAt(scene, px + nudge, pz + sz * 0.3, radius) && !collidesAt(scene, px + nudge, pz, radius)) {
        pz += sz * 0.3;
        px += nudge;
      }
    }
  }
  return { x: px, z: pz };
}

/** Nearest free point to (x,z) for spawning / anchoring. */
export function nearestFree(scene: SceneDef, x: number, z: number, radius = PLAYER_RADIUS): { x: number; z: number } {
  if (!collidesAt(scene, x, z, radius)) return { x, z };
  for (let ring = 1; ring <= 10; ring++) {
    const step = ring * 0.6;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const nx = x + Math.cos(a) * step;
      const nz = z + Math.sin(a) * step;
      if (!collidesAt(scene, nx, nz, radius)) return { x: nx, z: nz };
    }
  }
  return { x, z };
}

/** Distance from point to collider box (0 if inside). */
export function distanceToCollider(x: number, z: number, c: ColliderDef): number {
  const b = colliderBounds(c);
  const cx = Math.max(b.minX, Math.min(x, b.maxX));
  const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
  return Math.hypot(x - cx, z - cz);
}
