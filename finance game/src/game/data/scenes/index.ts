import type { SceneDef, SceneId, Vec3 } from "@/game/types";
import { CITY_SCENE } from "./city";
import { HQ_EXEC, HQ_LOBBY, HQ_OFFICE } from "./hq";
import {
  APARTMENT,
  BANK,
  CAFE,
  CONFERENCE,
  MALL,
  RESTAURANT,
  SCHOOL,
  STARTUP,
} from "./venues";

export { CITY_BUILDINGS } from "./city";

export const SCENES: Record<SceneId, SceneDef> = {
  city: CITY_SCENE,
  hq_lobby: HQ_LOBBY,
  hq_office: HQ_OFFICE,
  hq_exec: HQ_EXEC,
  apartment: APARTMENT,
  cafe: CAFE,
  bank: BANK,
  startup: STARTUP,
  school: SCHOOL,
  conference: CONFERENCE,
  mall: MALL,
  restaurant: RESTAURANT,
};

export const SCENE_LIST = Object.values(SCENES);

export function getScene(id: SceneId): SceneDef {
  return SCENES[id] ?? CITY_SCENE;
}

export function getSpawn(scene: SceneId, spawn: string): { position: Vec3; rotation: number } {
  const def = getScene(scene);
  return def.spawns[spawn] ?? def.spawns.entry ?? def.spawns.default ?? { position: [0, 0, 0], rotation: 0 };
}

export function getSceneLabel(id: SceneId): string {
  return getScene(id).name;
}

export const BUILDING_LABELS: Record<string, string> = {
  hq: "Meridian Capital HQ",
  apartment: "Riverside Residences",
  cafe: "Brew & Ledger",
  school: "Ashford Business School",
  restaurant: "Osteria Nove",
  startup: "Launchpad Hub",
  conference: "Conference Centre",
  bank: "Northbridge Bank",
  mall: "The Exchange",
};
