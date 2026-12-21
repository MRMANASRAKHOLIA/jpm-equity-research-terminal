import type { ActivityId, SceneId } from "@/game/types";

/** Live NPC transform registry, updated by NPCManager every frame. */
export interface NpcPosition {
  id: string;
  x: number;
  z: number;
  scene: SceneId;
  activity: ActivityId | "idle";
}

export const npcPositions: NpcPosition[] = [];
