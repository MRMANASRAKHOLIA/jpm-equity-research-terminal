import type { DialogueNode, DialogueTree, DialogueCondition, BackgroundId, SkillId, ClockState } from "@/game/types";
import { CHARACTER_MAP } from "@/game/data/characters";
import { CAST1_TREES } from "./cast1";
import { CAST2_TREES } from "./cast2";
import { CAST3_TREES } from "./cast3";

const ALL_TREES: DialogueTree[] = [...CAST1_TREES, ...CAST2_TREES, ...CAST3_TREES];

export const DIALOGUES: Record<string, DialogueTree> = Object.fromEntries(
  ALL_TREES.map((t) => [t.npc, t])
);

export function getDialogueTree(npcId: string): DialogueTree | undefined {
  return DIALOGUES[npcId];
}

export function getDialogueNode(npcId: string, nodeId: string): DialogueNode | undefined {
  const tree = DIALOGUES[npcId];
  if (!tree) return undefined;
  return tree.nodes[nodeId];
}

export interface ConditionContext {
  flags: Record<string, boolean | number | string>;
  decisions: Record<string, string>;
  clock: ClockState;
  level: number;
  chapter: number;
  skills: Record<SkillId, number>;
  background: BackgroundId;
  missions: { active: Record<string, unknown>; completed: string[] };
  inventory: Record<string, number>;
  relationship?: { friendship: number; trust: number; respect: number; rivalry: number };
  flag?: string;
  flagValue?: boolean | number | string;
}

export function timeOfDay(clock: ClockState): "morning" | "work" | "evening" | "night" {
  const h = Math.floor(clock.minutes / 60);
  if (h >= 5 && h < 9) return "morning";
  if (h >= 9 && h < 18) return "work";
  if (h >= 18 && h < 22) return "evening";
  return "night";
}

/** Evaluate a dialogue choice condition against the current game state. */
export function checkCondition(cond: DialogueCondition | undefined, ctx: ConditionContext): boolean {
  if (!cond) return true;
  const flagKey = cond.flag ?? ctx.flag;
  if (flagKey !== undefined) {
    const wanted = cond.flagValue ?? ctx.flagValue ?? true;
    if (ctx.flags[flagKey] !== wanted) return false;
  }
  if (cond.minFriendship !== undefined && (ctx.relationship?.friendship ?? 0) < cond.minFriendship) return false;
  if (cond.minTrust !== undefined && (ctx.relationship?.trust ?? 0) < cond.minTrust) return false;
  if (cond.minRespect !== undefined && (ctx.relationship?.respect ?? 0) < cond.minRespect) return false;
  if (cond.minRivalry !== undefined && (ctx.relationship?.rivalry ?? 0) < cond.minRivalry) return false;
  if (cond.minLevel !== undefined && ctx.level < cond.minLevel) return false;
  if (cond.skill && (ctx.skills[cond.skill.id] ?? 0) < cond.skill.level) return false;
  if (cond.chapter !== undefined && ctx.chapter < cond.chapter) return false;
  if (cond.missionActive && !(cond.missionActive in ctx.missions.active)) return false;
  if (cond.missionComplete && !ctx.missions.completed.includes(cond.missionComplete)) return false;
  if (cond.hasItem && (ctx.inventory[cond.hasItem] ?? 0) <= 0) return false;
  if (cond.background && ctx.background !== cond.background) return false;
  if (cond.timeOfDay && timeOfDay(ctx.clock) !== cond.timeOfDay) return false;
  return true;
}

export function speakerName(speaker: string, playerName: string): string {
  if (speaker === "player") return playerName;
  if (speaker === "narrator") return "";
  return CHARACTER_MAP[speaker]?.name ?? speaker;
}

export function speakerRole(speaker: string, backgroundName: string): string {
  if (speaker === "player") return `Analyst · ${backgroundName}`;
  if (speaker === "narrator") return "";
  return CHARACTER_MAP[speaker]?.profession ?? "";
}

export { CAST1_TREES, CAST2_TREES, CAST3_TREES };
