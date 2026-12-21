import { create } from "zustand";
import type {
  ActiveMission,
  Appearance,
  BackgroundId,
  CareerRank,
  ClockState,
  EffectOp,
  EconomyState,
  GameSave,
  GameSettings,
  HousingState,
  InventoryState,
  MissionDef,
  MissionLog,
  MissionObjective,
  MissionRewards,
  PlayerState,
  RelationshipMetrics,
  RelationshipState,
  SceneId,
  SkillId,
  SocialActionId,
  SocialActionResult,
  Vec3,
} from "@/game/types";
import { ALL_NPC_IDS, BACKGROUND_MAP, CHARACTER_MAP } from "@/game/data/characters";
import { CHAPTER_MAP, CHAPTERS } from "@/game/data/chapters";
import { MISSIONS, MISSION_MAP } from "@/game/data/missions";
import { CINEMATICS } from "@/game/data/cinematics";
import { useWeather } from "@/game/systems/weather";
import { ITEM_MAP } from "@/game/data/items";
import { FINANCE_TASK_MAP } from "@/game/data/finance";
import { RANDOM_EVENTS, SIDE_QUEST_TEMPLATES } from "@/game/data/events";
import { SCENES, getScene, getSpawn } from "@/game/data/scenes";
import { checkCondition, getDialogueTree, type ConditionContext } from "@/game/data/dialogues";
import {
  COLLABORATE_LINES,
  DISAGREE_WIN_LINES,
  HELP_LINES,
  NEGOTIATE_WIN_LINES,
  disagreeFailLine,
  negotiateFailLine,
} from "@/game/data/social";
import { audio } from "@/game/systems/audio";
import { dayOfWeek, isWeekend } from "@/game/systems/clock";
import { useUI, HUB_NODE } from "./uiStore";

// ---------------------------------------------------------------------------
// Progression constants
// ---------------------------------------------------------------------------

export const RANKS: CareerRank[] = [
  "Analyst",
  "Associate",
  "Senior Analyst",
  "Manager",
  "Director",
  "Vice President",
  "Managing Director",
];

export const RANK_SALARIES = [900000, 1300000, 1800000, 2600000, 3600000, 5000000, 7500000];

export function xpForLevel(level: number): number {
  return 350 + (level - 1) * 230;
}

export function rankIndexForLevel(level: number): number {
  return Math.min(RANKS.length - 1, Math.floor((level - 1) / 2));
}

export function rankName(level: number): CareerRank {
  return RANKS[rankIndexForLevel(level)];
}

export interface HousingTier {
  id: "studio" | "midtown" | "penthouse";
  name: string;
  description: string;
  rentPerDay: number;
  comfort: number;
  cost: number;
  scenesLabel: string;
}

export const HOUSING_TIERS: HousingTier[] = [
  {
    id: "studio",
    name: "Riverside Studio",
    description: "Compact, warm, and eleven minutes from the office if you walk fast.",
    rentPerDay: 900,
    comfort: 1,
    cost: 0,
    scenesLabel: "Riverside Residences · Studio 4B",
  },
  {
    id: "midtown",
    name: "Midtown Loft",
    description: "Floor-to-ceiling windows and a kitchen you might actually cook in.",
    rentPerDay: 2200,
    comfort: 2,
    cost: 60000,
    scenesLabel: "Midtown Loft · Unit 12A",
  },
  {
    id: "penthouse",
    name: "Skyline Penthouse",
    description: "The top floor of Riverside Residences. The city hums below your coffee.",
    rentPerDay: 5000,
    comfort: 3,
    cost: 250000,
    scenesLabel: "Riverside Residences · Penthouse",
  },
];

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  musicVolume: 0.45,
  sfxVolume: 0.7,
  ambienceVolume: 0.7,
  voiceVolume: 0.8,
  muted: false,
  subtitles: true,
  quality: "high",
  shadowQuality: "medium",
  textureQuality: "high",
  antiAliasing: true,
  viewDistance: 1,
  ambientEffects: true,
  weatherEnabled: true,
  sensitivity: 1,
  invertY: false,
  showFps: false,
  cameraShake: true,
};

/** Recommended sub-settings per graphics preset (used when switching presets). */
export const QUALITY_PRESETS: Record<
  GameSettings["quality"],
  Pick<GameSettings, "shadowQuality" | "textureQuality" | "antiAliasing" | "viewDistance" | "ambientEffects">
> = {
  low: { shadowQuality: "off", textureQuality: "low", antiAliasing: false, viewDistance: 0.72, ambientEffects: false },
  medium: { shadowQuality: "low", textureQuality: "medium", antiAliasing: true, viewDistance: 0.9, ambientEffects: true },
  high: { shadowQuality: "medium", textureQuality: "high", antiAliasing: true, viewDistance: 1, ambientEffects: true },
  ultra: { shadowQuality: "high", textureQuality: "high", antiAliasing: true, viewDistance: 1.25, ambientEffects: true },
};

const SCENE_XP: Record<SceneId, number> = {
  city: 0,
  hq_lobby: 40,
  hq_office: 60,
  hq_exec: 120,
  apartment: 20,
  cafe: 50,
  bank: 60,
  startup: 70,
  school: 50,
  conference: 60,
  mall: 50,
  restaurant: 60,
};

const MYSTERY_FALLBACKS: Record<string, string> = {
  arjun: "boardroom",
  riya: "finance_desk",
  kabir: "analyst_desk",
  ananya: "reception",
  vikram: "manager_desk",
  meera: "lounge",
  rahul: "marketing_desk",
  priya: "finance_desk_2",
  dev: "tech_desk",
  sneha: "comms_desk",
  aditya: "lounge",
  neha: "reception",
  karan: "exec_desk",
  sanjay: "boardroom",
  ishita: "hub_desk",
};

// ---------------------------------------------------------------------------
// State shape
// ---------------------------------------------------------------------------

export interface GameState {
  started: boolean;
  slot: number;
  player: PlayerState;
  clock: ClockState;
  scene: SceneId;
  spawn: string;
  sceneVersion: number;
  relationships: Record<string, RelationshipState>;
  missions: MissionLog;
  inventory: InventoryState;
  economy: EconomyState;
  housing: HousingState;
  xp: number;
  careerLevel: number;
  reputation: number;
  skillPoints: number;
  flags: Record<string, boolean | number | string>;
  discovered: SceneId[];
  notificationsSeen: string[];
  settings: GameSettings;
  playSeconds: number;
  financeCompleted: Record<string, boolean>;
  lastEventDay: number;
  visitedScenes: Partial<Record<SceneId, number>>;

  // ------------------------------ lifecycle ------------------------------
  setSettings: (patch: Partial<GameSettings>) => void;
  startNewGame: (
    slot: number,
    opts: { name: string; background: BackgroundId; appearance: Appearance }
  ) => void;
  continueGame: (save: GameSave) => void;
  quitToMenu: () => void;
  buildSave: () => GameSave;

  // ------------------------------ simulation -----------------------------
  tick: (dt: number) => void;
  enterScene: (scene: SceneId, spawn: string, opts?: { silent?: boolean }) => void;
  checkLocation: (scene: SceneId, x: number, z: number) => void;
  sleep: () => void;
  fastTravel: (scene: SceneId, spawn: string) => void;

  // ------------------------------ missions -------------------------------
  acceptMission: (id: string) => void;
  completeObjective: (missionId: string, objectiveId: string) => void;
  currentObjective: (missionId: string) => { objective: MissionObjective; done: boolean } | null;
  getMissionDef: (id: string) => MissionDef | undefined;
  startSideQuest: (templateId?: string) => void;
  refreshMissions: () => void;

  // ------------------------------ dialogue -------------------------------
  talkToNpc: (npcId: string) => void;
  finishDialogue: () => void;
  catchUp: (npcId: string) => string | null;
  socialAction: (npcId: string, action: SocialActionId) => SocialActionResult | null;
  applyEffects: (ops: EffectOp[]) => void;
  conditionContext: (npcId?: string) => ConditionContext;

  // ------------------------------ finance --------------------------------
  completeFinance: (taskId: string, success: boolean, correct: number, total: number) => { xp: number; money: number };

  // ------------------------------ events ---------------------------------
  triggerRandomEvent: () => void;
  resolveEvent: (eventId: string, choiceId: string) => string;

  // ------------------------------ inventory ------------------------------
  addItem: (id: string, qty?: number) => void;
  buyItem: (id: string) => boolean;
  useItem: (id: string) => boolean;
  sellItem: (id: string) => boolean;
  equipItem: (id: string) => void;
  setOutfitMode: (mode: "formal" | "casual") => void;
  collectItem: (id: string) => void;
  moveApartment: (tier: HousingTier["id"]) => boolean;
  spendSkillPoint: (skill: SkillId) => boolean;
  bankTransaction: (kind: "deposit" | "withdraw", amount: number) => boolean;

  // ------------------------------ cinematics -----------------------------
  resolveBoardVote: () => { approved: boolean; forVotes: number; againstVotes: number; ending: string; note: string };
  onCinematicEnd: (id: string) => void;
}

type Draft = GameState;

function cloneForWrite(s: GameState): Draft {
  return {
    ...s,
    player: { ...s.player, skills: { ...s.player.skills } },
    clock: { ...s.clock },
    relationships: { ...s.relationships },
    missions: {
      ...s.missions,
      active: { ...s.missions.active },
      completed: [...s.missions.completed],
      decisions: { ...s.missions.decisions },
      dynamicDefs: { ...s.missions.dynamicDefs },
    },
    inventory: {
      ...s.inventory,
      items: { ...s.inventory.items },
      equipped: { ...s.inventory.equipped },
      furniture: [...s.inventory.furniture],
      vehicles: [...s.inventory.vehicles],
      ownedOutfits: [...s.inventory.ownedOutfits],
    },
    economy: { ...s.economy },
    housing: { ...s.housing, upgrades: [...s.housing.upgrades] },
    flags: { ...s.flags },
    discovered: [...s.discovered],
    financeCompleted: { ...s.financeCompleted },
    visitedScenes: { ...s.visitedScenes },
  };
}

function defaultRelationships(background: BackgroundId): Record<string, RelationshipState> {
  const mods = BACKGROUND_MAP[background]?.relationshipMods ?? {};
  const out: Record<string, RelationshipState> = {};
  for (const id of ALL_NPC_IDS) {
    const c = CHARACTER_MAP[id];
    const base = { ...c.initial };
    const mod = mods[id];
    if (mod) {
      for (const k of Object.keys(mod) as (keyof RelationshipMetrics)[]) {
        base[k] = Math.max(-100, Math.min(100, base[k] + (mod[k] ?? 0)));
      }
    }
    out[id] = { ...base, memories: [], met: false, lastTalkDay: 0, talks: 0 };
  }
  return out;
}

function freshState(): Pick<
  GameState,
  | "player"
  | "clock"
  | "scene"
  | "spawn"
  | "relationships"
  | "missions"
  | "inventory"
  | "economy"
  | "housing"
  | "xp"
  | "careerLevel"
  | "reputation"
  | "skillPoints"
  | "flags"
  | "discovered"
  | "notificationsSeen"
  | "playSeconds"
  | "financeCompleted"
  | "lastEventDay"
  | "visitedScenes"
> {
  const bg = BACKGROUND_MAP.finance_prodigy;
  const baseAppearance: Appearance = CHARACTER_MAP.kabir.appearance;
  return {
    player: {
      name: "Analyst",
      background: "finance_prodigy",
      appearance: { ...baseAppearance, formal: { ...baseAppearance.formal }, casual: { ...baseAppearance.casual } },
      skills: { ...bg.startingSkills },
      energy: 100,
      maxEnergy: 100,
      stress: 0,
      outfitMode: "formal",
      rankIndex: 0,
      employeeId: "MC-0000",
    },
    clock: { day: 1, minutes: 480, paused: false, totalMinutesPlayed: 0 },
    scene: "apartment",
    spawn: "door",
    relationships: defaultRelationships("finance_prodigy"),
    missions: {
      active: {},
      completed: [],
      failed: [],
      chapter: 1,
      chapterStarted: false,
      decisions: {},
      dynamicDefs: {},
    },
    inventory: {
      items: { suit_charcoal: 1, shirt_white: 1, shoes_oxford: 1, casual_hoodie: 1, laptop_standard: 1 },
      equipped: { formal: { ...baseAppearance.formal }, casual: { ...baseAppearance.casual }, watch: null, glasses: null, accessory: null },
      furniture: [],
      vehicles: [],
      ownedOutfits: ["suit_charcoal", "shirt_white", "shoes_oxford", "casual_hoodie"],
    },
    economy: {
      money: bg.startingMoney,
      salaryAnnual: RANK_SALARIES[0],
      savings: 0,
      dailyExpenses: 0,
      lastPayday: 0,
      totalEarned: 0,
    },
    housing: { apartmentId: "studio", upgrades: [], rentPerDay: 900, comfort: 1 },
    xp: 0,
    careerLevel: 1,
    reputation: bg.startingReputation,
    skillPoints: 0,
    flags: {},
    discovered: [],
    notificationsSeen: [],
    playSeconds: 0,
    financeCompleted: {},
    lastEventDay: 0,
    visitedScenes: {},
  };
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

// ---------------------------------------------------------------------------
// Draft mutation helpers
// ---------------------------------------------------------------------------

function draftNotify(title: string, body?: string, tone: "info" | "success" | "warning" | "relationship" | "money" = "info", icon?: string) {
  useUI.getState().pushNotification(title, body, tone, icon);
}

function draftGrantXP(w: Draft, amount: number) {
  if (amount <= 0) return;
  w.xp += Math.round(amount);
  let leveled = false;
  let guard = 0;
  while (w.xp >= xpForLevel(w.careerLevel) && guard++ < 50) {
    w.xp -= xpForLevel(w.careerLevel);
    const prevRank = rankIndexForLevel(w.careerLevel);
    w.careerLevel += 1;
    w.skillPoints += 1;
    const newRank = rankIndexForLevel(w.careerLevel);
    leveled = true;
    if (newRank !== prevRank) {
      w.player.rankIndex = newRank;
      w.economy.salaryAnnual = RANK_SALARIES[newRank];
      w.player.employeeId = w.player.employeeId; // unchanged
      draftNotify(`Promoted to ${RANKS[newRank]}`, `Base salary is now ₹${(RANK_SALARIES[newRank] / 100000).toFixed(0)} lakh per year.`, "success", "trending-up");
    }
  }
  if (leveled) {
    useUI.setState({ levelUp: { level: w.careerLevel, rank: rankName(w.careerLevel) } });
    audio.missionComplete();
  }
}

function clampMetric(v: number): number {
  return Math.max(-100, Math.min(100, Math.round(v)));
}

function draftRel(w: Draft, npc: string, delta: Partial<RelationshipMetrics>) {
  const rel = w.relationships[npc];
  if (!rel) return;
  const mult = w.player.background === "self_made" ? 1.15 : 1;
  const next = { ...rel };
  for (const k of Object.keys(delta) as (keyof RelationshipMetrics)[]) {
    const d = delta[k] ?? 0;
    const adj = d > 0 ? Math.round(d * mult) : d;
    next[k] = clampMetric(next[k] + adj);
  }
  next.met = true;
  w.relationships[npc] = next;
}

function draftMemory(w: Draft, npc: string, summary: string, sentiment: "positive" | "negative" | "neutral", weight = 1) {
  const rel = w.relationships[npc];
  if (!rel) return;
  const entry = {
    id: `mem_${npc}_${w.clock.day}_${hashStr(summary) % 100000}`,
    day: w.clock.day,
    summary,
    sentiment,
    weight,
  };
  w.relationships[npc] = { ...rel, memories: [entry, ...rel.memories].slice(0, 30), met: true };
}

function formatRelChanges(before: RelationshipState, after: RelationshipState, xp: number): string {
  const parts: string[] = [];
  const defs: [keyof RelationshipMetrics, string][] = [
    ["friendship", "Friendship"],
    ["trust", "Trust"],
    ["respect", "Respect"],
    ["rivalry", "Rivalry"],
    ["influence", "Influence"],
  ];
  for (const [key, label] of defs) {
    const diff = after[key] - before[key];
    if (diff !== 0) parts.push(`${label} ${diff > 0 ? "+" : ""}${diff}`);
  }
  if (xp > 0) parts.push(`+${xp} XP`);
  return parts.join(" · ");
}

function draftAddItem(w: Draft, id: string, qty = 1) {
  if (!ITEM_MAP[id]) return;
  w.inventory = { ...w.inventory, items: { ...w.inventory.items, [id]: (w.inventory.items[id] ?? 0) + qty } };
}

function getMissionDefFrom(w: Pick<GameState, "missions">, id: string): MissionDef | undefined {
  return MISSION_MAP[id] ?? w.missions.dynamicDefs[id];
}

function draftCurrentObjective(w: Pick<GameState, "missions">, missionId: string): { objective: MissionObjective; done: boolean } | null {
  const active = w.missions.active[missionId];
  const def = getMissionDefFrom(w, missionId);
  if (!active || !def) return null;
  for (const obj of def.objectives) {
    if (obj.optional) continue;
    if (!active.objectives[obj.id]?.done) return { objective: obj, done: false };
  }
  return null;
}

function draftRefreshMissions(w: Draft) {
  const ordered = [...MISSIONS].sort((a, b) => a.chapter - b.chapter);
  for (const def of ordered) {
    if (w.missions.completed.includes(def.id) || w.missions.active[def.id]) continue;
    if (def.chapter > w.missions.chapter) continue;
    const reqs = def.requires ?? [];
    if (!reqs.every((r) => w.missions.completed.includes(r))) continue;
    // side missions of much earlier chapters expire quietly after 2 chapters
    if (def.type === "side" && def.chapter < w.missions.chapter - 1) continue;
    w.missions.active[def.id] = {
      id: def.id,
      startedDay: w.clock.day,
      objectives: Object.fromEntries(def.objectives.map((o) => [o.id, { done: false, count: 0 }])),
    };
    if (def.type === "main") {
      useUI.getState().queueMissionBrief(def.id);
    } else {
      draftNotify(`New side mission: ${def.title}`, `From ${CHARACTER_MAP[def.giver]?.name ?? def.giver} · check your journal (J).`, "info", "compass");
    }
  }
}

function draftApplyRewards(w: Draft, rewards: MissionRewards, label: string) {
  if (rewards.money) {
    w.economy.money += rewards.money;
    w.economy.totalEarned += rewards.money;
    draftNotify(`+₹${rewards.money.toLocaleString("en-IN")}`, label, "money", "wallet");
  }
  if (rewards.reputation) w.reputation = Math.max(0, w.reputation + rewards.reputation);
  if (rewards.skillPoints) w.skillPoints += rewards.skillPoints;
  if (rewards.energy) w.player.energy = Math.min(w.player.maxEnergy, w.player.energy + rewards.energy);
  if (rewards.items) for (const id of rewards.items) draftAddItem(w, id);
  if (rewards.relationships) {
    for (const [npc, delta] of Object.entries(rewards.relationships)) {
      if (delta) draftRel(w, npc, delta);
    }
  }
  if (rewards.xp) draftGrantXP(w, rewards.xp);
}

function draftCompleteMission(w: Draft, missionId: string) {
  const active = w.missions.active[missionId];
  const def = getMissionDefFrom(w, missionId);
  if (!active || !def) return;
  // remove active, add completed
  const activeCopy = { ...w.missions.active };
  delete activeCopy[missionId];
  w.missions = { ...w.missions, active: activeCopy, completed: [...w.missions.completed, missionId] };
  w.flags[`completed_${missionId}`] = true;
  draftApplyRewards(w, def.rewards, def.title);
  audio.missionComplete();
  useUI.getState().queueMissionComplete(missionId);
  draftNotify(`Mission complete: ${def.title}`, def.type === "dynamic" ? "Side request fulfilled." : "Check your journal for what's next.", "success", "check");
  draftCheckChapter(w);
}

function draftCompleteObjective(w: Draft, missionId: string, objectiveId: string) {
  const active = w.missions.active[missionId];
  const def = getMissionDefFrom(w, missionId);
  if (!active || !def) return;
  const objDef = def.objectives.find((o) => o.id === objectiveId);
  if (!objDef) return;
  const state = active.objectives[objectiveId];
  if (state?.done) return;
  // required objectives must be done in order
  if (!objDef.optional) {
    const current = draftCurrentObjective(w, missionId);
    if (!current || current.objective.id !== objectiveId) return;
  }
  const updatedActive: ActiveMission = {
    ...active,
    objectives: { ...active.objectives, [objectiveId]: { done: true, count: 1 } },
  };
  w.missions = { ...w.missions, active: { ...w.missions.active, [missionId]: updatedActive } };
  if (objDef.optional) {
    draftGrantXP(w, 25);
    w.economy.money += 500;
    draftNotify("Optional objective complete", `${objDef.text} · +25 XP, +₹500`, "info", "check");
  }
  const reqs = def.objectives.filter((o) => !o.optional);
  const allDone = reqs.every((o) => updatedActive.objectives[o.id]?.done);
  if (allDone) {
    draftCompleteMission(w, missionId);
  }
}

function pickEnding(w: Draft): string {
  const f = w.flags;
  if (f.board_vote_yes !== true) return "fall";
  const style = w.missions.decisions.ch7_style;
  const atlas = w.missions.decisions.ch6_atlas;
  if (atlas === "hardball" && style !== "collaborate" && w.missions.decisions.ch7_offer !== "decline") return "dealmaker";
  if (style === "merit" || w.missions.decisions.ch7_offer === "decline" || f.vikram_backs_you === true) return "operator";
  if (w.missions.decisions.ch5_truth === "transparent" || w.reputation >= 55) return "honest";
  return "operator";
}

function draftCheckChapter(w: Draft) {
  const ch = CHAPTER_MAP[w.missions.chapter];
  if (!ch) return;
  const allMainDone = ch.mainMissions.every((m) => w.missions.completed.includes(m));
  if (!allMainDone) return;
  if (w.missions.chapter >= 8) {
    // legacy finished → roll ending
    if (!w.flags.ending_played) {
      const ending = pickEnding(w);
      w.flags.ending = ending;
      w.flags.ending_played = true;
      w.missions.chapterStarted = true;
      const cine = `ending_${ending}`;
      if (CINEMATICS[cine]) {
        window.setTimeout(() => useUI.getState().startCinematic(cine), 900);
      }
    }
    return;
  }
  // advance chapter
  const next = w.missions.chapter + 1;
  const prevStarted = w.missions.chapterStarted;
  w.missions = { ...w.missions, chapter: next, chapterStarted: false };
  const nextCh = CHAPTER_MAP[next];
  if (nextCh) {
    draftApplyRewards(w, nextCh.rewards, `${nextCh.title} — chapter bonus`);
    draftRefreshMissions(w);
    if (nextCh.openingCinematic) {
      window.setTimeout(() => {
        useUI.getState().startCinematic(nextCh.openingCinematic!);
      }, 1100);
    } else {
      w.missions = { ...w.missions, chapterStarted: true };
    }
  }
  void prevStarted;
}

function draftApplyEffects(w: Draft, ops: EffectOp[]) {
  for (const op of ops) {
    switch (op.type) {
      case "relationship":
        draftRel(w, op.npc, op.delta);
        break;
      case "flag":
        w.flags[op.key] = op.value;
        break;
      case "xp":
        draftGrantXP(w, op.amount);
        break;
      case "money":
        w.economy.money += op.amount;
        if (op.amount > 0) w.economy.totalEarned += op.amount;
        break;
      case "reputation":
        w.reputation = Math.max(0, Math.min(100, w.reputation + op.amount));
        break;
      case "item":
        draftAddItem(w, op.item, op.qty ?? 1);
        break;
      case "energy":
        w.player.energy = Math.max(0, Math.min(w.player.maxEnergy, w.player.energy + op.amount));
        break;
      case "memory":
        draftMemory(w, op.npc, op.summary, op.sentiment, op.weight ?? 1);
        break;
      case "decision":
        w.missions = { ...w.missions, decisions: { ...w.missions.decisions, [op.key]: op.value } };
        break;
      case "startMission":
        draftRefreshMissions(w);
        break;
      case "completeObjective": {
        for (const [mid, act] of Object.entries(w.missions.active)) {
          if (act.objectives[op.objective] && !act.objectives[op.objective].done) {
            draftCompleteObjective(w, mid, op.objective);
            break;
          }
        }
        break;
      }
      case "startDialogue":
        useUI.getState().openDialogue({ npcId: op.npc, nodeId: op.node });
        break;
      case "endDialogue":
        useUI.getState().clearDialogue();
        break;
      case "openPanel":
        useUI.getState().openPanel(op.panel as never, op.payload);
        break;
      case "cinematic":
        useUI.getState().startCinematic(op.cinematic);
        break;
    }
  }
}

function draftEnterScene(w: Draft, scene: SceneId, spawn: string, silent?: boolean) {
  const def = getScene(scene);
  const sp = def.spawns[spawn] ? getSpawn(scene, spawn) : { position: [0, 0, 0] as Vec3, rotation: 0 };
  w.scene = scene;
  w.spawn = spawn;
  w.sceneVersion = w.sceneVersion + 1;
  void sp;
  if (!w.discovered.includes(scene)) {
    w.discovered = [...w.discovered, scene];
    const xp = SCENE_XP[scene] ?? 30;
    if (xp > 0) draftGrantXP(w, xp);
    if (!silent) draftNotify(`Discovered: ${def.name}`, def.subtitle || def.name, "info", "map-pin");
  }
  w.visitedScenes = { ...w.visitedScenes, [scene]: (w.visitedScenes[scene] ?? 0) + 1 };
}

function rolloverDay(w: Draft) {
  const prevDay = w.clock.day;
  w.clock = { ...w.clock, day: prevDay + 1 };
  const prevDow = dayOfWeek(prevDay);
  // daily pay for weekdays worked
  if (prevDow < 5) {
    const wage = Math.round(w.economy.salaryAnnual / 260);
    w.economy.money += wage;
    w.economy.totalEarned += wage;
    draftNotify(`Salary credited: +₹${wage.toLocaleString("en-IN")}`, "Daily pay · Meridian Capital", "money", "wallet");
  }
  const rent = w.housing.rentPerDay;
  w.economy.money -= rent;
  if (w.economy.money < 0) w.economy.money = 0;
  // savings interest
  if (w.economy.savings > 0) {
    w.economy.savings = Math.round(w.economy.savings * 1.0002);
  }
  // energy restored partially overnight even if player didn't sleep
  w.player.energy = Math.min(w.player.maxEnergy, w.player.energy + 35);
  draftNotify(`Day ${w.clock.day}`, "A new day in Meridian District.", "info", "sun");
  // restore mission board availability — handled via flags
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

const base = freshState();

export const useGame = create<GameState>((set, get) => ({
  started: false,
  slot: 0,
  ...base,
  sceneVersion: 0,
  settings: DEFAULT_SETTINGS,

  setSettings: (patch) => {
    set((s) => {
      let next = { ...s.settings, ...patch };
      // switching the quality preset also applies its recommended sub-settings
      // unless those fields were explicitly overridden in the same call.
      if (patch.quality) {
        const preset = QUALITY_PRESETS[patch.quality];
        next = {
          ...next,
          shadowQuality: patch.shadowQuality ?? preset.shadowQuality,
          textureQuality: patch.textureQuality ?? preset.textureQuality,
          antiAliasing: patch.antiAliasing ?? preset.antiAliasing,
          viewDistance: patch.viewDistance ?? preset.viewDistance,
          ambientEffects: patch.ambientEffects ?? preset.ambientEffects,
        };
      }
      return { settings: next };
    });
    const st = get().settings;
    audio.setVolumes({
      master: st.masterVolume,
      music: st.musicVolume,
      sfx: st.sfxVolume,
      ambience: st.ambienceVolume,
      voice: st.voiceVolume,
    });
    audio.setMuted(st.muted);
    void useWeather;
  },

  startNewGame: (slot, { name, background, appearance }) => {
    const bg = BACKGROUND_MAP[background];
    const initial = freshState();
    const w = cloneForWrite({ ...get(), ...initial });
    w.player = {
      ...w.player,
      name: name.trim() || "Analyst",
      background,
      appearance: {
        ...appearance,
        formal: { ...appearance.formal },
        casual: { ...appearance.casual },
        outfitMode: "formal",
      },
      skills: { ...bg.startingSkills },
      outfitMode: "formal",
      employeeId: `MC-${String(1000 + Math.floor(Math.random() * 8999))}`,
    };
    w.relationships = defaultRelationships(background);
    w.economy = { ...w.economy, money: bg.startingMoney, salaryAnnual: RANK_SALARIES[0], totalEarned: 0 };
    w.reputation = bg.startingReputation;
    w.inventory = {
      ...w.inventory,
      equipped: { ...w.inventory.equipped, formal: { ...appearance.formal }, casual: { ...appearance.casual } },
    };
    w.clock = { day: 1, minutes: 450, paused: false, totalMinutesPlayed: 0 };
    w.scene = "apartment";
    w.spawn = "door";
    w.sceneVersion = get().sceneVersion + 1;
    w.flags = { new_game: true };
    w.xp = 0;
    w.careerLevel = 1;
    w.skillPoints = 0;
    w.financeCompleted = {};
    w.lastEventDay = 0;
    w.discovered = [];
    w.playSeconds = 0;
    draftRefreshMissions(w);
    set({ ...w, started: true, slot });
    const ui = useUI.getState();
    ui.setScreen("game");
    ui.startCinematic("ch1_open");
    audio.init();
    audio.setVolumes({
      master: get().settings.masterVolume,
      music: get().settings.musicVolume,
      sfx: get().settings.sfxVolume,
      ambience: get().settings.ambienceVolume,
      voice: get().settings.voiceVolume,
    });
    audio.setMuted(get().settings.muted);
  },

  continueGame: (save) => {
    const w = cloneForWrite({
      ...get(),
      ...save,
      settings: { ...DEFAULT_SETTINGS, ...save.settings },
      financeCompleted: get().financeCompleted ?? {},
      visitedScenes: {},
    } as GameState);
    // ensure all relationship entries exist
    for (const id of ALL_NPC_IDS) {
      if (!w.relationships[id]) {
        const c = CHARACTER_MAP[id];
        w.relationships[id] = { ...c.initial, memories: [], met: false, lastTalkDay: 0, talks: 0 };
      }
    }
    w.started = true;
    w.slot = save.slot;
    w.sceneVersion = (get().sceneVersion ?? 0) + 1;
    set(w);
    const ui = useUI.getState();
    ui.setScreen("game");
    ui.clearCinematic();
    audio.init();
    audio.setVolumes({
      master: w.settings.masterVolume,
      music: w.settings.musicVolume,
      sfx: w.settings.sfxVolume,
      ambience: w.settings.ambienceVolume,
      voice: w.settings.voiceVolume,
    });
    audio.setMuted(w.settings.muted);
    draftNotify("Welcome back", `Day ${w.clock.day} · ${getScene(w.scene).name}`, "info", "save");
  },

  quitToMenu: () => {
    set({ started: false });
    const ui = useUI.getState();
    ui.setScreen("menu");
    ui.clearCinematic();
    ui.clearDialogue();
    ui.closePanel();
    audio.setMusic("menu");
    audio.setAmbience(null);
  },

  buildSave: () => {
    const s = get();
    const save: GameSave = {
      version: 1,
      slot: s.slot || 1,
      savedAt: new Date().toISOString(),
      player: s.player,
      clock: s.clock,
      scene: s.scene,
      spawn: s.spawn,
      relationships: s.relationships,
      missions: s.missions,
      inventory: s.inventory,
      economy: s.economy,
      housing: s.housing,
      xp: s.xp,
      careerLevel: s.careerLevel,
      reputation: s.reputation,
      skillPoints: s.skillPoints,
      flags: s.flags,
      discovered: s.discovered,
      notificationsSeen: s.notificationsSeen,
      settings: s.settings,
      playSeconds: s.playSeconds,
    };
    return save;
  },

  // ------------------------------ simulation -----------------------------

  tick: (dt) => {
    const s = get();
    if (!s.started || s.clock.paused) return;
    // the world holds its breath while the player is reading or deciding:
    // no clock drift, no NPC schedule changes, no energy drain behind overlays
    const busyUI = useUI.getState();
    if (
      busyUI.cinematic ||
      busyUI.dialogue ||
      busyUI.financeTask ||
      busyUI.eventId ||
      busyUI.boardResult ||
      busyUI.panel !== "none" ||
      busyUI.missionBriefQueue.length > 0 ||
      busyUI.completionQueue.length > 0
    ) {
      return;
    }
    const dtM = Math.min(dt, 0.25) * 0.6;
    set((st) => {
      const w = cloneForWrite(st);
      w.playSeconds = st.playSeconds + dt;
      let minutes = st.clock.minutes + dtM;
      let total = st.clock.totalMinutesPlayed + dtM;
      let dayRolled = false;
      if (minutes >= 1440) {
        minutes -= 1440;
        rolloverDay(w);
        dayRolled = true;
      }
      w.clock = { ...w.clock, minutes, totalMinutesPlayed: total };
      // passive energy drain
      const drain = dtM * 0.024;
      w.player.energy = Math.max(0, w.player.energy - drain);
      if (w.player.energy === 0 && w.player.stress < 100) w.player.stress = Math.min(100, w.player.stress + dtM * 0.05);
      // random events during work hours on the office floor
      const ui = useUI.getState();
      const canEvent =
        !ui.eventId &&
        !ui.cinematic &&
        !ui.dialogue &&
        ui.panel === "none" &&
        !ui.financeTask &&
        ui.missionBriefQueue.length === 0 &&
        ui.completionQueue.length === 0;
      if (
        canEvent &&
        w.scene === "hq_office" &&
        w.clock.day >= 2 &&
        w.lastEventDay < w.clock.day &&
        minutes >= 600 &&
        minutes <= 17 * 60 &&
        !dayRolled &&
        Math.random() < dt * 0.008
      ) {
        w.lastEventDay = w.clock.day;
        window.setTimeout(() => get().triggerRandomEvent(), 300);
      }
      return w;
    });
  },

  enterScene: (scene, spawn, opts) => {
    set((s) => {
      const w = cloneForWrite(s);
      draftEnterScene(w, scene, spawn, opts?.silent);
      return w;
    });
    audio.whoosh();
  },

  checkLocation: (scene, x, z) => {
    const s = get();
    if (!s.started) return;
    // discovery
    if (!s.discovered.includes(scene)) {
      set((st) => {
        const w = cloneForWrite(st);
        draftEnterScene(w, scene, st.spawn, true);
        return w;
      });
    }
    // goto objectives
    const missionIds = Object.keys(s.missions.active);
    for (const mid of missionIds) {
      const cur = draftCurrentObjective(s, mid);
      if (!cur) continue;
      const obj = cur.objective;
      if (obj.type === "goto" && obj.scene === scene && obj.position) {
        const r = obj.radius ?? 2.4;
        const dx = x - obj.position[0];
        const dz = z - obj.position[2];
        if (dx * dx + dz * dz <= r * r) {
          set((st) => {
            const w = cloneForWrite(st);
            draftCompleteObjective(w, mid, obj.id);
            return w;
          });
        }
      }
    }
  },

  sleep: () => {
    set((s) => {
      const w = cloneForWrite(s);
      w.clock = { ...w.clock, minutes: 420 };
      rolloverDay(w);
      w.player.energy = w.player.maxEnergy;
      w.player.stress = Math.max(0, w.player.stress - 40);
      return w;
    });
    audio.confirm();
  },

  fastTravel: (scene, spawn) => {
    const s = get();
    if (!s.discovered.includes(scene) && scene !== "city") {
      draftNotify("Location not discovered yet", "Explore Meridian District on foot to unlock fast travel.", "warning", "lock");
      return;
    }
    const cost = scene === "city" ? 0 : 40;
    if (s.economy.money < cost) {
      draftNotify("Not enough cash for a cab", "Fast travel costs ₹40.", "warning", "wallet");
      return;
    }
    set((st) => {
      const w = cloneForWrite(st);
      w.economy.money -= cost;
      w.clock.minutes = (w.clock.minutes + 12) % 1440;
      draftEnterScene(w, scene, spawn);
      return w;
    });
    useUI.getState().closePanel();
  },

  // ------------------------------ missions -------------------------------

  acceptMission: (id) => {
    set((s) => {
      const w = cloneForWrite(s);
      draftRefreshMissions(w);
      return w;
    });
    void id;
  },

  completeObjective: (missionId, objectiveId) => {
    set((s) => {
      const w = cloneForWrite(s);
      draftCompleteObjective(w, missionId, objectiveId);
      return w;
    });
  },

  currentObjective: (missionId) => draftCurrentObjective(get(), missionId),

  getMissionDef: (id) => getMissionDefFrom(get(), id),

  startSideQuest: (templateId) => {
    const s = get();
    const activeDyn = Object.keys(s.missions.active).filter((k) => k.startsWith("dyn_"));
    if (activeDyn.length >= 3) {
      draftNotify("Too many open favours", "Finish a side request before taking another.", "warning", "clipboard");
      return;
    }
    const candidates = SIDE_QUEST_TEMPLATES.filter((t) => {
      const id = `dyn_${t.id}`;
      if (s.missions.active[id] || s.missions.completed.includes(id)) return false;
      if ((t.minDay ?? 1) > s.clock.day) return false;
      return true;
    });
    let tpl = templateId ? candidates.find((t) => t.id === templateId) : undefined;
    if (!tpl && !templateId) {
      // pick template suited to current chapter progression first
      const preferred = candidates.filter((t) => CHARACTER_MAP[t.npc]?.initial && s.relationships[t.npc]);
      tpl = preferred.length ? preferred[Math.floor(Math.random() * preferred.length)] : candidates[0];
    }
    if (!tpl) {
      draftNotify("No new requests right now", "Check back tomorrow — the community board refreshes with new favours.", "info", "clipboard");
      return;
    }
    const id = `dyn_${tpl.id}`;
    const def: MissionDef = {
      id,
      chapter: s.missions.chapter,
      title: tpl.title,
      type: "dynamic",
      giver: tpl.npc,
      location: getScene(tpl.scene).name,
      brief: tpl.brief,
      description: tpl.brief,
      objectives: [
        {
          id: "main",
          type: "talk",
          targetId: tpl.npc,
          text: tpl.objectiveText,
          scene: tpl.scene,
          hint: `Find ${CHARACTER_MAP[tpl.npc]?.name ?? tpl.npc} at ${getScene(tpl.scene).name}.`,
        },
      ],
      rewards: tpl.reward,
      completionText: tpl.brief,
      dynamicTemplate: tpl.id,
    };
    set((st) => {
      const w = cloneForWrite(st);
      w.missions = {
        ...w.missions,
        dynamicDefs: { ...w.missions.dynamicDefs, [id]: def },
        active: {
          ...w.missions.active,
          [id]: { id, startedDay: st.clock.day, objectives: { main: { done: false, count: 0 } } },
        },
      };
      return w;
    });
    useUI.getState().queueMissionBrief(id);
  },

  refreshMissions: () => {
    set((s) => {
      const w = cloneForWrite(s);
      draftRefreshMissions(w);
      return w;
    });
  },

  // ------------------------------ dialogue -------------------------------

  talkToNpc: (npcId) => {
    const s = get();
    const ui = useUI.getState();
    const npc = CHARACTER_MAP[npcId];
    if (!npc) return;
    // mark met
    const rel = s.relationships[npcId];
    if (rel && !rel.met) {
      set((st) => {
        const w = cloneForWrite(st);
        draftRel(w, npcId, { friendship: 1 });
        return w;
      });
    }
    // find a current "talk" objective targeting this NPC
    const activeIds = Object.keys(s.missions.active).sort((a, b) => {
      const da = getMissionDefFrom(s, a);
      const db = getMissionDefFrom(s, b);
      const order = (d?: MissionDef) => (d?.type === "main" ? 0 : d?.type === "side" ? 1 : 2);
      return order(da) - order(db);
    });
    for (const mid of activeIds) {
      const cur = draftCurrentObjective(s, mid);
      if (!cur) continue;
      const def = getMissionDefFrom(s, mid);
      const obj = cur.objective;
      if (obj.type === "talk" && obj.targetId === npcId) {
        const nodeId = obj.dialogue ?? def?.acceptedDialogue;
        if (nodeId && getDialogueTree(npcId)?.nodes[nodeId]) {
          ui.openDialogue({ npcId, nodeId, missionId: mid, objectiveId: obj.id });
        } else {
          // no authored node → complete immediately and open the regular hub
          set((st) => {
            const w = cloneForWrite(st);
            draftCompleteObjective(w, mid, obj.id);
            return w;
          });
          if (!useUI.getState().dialogue) ui.openDialogue({ npcId, nodeId: HUB_NODE });
        }
        return;
      }
    }
    ui.openDialogue({ npcId, nodeId: HUB_NODE });
  },

  finishDialogue: () => {
    const ui = useUI.getState();
    const d = ui.dialogue;
    if (!d) return;
    ui.clearDialogue();
    if (d.missionId && d.objectiveId) {
      set((s) => {
        const w = cloneForWrite(s);
        draftCompleteObjective(w, d.missionId!, d.objectiveId!);
        return w;
      });
    }
    audio.click();
  },

  catchUp: (npcId) => {
    const s = get();
    const rel = s.relationships[npcId];
    const tree = getDialogueTree(npcId);
    if (!rel || !tree) return null;
    if (rel.lastTalkDay === s.clock.day) {
      return null;
    }
    const ctx = get().conditionContext(npcId);
    const chatNode = tree.nodes.chat;
    const personalUnlocked = checkCondition({ minFriendship: 35 }, ctx) || checkCondition({ minTrust: 35 }, ctx);
    const line = chatNode?.text?.[0] ?? CHARACTER_MAP[npcId]?.greeting ?? "...";
    const personal = tree.nodes.personal;
    const personalLine = personalUnlocked && personal ? ` ${personal.text[0]}` : "";
    set((st) => {
      const w = cloneForWrite(st);
      draftRel(w, npcId, { friendship: 2, trust: 1 });
      draftMemory(w, npcId, "Had a quick catch-up with you.", "positive", 1);
      draftGrantXP(w, 8);
      const r = w.relationships[npcId];
      w.relationships[npcId] = { ...r, lastTalkDay: st.clock.day, talks: r.talks + 1, met: true };
      return w;
    });
    audio.voiceBlip(CHARACTER_MAP[npcId]?.voice.pitch ?? 1, CHARACTER_MAP[npcId]?.voice.timbre ?? "warm");
    return line + personalLine;
  },

  socialAction: (npcId, action) => {
    const s = get();
    const c = CHARACTER_MAP[npcId];
    const rel = s.relationships[npcId];
    if (!c || !rel) return null;
    const first = c.name.split(" ")[0];
    const day = s.clock.day;
    const usedKey = `social_${action}_${npcId}_${day}`;
    if (s.flags[usedKey]) {
      return {
        ok: false,
        line: `We've already been through that today. Bring it up again tomorrow.`,
        deltaText: "",
        xp: 0,
      };
    }

    const skills = s.player.skills;
    let delta: Partial<RelationshipMetrics> = {};
    let xp = 0;
    let line = "";
    let memory = "";
    let sentiment: "positive" | "negative" | "neutral" = "positive";
    let ok = true;

    if (action === "help") {
      delta = { friendship: 2, trust: 2, respect: 1 };
      xp = 10;
      line = HELP_LINES[npcId] ?? "Alright — I could use a hand. Let's compare notes after.";
      memory = "You offered to help with their workload.";
    } else if (action === "collaborate") {
      delta = { respect: 2, trust: 2, ...(rel.rivalry > 20 ? { rivalry: -4 } : {}) };
      xp = 12;
      line = COLLABORATE_LINES[npcId] ?? "Fine. Let's split the work and see where it lands.";
      memory = "You proposed working together on a shared problem.";
    } else if (action === "negotiate") {
      const power =
        rel.respect * 0.55 +
        rel.friendship * 0.3 +
        rel.trust * 0.25 +
        (skills.finance ?? 0) * 6 +
        (skills.communication ?? 0) * 2 -
        (rel.rivalry > 25 ? 8 : 0);
      ok = power >= 34;
      if (ok) {
        delta = { respect: 3, trust: 1 };
        xp = 14;
        line = NEGOTIATE_WIN_LINES[npcId] ?? "You've made a fair case. I'll meet you halfway.";
        memory = "You negotiated a concession on the record — and they accepted.";
        sentiment = "positive";
      } else {
        delta = { rivalry: 2 };
        xp = 4;
        line = negotiateFailLine(first, c.traits, rel.rivalry);
        memory = "You tried to negotiate before you had enough leverage.";
        sentiment = "neutral";
      }
    } else {
      // disagree — respectful candour
      const candour =
        rel.trust * 0.7 +
        rel.friendship * 0.5 +
        rel.respect * 0.4 +
        (skills.communication ?? 0) * 4 +
        (skills.leadership ?? 0) * 4;
      ok = candour >= 36;
      if (ok) {
        delta = { respect: 3, trust: 1 };
        xp = 10;
        line = DISAGREE_WIN_LINES[npcId] ?? "You know what? You're right. I'll take that on board.";
        memory = "You disagreed with respect — and they respected you for it.";
        sentiment = "positive";
      } else {
        delta = { rivalry: 2, friendship: -1 };
        xp = 4;
        line = disagreeFailLine(first, c.traits);
        memory = "You pushed back before they felt ready to hear it.";
        sentiment = "negative";
      }
    }

    let deltaText = "";
    set((st) => {
      const w = cloneForWrite(st);
      for (const k of Object.keys(w.flags)) {
        if (k.startsWith(`social_${action}_${npcId}_`) && k !== usedKey) delete w.flags[k];
      }
      w.flags[usedKey] = true;
      const before = w.relationships[npcId];
      draftRel(w, npcId, delta);
      const after = w.relationships[npcId];
      deltaText = formatRelChanges(before, after, xp);
      draftMemory(w, npcId, memory, sentiment, 1);
      draftGrantXP(w, xp);
      return w;
    });
    audio.voiceBlip(c.voice.pitch, c.voice.timbre);
    return { ok, line, deltaText, xp };
  },

  applyEffects: (ops) => {
    set((s) => {
      const w = cloneForWrite(s);
      draftApplyEffects(w, ops);
      return w;
    });
  },

  conditionContext: (npcId) => {
    const s = get();
    const rel = npcId ? s.relationships[npcId] : undefined;
    return {
      flags: s.flags,
      decisions: s.missions.decisions,
      clock: s.clock,
      level: s.careerLevel,
      chapter: s.missions.chapter,
      skills: s.player.skills,
      background: s.player.background,
      missions: { active: s.missions.active, completed: s.missions.completed },
      inventory: s.inventory.items,
      relationship: rel
        ? { friendship: rel.friendship, trust: rel.trust, respect: rel.respect, rivalry: rel.rivalry }
        : undefined,
    };
  },

  // ------------------------------ finance --------------------------------

  completeFinance: (taskId, success, correct, total) => {
    const task = FINANCE_TASK_MAP[taskId];
    let gainedXP = 0;
    let gainedMoney = 0;
    if (!task) return { xp: 0, money: 0 };
    if (!success) {
      const consolation = 20 + correct * 10;
      set((st) => {
        const w = cloneForWrite(st);
        draftGrantXP(w, consolation);
        return w;
      });
      return { xp: consolation, money: 0 };
    }
    set((s) => {
      const w = cloneForWrite(s);
      const financeSkill = w.player.skills.finance ?? 0;
      const alreadyDone = s.financeCompleted[taskId] === true;
      const neededByObjective = Object.keys(w.missions.active).some((mid) => {
        const cur = draftCurrentObjective(w, mid);
        return cur && cur.objective.type === "finance" && cur.objective.targetId === taskId;
      });
      const replay = alreadyDone && !neededByObjective;
      let mult = 1;
      if (w.player.background === "finance_prodigy") mult *= 1.2;
      if (w.player.background === "tech_transfer" && (taskId === "fs_q3" || taskId === "present_q3")) mult *= 1.15;
      mult *= 1 + financeSkill * 0.04;
      const accuracy = total > 0 ? correct / total : 1;
      const xp = Math.round(task.rewardXP * mult * (0.7 + 0.3 * accuracy) * (replay ? 0.2 : 1));
      const money = replay ? 0 : Math.round((task.rewardMoney ?? 0) * (0.75 + 0.25 * accuracy) * (0.85 + 0.03 * financeSkill));
      gainedXP = xp;
      gainedMoney = money;
      w.financeCompleted = { ...w.financeCompleted, [taskId]: true };
      if (task.flag) w.flags[task.flag] = true;
      if (!alreadyDone) {
        w.player.skills = { ...w.player.skills, finance: Math.min(10, financeSkill + 1) };
      }
      w.economy.money += money;
      w.economy.totalEarned += money;
      if (taskId === "negotiation_salary" && !w.flags.salary_negotiated && !replay) {
        w.flags.salary_negotiated = true;
        w.economy.salaryAnnual = Math.round(w.economy.salaryAnnual * 1.1);
        draftNotify("Salary renegotiated", `Base salary increased to ₹${(w.economy.salaryAnnual / 100000).toFixed(1)} lakh per year.`, "money", "trending-up");
      }
      draftGrantXP(w, xp);
      // progress matching finance objectives
      for (const [mid, act] of Object.entries(w.missions.active)) {
        const cur = draftCurrentObjective(w, mid);
        if (cur && cur.objective.type === "finance" && cur.objective.targetId === taskId && !act.objectives[cur.objective.id]?.done) {
          draftCompleteObjective(w, mid, cur.objective.id);
          break;
        }
      }
      return w;
    });
    draftNotify(
      `+${gainedXP} XP · +₹${gainedMoney.toLocaleString("en-IN")}`,
      `${task.title} completed`,
      "success",
      "graduation-cap"
    );
    return { xp: gainedXP, money: gainedMoney };
  },

  // ------------------------------ events ---------------------------------

  triggerRandomEvent: () => {
    const s = get();
    const pool = RANDOM_EVENTS.filter(
      (e) => (e.minDay ?? 1) <= s.clock.day && (!e.scene || e.scene === s.scene) && (e.minLevel ?? 1) <= s.careerLevel
    );
    if (!pool.length) return;
    const total = pool.reduce((sum, e) => sum + e.weight, 0);
    let roll = Math.random() * total;
    let chosen = pool[0];
    for (const e of pool) {
      roll -= e.weight;
      if (roll <= 0) {
        chosen = e;
        break;
      }
    }
    useUI.getState().openEvent(chosen.id);
    audio.notification();
  },

  resolveEvent: (eventId, choiceId) => {
    const ev = RANDOM_EVENTS.find((e) => e.id === eventId);
    const choice = ev?.choices.find((c) => c.id === choiceId);
    if (!ev || !choice) return "";
    set((s) => {
      const w = cloneForWrite(s);
      draftApplyEffects(w, choice.effects);
      return w;
    });
    return choice.result;
  },

  // ------------------------------ inventory ------------------------------

  addItem: (id, qty = 1) => {
    set((s) => {
      const w = cloneForWrite(s);
      draftAddItem(w, id, qty);
      return w;
    });
  },

  buyItem: (id) => {
    const item = ITEM_MAP[id];
    const s = get();
    if (!item) return false;
    if (s.economy.money < item.price) {
      draftNotify("Insufficient funds", `${item.name} costs ₹${item.price.toLocaleString("en-IN")}.`, "warning", "wallet");
      audio.error();
      return false;
    }
    set((st) => {
      const w = cloneForWrite(st);
      w.economy.money -= item.price;
      if (item.category === "furniture") {
        if (!w.inventory.furniture.includes(id)) {
          w.inventory.furniture.push(id);
          if (!w.housing.upgrades.includes(id)) w.housing.upgrades.push(id);
        }
      } else if (item.category === "vehicle") {
        if (!w.inventory.vehicles.includes(id)) w.inventory.vehicles.push(id);
      } else {
        w.inventory.items[id] = (w.inventory.items[id] ?? 0) + 1;
        if (item.appearance && item.appearance.mode !== "casual") {
          if (!w.inventory.ownedOutfits.includes(id)) w.inventory.ownedOutfits.push(id);
        }
      }
      return w;
    });
    audio.cash();
    draftNotify(`Purchased ${item.name}`, `-₹${item.price.toLocaleString("en-IN")}`, "money", "shopping-bag");
    return true;
  },

  useItem: (id) => {
    const item = ITEM_MAP[id];
    const s = get();
    if (!item || (s.inventory.items[id] ?? 0) <= 0) return false;
    if (item.category === "document" || item.category === "collectible") return false;
    const isGift = id === "gift_flowers" || id === "gift_book";
    set((st) => {
      const w = cloneForWrite(st);
      if (!isGift) w.inventory.items[id] = (w.inventory.items[id] ?? 1) - 1;
      if (item.effect?.energy) w.player.energy = Math.min(w.player.maxEnergy, w.player.energy + item.effect.energy);
      if (item.effect?.reputation) w.reputation = Math.min(100, w.reputation + item.effect.reputation);
      if (isGift) {
        w.inventory.items[id] = (w.inventory.items[id] ?? 1) - 1;
        // give to the closest ally
        const allies = ALL_NPC_IDS.map((nid) => ({ nid, v: w.relationships[nid]?.friendship ?? 0 })).sort((a, b) => b.v - a.v);
        const target = allies[0];
        if (target) {
          draftRel(w, target.nid, { friendship: 8, trust: 4 });
          draftMemory(w, target.nid, "You gave them a thoughtful gift.", "positive", 2);
          draftNotify(`Gift given to ${CHARACTER_MAP[target.nid].name}`, "Friendship +8, Trust +4", "relationship", "gift");
        }
      }
      return w;
    });
    if (!isGift) {
      audio.confirm();
      draftNotify(`Used ${item.name}`, item.effect?.energy ? `Energy +${item.effect.energy}` : item.description, "info", "sparkles");
    }
    return true;
  },

  sellItem: (id) => {
    const item = ITEM_MAP[id];
    const s = get();
    if (!item || item.category === "document" || item.category === "collectible") return false;
    if (item.category === "furniture" || item.category === "vehicle") return false;
    if ((s.inventory.items[id] ?? 0) <= 0) return false;
    if (["suit_charcoal", "shirt_white", "shoes_oxford", "casual_hoodie", "laptop_standard"].includes(id)) {
      draftNotify("Can't sell starting essentials", "You need this for work.", "warning", "lock");
      return false;
    }
    const price = Math.round(item.price * 0.5);
    set((st) => {
      const w = cloneForWrite(st);
      w.inventory.items[id] = (w.inventory.items[id] ?? 1) - 1;
      w.economy.money += price;
      return w;
    });
    audio.cash();
    draftNotify(`Sold ${item.name}`, `+₹${price.toLocaleString("en-IN")}`, "money", "coins");
    return true;
  },

  equipItem: (id) => {
    const item = ITEM_MAP[id];
    if (!item) return;
    set((s) => {
      const w = cloneForWrite(s);
      const appearance = item.appearance;
      const mode: "formal" | "casual" = appearance?.mode ?? (item.category === "casual" || item.id === "pants_chino" || item.id === "pants_denim" || item.id === "shoes_sneaker" ? "casual" : w.player.outfitMode);
      const targetOutfit = { ...w.player.appearance[mode] };
      let target: "outfits" | "accessory" | "watch" | "glasses" = "outfits";
      if (item.slot === "watch" || item.category === "watch") {
        target = "watch";
        const color = item.color ?? appearance?.watch ?? appearance?.accent ?? "#c9a34a";
        targetOutfit.watch = color;
        w.player.appearance = {
          ...w.player.appearance,
          formal: mode === "formal" ? { ...targetOutfit } : w.player.appearance.formal,
          casual: mode === "casual" ? { ...targetOutfit } : w.player.appearance.casual,
        };
        w.inventory.equipped = { ...w.inventory.equipped, watch: id };
      } else if (item.slot === "glasses" || item.category === "glasses") {
        target = "glasses";
        const color = item.color ?? appearance?.glasses ?? appearance?.accent ?? "#1c1c1c";
        targetOutfit.glasses = color;
        w.player.appearance = {
          ...w.player.appearance,
          formal: mode === "formal" ? { ...targetOutfit } : w.player.appearance.formal,
          casual: mode === "casual" ? { ...targetOutfit } : w.player.appearance.casual,
        };
        w.inventory.equipped = { ...w.inventory.equipped, glasses: id };
      } else if (item.category === "accessory") {
        target = "accessory";
        w.inventory.equipped = { ...w.inventory.equipped, accessory: id };
      } else if (appearance) {
        const patch: Partial<typeof targetOutfit> = {};
        if (appearance.jacket) patch.jacket = appearance.jacket;
        if (appearance.shirt) patch.shirt = appearance.shirt;
        if (appearance.pants) patch.pants = appearance.pants;
        if (appearance.shoes) patch.shoes = appearance.shoes;
        if (appearance.accent) patch.accent = appearance.accent;
        if (appearance.tie !== undefined) patch.tie = appearance.tie;
        if (appearance.glasses !== undefined) patch.glasses = appearance.glasses;
        if (appearance.watch !== undefined) patch.watch = appearance.watch;
        const merged = { ...targetOutfit, ...patch };
        w.player.appearance = {
          ...w.player.appearance,
          [mode]: merged,
          outfitMode: mode,
        };
        w.player.outfitMode = mode;
        if (mode === "formal") w.inventory.equipped = { ...w.inventory.equipped, formal: merged };
        else w.inventory.equipped = { ...w.inventory.equipped, casual: merged };
      }
      void target;
      return w;
    });
    audio.confirm();
  },

  setOutfitMode: (mode) => {
    set((s) => {
      const w = cloneForWrite(s);
      w.player = { ...w.player, outfitMode: mode, appearance: { ...w.player.appearance, outfitMode: mode } };
      return w;
    });
    audio.click();
  },

  collectItem: (id) => {
    const item = ITEM_MAP[id];
    if (!item) return;
    const s = get();
    if ((s.inventory.items[id] ?? 0) > 0) {
      draftNotify("Already collected", item.name, "info", "check");
      return;
    }
    set((st) => {
      const w = cloneForWrite(st);
      draftAddItem(w, id, 1);
      draftGrantXP(w, 40);
      w.reputation = Math.min(100, w.reputation + 2);
      return w;
    });
    audio.chime();
    draftNotify(`Collected: ${item.name}`, `${item.description} · +40 XP`, "success", "award");
  },

  moveApartment: (tierId) => {
    const tier = HOUSING_TIERS.find((t) => t.id === tierId);
    const s = get();
    if (!tier) return false;
    if (s.housing.apartmentId === tierId) return false;
    if (s.economy.money < tier.cost) {
      draftNotify("Insufficient funds", `${tier.name} requires a ₹${tier.cost.toLocaleString("en-IN")} deposit.`, "warning", "wallet");
      audio.error();
      return false;
    }
    set((st) => {
      const w = cloneForWrite(st);
      w.economy.money -= tier.cost;
      w.housing = { ...w.housing, apartmentId: tier.id, rentPerDay: tier.rentPerDay, comfort: tier.comfort };
      return w;
    });
    audio.cash();
    draftNotify(`Moved into ${tier.name}`, `${tier.scenesLabel} · Rent ₹${tier.rentPerDay}/day`, "success", "home");
    return true;
  },

  spendSkillPoint: (skill) => {
    const s = get();
    if (s.skillPoints <= 0 || s.player.skills[skill] >= 10) {
      audio.error();
      return false;
    }
    set((st) => {
      const w = cloneForWrite(st);
      w.skillPoints -= 1;
      w.player.skills = { ...w.player.skills, [skill]: w.player.skills[skill] + 1 };
      return w;
    });
    audio.confirm();
    draftNotify(`${skill.charAt(0).toUpperCase() + skill.slice(1)} raised to ${get().player.skills[skill]}`, "Skill point spent.", "success", "sparkles");
    return true;
  },

  bankTransaction: (kind, amount) => {
    const s = get();
    if (amount <= 0) return false;
    if (kind === "deposit" && s.economy.money < amount) {
      draftNotify("Insufficient funds", "You don't have that much cash on hand.", "warning", "wallet");
      return false;
    }
    if (kind === "withdraw" && s.economy.savings < amount) {
      draftNotify("Insufficient savings", "Your savings account balance is too low.", "warning", "wallet");
      return false;
    }
    set((st) => {
      const w = cloneForWrite(st);
      if (kind === "deposit") {
        w.economy.money -= amount;
        w.economy.savings += amount;
      } else {
        w.economy.money += amount;
        w.economy.savings -= amount;
      }
      return w;
    });
    audio.cash();
    draftNotify(kind === "deposit" ? "Deposited to savings" : "Withdrawn from savings", `₹${amount.toLocaleString("en-IN")}`, "money", "landmark");
    return true;
  },

  // ------------------------------ cinematics -----------------------------

  resolveBoardVote: () => {
    const s = get();
    const w = cloneForWrite(s);
    const f = w.flags;
    const d = w.missions.decisions;
    let forVotes = 0;
    const votes: { name: string; vote: string }[] = [];
    // Sanjay
    if (f.sanjay_backs_you === true) {
      forVotes++;
      votes.push({ name: "Sanjay Mehta", vote: "For" });
    } else votes.push({ name: "Sanjay Mehta", vote: "Against" });
    // Aditya (Northstar)
    if (f.aditya_backs_you === true || f.aditya_impressed === true) {
      forVotes++;
      votes.push({ name: "Aditya Verma (Northstar)", vote: "For" });
    } else votes.push({ name: "Aditya Verma (Northstar)", vote: "Against" });
    // Arjun
    if (d.ch8_vote && d.ch8_vote !== "reject") {
      forVotes++;
      votes.push({ name: "Arjun Mehta", vote: "For" });
    } else votes.push({ name: "Arjun Mehta", vote: "Against" });
    // Meera
    if (f.meera_backs_you === true) {
      forVotes++;
      votes.push({ name: "Meera Khanna", vote: "For" });
    } else votes.push({ name: "Meera Khanna", vote: "Against" });
    // Riya
    if (f.riya_backs_you === true) {
      forVotes++;
      votes.push({ name: "Riya Kapoor", vote: "For" });
    } else votes.push({ name: "Riya Kapoor", vote: "Against" });
    // Vikram
    if (f.vikram_backs_you === true || d.ch7_style === "collaborate") {
      forVotes++;
      votes.push({ name: "Vikram Malhotra", vote: "For" });
    } else votes.push({ name: "Vikram Malhotra", vote: "Against" });

    // independent directors follow reputation + integrity
    const independentFor = w.reputation >= 42 || f.ch5_truth === "transparent" || f.comms_disclosed === true;
    const indepVotes = independentFor ? 2 : 1;
    for (let i = 0; i < 2; i++) votes.push({ name: `Independent Director ${i + 1}`, vote: i < indepVotes ? "For" : "Against" });
    forVotes += indepVotes;

    // A conditional approval is still approval; an explicit reject from the player sways one independent
    const approved = forVotes >= 6 && d.ch8_vote !== "reject";
    w.flags.board_vote_tally = forVotes;
    if (approved) {
      w.flags.board_vote_yes = true;
      w.flags.atlas_won = true;
      w.missions = { ...w.missions, decisions: { ...d, board_vote: "approved" } };
    } else {
      w.flags.board_vote_no = true;
      w.missions = { ...w.missions, decisions: { ...d, board_vote: "rejected" } };
    }
    const ending = pickEnding(w);
    w.flags.ending_preview = ending;
    set(w);
    // complete board_vote objectives in active missions
    set((st) => {
      const w2 = cloneForWrite(st);
      for (const [mid] of Object.entries(w2.missions.active)) {
        const cur = draftCurrentObjective(w2, mid);
        if (cur && cur.objective.type === "decision" && cur.objective.targetId === "board_vote") {
          draftCompleteObjective(w2, mid, cur.objective.id);
        }
      }
      return w2;
    });
    const note = approved
      ? d.board_vote === "reject"
        ? "The board approved Atlas against your recommendation — your dissent was noted, and your credibility survived it."
        : "The board approved Project Atlas. The executive floor is yours."
      : "The board rejected Project Atlas. It was a close vote — and a hard lesson in building coalitions early.";
    return { approved, forVotes, againstVotes: 8 - forVotes, ending, note };
  },

  onCinematicEnd: (id) => {
    const def = CINEMATICS[id];
    if (!def) {
      useUI.getState().clearCinematic();
      return;
    }
    useUI.getState().clearCinematic();
    if (def.onCompleteEffects) {
      set((s) => {
        const w = cloneForWrite(s);
        draftApplyEffects(w, def.onCompleteEffects!);
        return w;
      });
    }
    if (def.scene === "city" && (id === "ch1_open" || id === "ending_fall")) {
      // discover the city and place the player at the cinematic's end location
    }
    set((s) => {
      const w = cloneForWrite(s);
      if (def.endScene) {
        draftEnterScene(w, def.endScene, def.endSpawn ?? "entry");
        if (id === "ch1_open") {
          w.missions = { ...w.missions, chapterStarted: true };
        }
        if (id === "ch8_open") {
          w.missions = { ...w.missions, chapterStarted: true };
        }
      }
      return w;
    });
    if (id.startsWith("ending_")) {
      useUI.getState().setEnding(id.replace("ending_", ""));
      useUI.getState().openPanel("ending", id);
    }
  },
}));

export { CHAPTERS };
