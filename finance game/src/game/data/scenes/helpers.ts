import type {
  ColliderDef,
  InteractableDef,
  SceneDef,
  SceneId,
  ScenePropDef,
  Vec3,
} from "@/game/types";

export type DoorGap = {
  side: "north" | "south" | "east" | "west";
  center: number;
  width: number;
};

export const WALL_H = 3.4;
export const WALL_T = 0.36;

const wallCollider = (position: Vec3, size: Vec3): ColliderDef => ({
  position,
  size,
  kind: "wall",
});

/** Build four walls around a rectangular room, leaving gaps for doors. */
export function roomWalls(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  gaps: DoorGap[] = []
): ColliderDef[] {
  const out: ColliderDef[] = [];
  const sides: DoorGap["side"][] = ["north", "south", "west", "east"];

  for (const side of sides) {
    const horizontal = side === "north" || side === "south";
    const fixed = side === "north" ? minZ : side === "south" ? maxZ : side === "west" ? minX : maxX;
    const start = horizontal ? minX : minZ;
    const end = horizontal ? maxX : maxZ;
    const sideGaps = gaps
      .filter((g) => g.side === side)
      .map((g) => [g.center - g.width / 2, g.center + g.width / 2] as [number, number])
      .sort((a, b) => a[0] - b[0]);

    let cursor = start;
    const segments: [number, number][] = [];
    for (const [g0, g1] of sideGaps) {
      if (g0 > cursor) segments.push([cursor, g0]);
      cursor = Math.max(cursor, g1);
    }
    if (cursor < end) segments.push([cursor, end]);

    for (const [s0, s1] of segments) {
      const len = s1 - s0;
      if (len <= 0.01) continue;
      const center = (s0 + s1) / 2;
      if (horizontal) {
        out.push(
          wallCollider(
            [center, WALL_H / 2, fixed],
            [len, WALL_H, WALL_T]
          )
        );
      } else {
        out.push(
          wallCollider(
            [fixed, WALL_H / 2, center],
            [WALL_T, WALL_H, len]
          )
        );
      }
    }
  }
  return out;
}

export function furnitureCollider(
  position: Vec3,
  size: Vec3,
  id?: string
): ColliderDef {
  return { position, size, kind: "furniture", id };
}

export function deskSet(
  id: string,
  x: number,
  z: number,
  rotation = 0,
  color = "#2a3240"
): { props: ScenePropDef[]; colliders: ColliderDef[] } {
  return {
    props: [
      { id: `${id}_desk`, type: "desk", position: [x, 0, z], rotation, color },
      { id: `${id}_chair`, type: "chair", position: [x, 0, z + 1.15], rotation: rotation + Math.PI, color: "#1a1e26" },
    ],
    colliders: [
      furnitureCollider([x, 0.38, z], [2.6, 0.76, 1.25], `${id}_desk`),
      furnitureCollider([x, 0.4, z + 1.15], [0.7, 0.8, 0.7], `${id}_chair`),
    ],
  };
}

export function doorInteractable(
  id: string,
  scene: SceneId,
  position: Vec3,
  targetScene: SceneId,
  targetSpawn: string,
  label: string,
  rotation = 0
): InteractableDef {
  return {
    id,
    kind: "door",
    label,
    hint: "Enter",
    position,
    rotation,
    radius: 2.1,
    scene,
    targetScene,
    targetSpawn,
    visual: "door",
    icon: "door-open",
  };
}

export const pointLight = (
  position: Vec3,
  intensity: number,
  color = "#ffd9a0",
  distance = 12
) => ({ position, intensity, color, distance });

export function defineScene(s: SceneDef): SceneDef {
  return s;
}

export const INTERIOR_FLOOR = "#191d25";
export const INTERIOR_WALL = "#232a36";
