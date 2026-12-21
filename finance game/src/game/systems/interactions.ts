import type { InteractableDef, SceneId } from "@/game/types";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { SHOP_STOCK } from "@/game/data/items";
import { FINANCE_TASK_MAP } from "@/game/data/finance";
import { audio } from "./audio";

export const ELECTRONICS_STOCK = ["watch_smart", "glasses_black", "laptop_pro", "laptop_quant"];

export function shopStock(key: string): string[] {
  if (key === "electronics") return ELECTRONICS_STOCK;
  if (key === "vehicles") return SHOP_STOCK.vehicles ?? [];
  return SHOP_STOCK[key] ?? [];
}

export function isInteractableAvailable(def: InteractableDef, flags: Record<string, boolean | number | string>): boolean {
  if (def.hidden) return false;
  if (def.requiresFlag) return Boolean(flags[def.requiresFlag]);
  return true;
}

/** Complete any matching "interact" objective. Returns true if one progressed. */
export function progressInteractObjective(id: string): boolean {
  const game = useGame.getState();
  let progressed = false;
  for (const mid of Object.keys(game.missions.active)) {
    const def = game.getMissionDef(mid);
    const active = game.missions.active[mid];
    if (!def || !active) continue;
    const obj = def.objectives.find((o) => o.type === "interact" && o.targetId === id);
    if (!obj) continue;
    if (active.objectives[obj.id]?.done) continue;
    const current = game.currentObjective(mid);
    if (obj.optional || current?.objective.id === obj.id) {
      game.completeObjective(mid, obj.id);
      progressed = true;
    }
  }
  return progressed;
}

export function findFinanceTask(): string | null {
  const game = useGame.getState();
  for (const mid of Object.keys(game.missions.active)) {
    const current = game.currentObjective(mid);
    if (current && current.objective.type === "finance" && current.objective.targetId) {
      if (FINANCE_TASK_MAP[current.objective.targetId]) return current.objective.targetId;
    }
  }
  return null;
}

function finishObjectiveFor(id: string) {
  progressInteractObjective(id);
}

function notify(title: string, body?: string, tone: "info" | "success" | "warning" | "relationship" | "money" = "info", icon?: string) {
  useUI.getState().pushNotification(title, body, tone, icon);
}

const FOOD_EFFECTS: Record<string, { cost: number; energy: number; stress?: number; label: string; minutes: number }> = {
  cafe_lunch: { cost: 450, energy: 16, stress: -6, label: "Lunch special", minutes: 35 },
  dinner: { cost: 900, energy: 22, stress: -8, label: "Dinner at Osteria Nove", minutes: 45 },
  street_food: { cost: 180, energy: 8, stress: -2, label: "Street food", minutes: 15 },
  wine: { cost: 600, energy: 4, stress: -6, label: "A glass of wine", minutes: 20 },
  conf_drink: { cost: 350, energy: 6, stress: -3, label: "Networking bar drink", minutes: 20 },
  cafe: { cost: 0, energy: 0, label: "Café", minutes: 0 },
};

function handleFood(def: InteractableDef) {
  const game = useGame.getState();
  const fx = FOOD_EFFECTS[def.payload ?? ""];
  if (!fx) {
    useUI.getState().openPanel("shop", "cafe");
    return;
  }
  if (game.economy.money < fx.cost) {
    notify("Not enough cash", `${fx.label} costs ₹${fx.cost.toLocaleString("en-IN")}.`, "warning", "wallet");
    audio.error();
    return;
  }
  const didProgress = progressInteractObjective(def.id);
  useGame.setState((s) => ({
    economy: { ...s.economy, money: s.economy.money - fx.cost },
    player: {
      ...s.player,
      energy: Math.min(s.player.maxEnergy, s.player.energy + fx.energy),
      stress: Math.max(0, s.player.stress + (fx.stress ?? 0)),
    },
    clock: { ...s.clock, minutes: Math.min(1439, s.clock.minutes + fx.minutes) },
  }));
  audio.confirm();
  notify(fx.label, `Energy +${fx.energy}${fx.cost ? ` · -₹${fx.cost.toLocaleString("en-IN")}` : ""}`, "success", "utensils");
  if (didProgress) audio.chime();
}

function handleCoffee(def: InteractableDef) {
  const game = useGame.getState();
  const key = "last_coffee_abs";
  const now = game.clock.day * 1440 + game.clock.minutes;
  const last = Number(game.flags[key] ?? 0);
  if (now - last < 45) {
    notify("One coffee at a time", "You've had enough caffeine in the last hour.", "info", "coffee");
    return;
  }
  const free = def.payload === "coffee_free" || def.id === "apt_coffee";
  const cost = free ? 0 : 120;
  if (game.economy.money < cost) {
    notify("Not enough cash", "Coffee costs ₹120.", "warning", "wallet");
    return;
  }
  const didProgress = progressInteractObjective(def.id);
  useGame.setState((s) => ({
    economy: { ...s.economy, money: s.economy.money - cost },
    player: { ...s.player, energy: Math.min(s.player.maxEnergy, s.player.energy + 10), stress: Math.max(0, s.player.stress - 4) },
    flags: { ...s.flags, [key]: now },
    clock: { ...s.clock, minutes: Math.min(1439, s.clock.minutes + 5) },
  }));
  audio.confirm();
  notify(free ? "Fresh espresso" : "Coffee", "Energy +10 · Stress -4", "success", "coffee");
  if (didProgress) audio.chime();
}

function handleWater(def: InteractableDef) {
  progressInteractObjective(def.id);
  useGame.setState((s) => ({
    player: { ...s.player, energy: Math.min(s.player.maxEnergy, s.player.energy + 3), stress: Math.max(0, s.player.stress - 3) },
    clock: { ...s.clock, minutes: Math.min(1439, s.clock.minutes + 2) },
  }));
  audio.confirm();
  notify("Water break", "Energy +3 · Stress -3", "info", "droplets");
}

function handleNetworking(def: InteractableDef) {
  const game = useGame.getState();
  if (game.flags.network_last_day === game.clock.day) {
    notify("You've worked the room already", "The same faces, the same canapés. Come back tomorrow.", "info", "users");
    return;
  }
  const didProgress = progressInteractObjective(def.id);
  game.applyEffects([
    { type: "relationship", npc: "neha", delta: { friendship: 4, trust: 2 } },
    { type: "relationship", npc: "rahul", delta: { friendship: 4 } },
    { type: "relationship", npc: "aditya", delta: { respect: 3, trust: 2 } },
    { type: "reputation", amount: 2 },
    { type: "energy", amount: -6 },
    { type: "xp", amount: 30 },
    { type: "flag", key: "network_last_day", value: game.clock.day },
    { type: "flag", key: "networked", value: true },
  ]);
  useGame.setState((s) => ({ clock: { ...s.clock, minutes: Math.min(1439, s.clock.minutes + 45) } }));
  audio.chime();
  notify("Networking pays off", "Met a founder, a recruiter and an investor · Reputation +2", "success", "users");
  if (didProgress) audio.chime();
}

function handleBusinessDinner(def: InteractableDef) {
  const game = useGame.getState();
  if (game.flags.business_dinner_day === game.clock.day) {
    notify("The booth is booked", "You've already hosted a dinner today.", "info", "utensils");
    return;
  }
  const cost = 4500;
  if (game.economy.money < cost) {
    notify("Not enough cash", `A private booth dinner costs ₹${cost.toLocaleString("en-IN")}.`, "warning", "wallet");
    return;
  }
  const didProgress = progressInteractObjective(def.id);
  useGame.setState((s) => ({ economy: { ...s.economy, money: s.economy.money - cost } }));
  game.applyEffects([
    { type: "relationship", npc: "riya", delta: { trust: 6, respect: 4, friendship: 4 } },
    { type: "relationship", npc: "arjun", delta: { respect: 3 } },
    { type: "memory", npc: "riya", summary: "Hosted a strategy dinner with you at Osteria Nove.", sentiment: "positive", weight: 2 },
    { type: "reputation", amount: 3 },
    { type: "xp", amount: 40 },
    { type: "energy", amount: 10 },
    { type: "flag", key: "business_dinner_day", value: game.clock.day },
  ]);
  useGame.setState((s) => ({ clock: { ...s.clock, minutes: Math.min(1439, s.clock.minutes + 60) } }));
  audio.chime();
  notify("Strategy dinner", "Riya shared boardroom intelligence over dessert.", "success", "utensils");
  if (didProgress) audio.chime();
}

function handleStartupDemo(def: InteractableDef) {
  const game = useGame.getState();
  if (game.flags.startup_demo_day === game.clock.day) {
    notify("Ishita is in a build sprint", "The demo stage is quiet. Come back tomorrow.", "info", "monitor");
    return;
  }
  progressInteractObjective(def.id);
  game.applyEffects([
    { type: "relationship", npc: "ishita", delta: { friendship: 6, trust: 4, respect: 3 } },
    { type: "xp", amount: 30 },
    { type: "energy", amount: -4 },
    { type: "flag", key: "startup_demo_day", value: game.clock.day },
    { type: "memory", npc: "ishita", summary: "Walked you through the Lumen roadmap.", sentiment: "positive", weight: 2 },
  ]);
  audio.confirm();
  notify("Lumen roadmap", "Two hundred customers, sticky onboarding, and a founder who won't sell cheap.", "success", "rocket");
}

function handleBoardVote() {
  const game = useGame.getState();
  const ui = useUI.getState();
  const current = Object.keys(game.missions.active)
    .map((mid) => ({ mid, cur: game.currentObjective(mid) }))
    .find((x) => x.cur && x.cur.objective.type === "decision" && x.cur.objective.targetId === "board_vote");
  if (!current) {
    if (game.missions.completed.includes("executive_floor")) {
      notify("The vote has been called", "The board has already decided.", "info", "landmark");
    } else {
      notify("The board isn't ready", "Speak with Sanjay Mehta and Arjun Mehta before calling the vote.", "warning", "users");
    }
    return;
  }
  const result = game.resolveBoardVote();
  ui.setBoardResult(result);
  audio.missionComplete();
}

function handleFinanceOrPresentation(def: InteractableDef) {
  const game = useGame.getState();
  const ui = useUI.getState();
  if (def.payload === "final_board") {
    handleBoardVote();
    return;
  }
  if (def.payload === "startup_pitch") {
    handleStartupDemo(def);
    return;
  }
  const objectiveTask = findFinanceTask();
  const payloadTask = def.payload && FINANCE_TASK_MAP[def.payload] ? def.payload : null;
  const task = objectiveTask ?? payloadTask;
  if (!task) {
    if (def.id === "office_computer" || def.id === "exec_computer" || def.id === "apt_computer") {
      ui.openPanel("computer");
    } else {
      notify("Nothing to present right now", "No active assignment needs this screen.", "info", "monitor");
    }
    return;
  }
  progressInteractObjective(def.id);
  const source =
    def.kind === "presentation" ? "boardroom" : def.kind === "finance" ? "whiteboard" : "computer";
  ui.openFinance(task, source);
  audio.open();
}

function handleComputer(def: InteractableDef) {
  const objectiveTask = findFinanceTask();
  if (objectiveTask) {
    progressInteractObjective(def.id);
    useUI.getState().openFinance(objectiveTask, "computer");
    return;
  }
  progressInteractObjective(def.id);
  useUI.getState().openPanel("computer");
}

function handleNotice(def: InteractableDef) {
  progressInteractObjective(def.id);
  const payload = def.payload ?? "";
  if (payload === "sleep") {
    useUI.getState().openPanel("notice", "sleep_confirm");
    return;
  }
  if (payload === "open_map") {
    useUI.getState().openPanel("map");
    return;
  }
  useUI.getState().openPanel("notice", payload);
}

function handleCustom(def: InteractableDef) {
  const game = useGame.getState();
  const ui = useUI.getState();
  switch (def.payload) {
    case "printer":
      progressInteractObjective(def.id);
      useGame.setState((s) => ({ clock: { ...s.clock, minutes: Math.min(1439, s.clock.minutes + 6) } }));
      game.applyEffects([{ type: "xp", amount: 10 }]);
      audio.confirm();
      notify("Document printed", "The department printer jammed once, then complied.", "success", "printer");
      return;
    case "side_quests":
      progressInteractObjective(def.id);
      game.startSideQuest();
      return;
    case "network_event":
      handleNetworking(def);
      return;
    case "skills":
      progressInteractObjective(def.id);
      ui.openPanel("skills");
      return;
    case "housing":
      progressInteractObjective(def.id);
      ui.openPanel("housing");
      return;
    case "business_dinner":
      handleBusinessDinner(def);
      return;
    case "garage":
      progressInteractObjective(def.id);
      ui.openPanel("shop", "vehicles");
      return;
    case "atm":
      progressInteractObjective(def.id);
      ui.openPanel("atm");
      return;
    case "elevator":
      progressInteractObjective(def.id);
      ui.openPanel("elevator");
      return;
    case "visitor":
      progressInteractObjective(def.id);
      ui.openPanel("notice", "visitor");
      return;
    default:
      progressInteractObjective(def.id);
      ui.openPanel("notice", def.payload ?? "generic");
  }
}

export function handleInteract(def: InteractableDef) {
  audio.init();
  switch (def.kind) {
    case "door":
      if (def.targetScene) {
        useGame.getState().enterScene(def.targetScene, def.targetSpawn ?? "entry");
      }
      return;
    case "elevator":
      progressInteractObjective(def.id);
      useUI.getState().openPanel("elevator");
      return;
    case "computer":
      handleComputer(def);
      return;
    case "finance":
    case "presentation":
      handleFinanceOrPresentation(def);
      return;
    case "coffee":
      if (def.id === "office_water") handleWater(def);
      else handleCoffee(def);
      return;
    case "food":
      handleFood(def);
      return;
    case "shop":
      progressInteractObjective(def.id);
      useUI.getState().openPanel("shop", def.payload ?? "clothing");
      return;
    case "wardrobe":
      progressInteractObjective(def.id);
      useUI.getState().openPanel("wardrobe");
      return;
    case "bed":
      progressInteractObjective(def.id);
      useUI.getState().openPanel("notice", "sleep_confirm");
      return;
    case "collectible":
      if (def.payload) useGame.getState().collectItem(def.payload);
      progressInteractObjective(def.id);
      return;
    case "notice":
      handleNotice(def);
      return;
    case "custom":
      handleCustom(def);
      return;
    case "save":
      useUI.getState().openPanel("save");
      return;
    case "vehicle":
      progressInteractObjective(def.id);
      useUI.getState().openPanel("shop", "vehicles");
      return;
    case "npc":
      if (def.payload) useGame.getState().talkToNpc(def.payload);
      return;
    default:
      progressInteractObjective(def.id);
  }
}

export function handleNpc(npcId: string) {
  audio.init();
  useGame.getState().talkToNpc(npcId);
}

export function elevatorOptions(scene: SceneId): { label: string; scene: SceneId; spawn: string; hint: string }[] {
  switch (scene) {
    case "hq_lobby":
      return [
        { label: "Floor 14 — Corporate Finance", scene: "hq_office", spawn: "elevator", hint: "Your desk, the finance bay, the boardroom" },
        { label: "Floor 32 — Executive Suite", scene: "hq_exec", spawn: "elevator", hint: "CEO, CFO and the board" },
        { label: "Ground — Leave the building", scene: "city", spawn: "hq_front", hint: "Meridian District" },
      ];
    case "hq_office":
      return [
        { label: "Ground — Lobby", scene: "hq_lobby", spawn: "elevator", hint: "Reception and visitor sign-in" },
        { label: "Floor 32 — Executive Suite", scene: "hq_exec", spawn: "elevator", hint: "CEO, CFO and the board" },
      ];
    case "hq_exec":
      return [
        { label: "Floor 14 — Corporate Finance", scene: "hq_office", spawn: "elevator", hint: "Your desk and the finance bay" },
        { label: "Ground — Lobby", scene: "hq_lobby", spawn: "elevator", hint: "Reception and exit" },
      ];
    default:
      return [];
  }
}
