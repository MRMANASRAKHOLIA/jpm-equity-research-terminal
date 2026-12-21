// ---------------------------------------------------------------------------
// CORPORATE LIFE — Core type system
// Every subsystem (characters, missions, dialogue, world, economy) speaks
// these types. Content is data-driven so new NPCs/missions can be added
// without touching engine code.
// ---------------------------------------------------------------------------

export type Vec3 = [number, number, number];

export type Gender = "male" | "female" | "nonbinary";
export type FaceShape = "oval" | "square" | "round" | "angular" | "heart";
export type HairStyle =
  | "short"
  | "buzz"
  | "slick"
  | "curly"
  | "long"
  | "bun"
  | "ponytail"
  | "bob"
  | "fade"
  | "bald";
export type FacialHair = "none" | "stubble" | "goatee" | "beard" | "mustache";

export interface OutfitStyle {
  jacket: string;
  shirt: string;
  pants: string;
  shoes: string;
  accent: string;
  tie: string | null;
  glasses: string | null;
  watch: string | null;
  formal: boolean;
}

export interface Appearance {
  gender: Gender;
  skin: string;
  faceShape: FaceShape;
  eyeColor: string;
  hairStyle: HairStyle;
  hairColor: string;
  facialHair: FacialHair;
  browStyle: number; // 0..1
  noseSize: number; // 0.8..1.3
  mouthSize: number; // 0.8..1.3
  height: number; // 0.9..1.08
  build: number; // 0.85..1.2
  shoulders: number; // 0.85..1.2
  formal: OutfitStyle;
  casual: OutfitStyle;
  outfitMode: "formal" | "casual";
}

export type BackgroundId =
  | "finance_prodigy"
  | "self_made"
  | "nepo_hire"
  | "tech_transfer";

export interface BackgroundDef {
  id: BackgroundId;
  name: string;
  tagline: string;
  description: string;
  startingMoney: number;
  startingSkills: Skills;
  startingReputation: number;
  relationshipMods: Partial<Record<string, Partial<RelationshipMetrics>>>;
  perk: string;
}

export interface Skills {
  finance: number;
  communication: number;
  leadership: number;
  tech: number;
}

export type SkillId = keyof Skills;

export interface RelationshipMetrics {
  friendship: number;
  trust: number;
  respect: number;
  rivalry: number;
  influence: number;
}

export interface MemoryEntry {
  id: string;
  day: number;
  summary: string;
  sentiment: "positive" | "negative" | "neutral";
  weight: number;
}

export interface RelationshipState extends RelationshipMetrics {
  memories: MemoryEntry[];
  met: boolean;
  lastTalkDay: number;
  talks: number;
}

export type RelationshipTier =
  | "Rival"
  | "Stranger"
  | "Acquaintance"
  | "Colleague"
  | "Ally"
  | "Confidant";

export type VoiceProfile = {
  pitch: number; // 0.5 .. 2
  rate: number; // 0.7 .. 1.4
  timbre: "warm" | "crisp" | "deep" | "bright" | "dry";
};

export interface ScheduleEntry {
  /** inclusive hour, 0-23 */
  from: number;
  /** exclusive hour, 0-23 (24 = midnight) */
  to: number;
  scene: SceneId;
  activity: ActivityId;
  /** key into the scene's npcAnchors */
  anchor: string;
  /** weekdays 0=Mon .. 6=Sun. Omit for every day. */
  days?: number[];
  /** override dialogue mood */
  mood?: string;
}

export type SocialActionId = "help" | "collaborate" | "negotiate" | "disagree";

export interface SocialActionResult {
  ok: boolean;
  line: string;
  deltaText: string;
  xp: number;
}

export type ActivityId =
  | "work"
  | "meeting"
  | "lunch"
  | "coffee"
  | "chat"
  | "walk"
  | "present"
  | "relax"
  | "train"
  | "shop"
  | "sleep";

export interface CharacterDef {
  id: string;
  name: string;
  profession: string;
  role: string;
  age: number;
  background: string;
  personality: string[];
  traits: {
    warmth: number; // 0..100
    ambition: number;
    formality: number;
    humor: number;
    volatility: number;
  };
  voice: VoiceProfile;
  appearance: Appearance;
  accentColor: string;
  ambitions: string[];
  storyline: string;
  greeting: string;
  financeTip: string;
  schedule: ScheduleEntry[];
  /** fallback / home anchor when no schedule matches */
  homeScene: SceneId;
  /** where the character waits when off-schedule (defaults to their first scheduled anchor) */
  homeAnchor?: string;
  dialogueTree: string;
  initial: RelationshipMetrics;
  importance: 1 | 2 | 3;
}

export type SceneId =
  | "city"
  | "hq_lobby"
  | "hq_office"
  | "hq_exec"
  | "apartment"
  | "cafe"
  | "bank"
  | "startup"
  | "school"
  | "conference"
  | "mall"
  | "restaurant";

export type InteractionKind =
  | "npc"
  | "computer"
  | "elevator"
  | "door"
  | "wardrobe"
  | "bed"
  | "coffee"
  | "food"
  | "workout"
  | "finance"
  | "shop"
  | "notice"
  | "collectible"
  | "vehicle"
  | "presentation"
  | "save"
  | "custom";

export interface InteractableDef {
  id: string;
  kind: InteractionKind;
  label: string;
  hint?: string;
  position: Vec3;
  rotation?: number;
  radius?: number;
  scene: SceneId;
  /** target scene for doors/elevators */
  targetScene?: SceneId;
  targetSpawn?: string;
  /** finance task / shop / dialogue payload */
  payload?: string;
  icon?: string;
  requiresFlag?: string;
  hidden?: boolean;
  oneShot?: boolean;
  /** visual props */
  visual?: string;
}

export interface ColliderDef {
  id?: string;
  position: Vec3;
  size: Vec3;
  /** optional visual tag; collision boxes can be invisible */
  kind?: "wall" | "furniture" | "building" | "prop";
  blocksNpc?: boolean;
}

export interface ScenePropDef {
  id: string;
  type:
    | "desk"
    | "chair"
    | "meetingTable"
    | "sofa"
    | "plant"
    | "window"
    | "whiteboard"
    | "screen"
    | "counter"
    | "shelf"
    | "bed"
    | "rug"
    | "lamp"
    | "kitchen"
    | "treadmill"
    | "car"
    | "tree"
    | "bench"
    | "fountain"
    | "statue"
    | "neon"
    | "divider"
    | "locker"
    | "stairs"
    | "elevator"
    | "reception"
    | "printer"
    | "coffee"
    | "water"
    | "vending"
    | "art"
    | "monitorWall"
    | "bookshelf"
    | "bar";
  position: Vec3;
  rotation?: number;
  scale?: Vec3;
  color?: string;
  accent?: string;
  label?: string;
  variant?: string;
}

export interface LightDef {
  position: Vec3;
  intensity: number;
  color?: string;
  distance?: number;
}

export interface SceneDef {
  id: SceneId;
  name: string;
  subtitle: string;
  kind: "city" | "interior";
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawns: Record<string, { position: Vec3; rotation: number }>;
  colliders: ColliderDef[];
  props: ScenePropDef[];
  interactables: InteractableDef[];
  npcAnchors: Record<string, Vec3>;
  ambience: "city" | "office" | "cafe" | "bank" | "lab" | "home" | "venue" | "mall" | "garage";
  floorColor: string;
  wallColor: string;
  accentColor: string;
  ceiling?: boolean;
  outdoor?: boolean;
  lights?: LightDef[];
  discoveredXP?: number;
}

// ----------------------------- Missions -----------------------------------

export type ObjectiveType =
  | "goto"
  | "talk"
  | "interact"
  | "finance"
  | "decision"
  | "time"
  | "deliver"
  | "present";

export interface MissionObjective {
  id: string;
  type: ObjectiveType;
  text: string;
  targetId?: string;
  scene?: SceneId;
  position?: Vec3;
  radius?: number;
  count?: number;
  optional?: boolean;
  hint?: string;
  /** authored dialogue node to open when this objective is triggered */
  dialogue?: string;
  /** require this item for deliver objectives */
  item?: string;
}

export type MissionType = "main" | "side" | "dynamic";

export interface MissionRewards {
  money?: number;
  xp?: number;
  reputation?: number;
  energy?: number;
  items?: string[];
  relationships?: Partial<Record<string, Partial<RelationshipMetrics>>>;
  unlockScenes?: SceneId[];
  unlockMissions?: string[];
  skillPoints?: number;
}

export interface MissionDef {
  id: string;
  chapter: number;
  title: string;
  type: MissionType;
  giver: string;
  acceptedDialogue?: string;
  location: string;
  brief: string;
  description: string;
  objectives: MissionObjective[];
  rewards: MissionRewards;
  requires?: string[];
  minLevel?: number;
  timeOfDay?: "morning" | "work" | "evening" | "any";
  deadlineDays?: number;
  decisions?: string[];
  completionText: string;
  failureText?: string;
  dynamicTemplate?: string;
}

export interface ActiveMission {
  id: string;
  startedDay: number;
  objectives: Record<string, { done: boolean; count: number }>;
  deadlineDay?: number;
}

export interface ChapterDef {
  number: number;
  title: string;
  subtitle: string;
  summary: string;
  openingCinematic?: string;
  mainMissions: string[];
  rewards: MissionRewards;
  unlockText: string;
}

// ----------------------------- Dialogue -----------------------------------

export type EffectOp =
  | { type: "relationship"; npc: string; delta: Partial<RelationshipMetrics> }
  | { type: "flag"; key: string; value: boolean | number | string }
  | { type: "xp"; amount: number }
  | { type: "money"; amount: number }
  | { type: "reputation"; amount: number }
  | { type: "item"; item: string; qty?: number }
  | { type: "startMission"; mission: string }
  | { type: "completeObjective"; objective: string }
  | { type: "startDialogue"; npc: string; node: string }
  | { type: "endDialogue" }
  | { type: "openPanel"; panel: string; payload?: string }
  | { type: "memory"; npc: string; summary: string; sentiment: "positive" | "negative" | "neutral"; weight?: number }
  | { type: "energy"; amount: number }
  | { type: "cinematic"; cinematic: string }
  | { type: "decision"; key: string; value: string };

export interface DialogueCondition {
  flag?: string;
  flagValue?: boolean | number | string;
  minFriendship?: number;
  minTrust?: number;
  minRespect?: number;
  minRivalry?: number;
  minLevel?: number;
  skill?: { id: SkillId; level: number };
  chapter?: number;
  missionActive?: string;
  missionComplete?: string;
  hasItem?: string;
  background?: BackgroundId;
  timeOfDay?: "morning" | "work" | "evening" | "night";
}

export interface DialogueChoice {
  id: string;
  text: string;
  tone?: "warm" | "professional" | "bold" | "sarcastic" | "empathetic" | "neutral";
  requires?: DialogueCondition;
  effects?: EffectOp[];
  next?: string;
  hint?: string;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  text: string[];
  mood?: "neutral" | "happy" | "angry" | "sad" | "nervous" | "smug" | "thoughtful";
  choices?: DialogueChoice[];
  next?: string;
  effects?: EffectOp[];
  end?: boolean;
  /** show a cinematic-style close-up camera */
  closeUp?: boolean;
}

export interface DialogueTree {
  id: string;
  npc: string;
  nodes: Record<string, DialogueNode>;
  entry: string;
}

// ----------------------------- Cinematics ---------------------------------

export interface CameraShot {
  from: Vec3;
  to?: Vec3;
  lookAt: Vec3;
  duration: number; // seconds
  scene?: SceneId;
  fadeIn?: boolean;
}

export interface CinematicLine {
  speaker: string;
  text: string;
  shot: number;
  mood?: string;
}

export interface CinematicDef {
  id: string;
  title: string;
  subtitle?: string;
  scene: SceneId;
  shots: CameraShot[];
  lines: CinematicLine[];
  music?: "tense" | "hopeful" | "corporate" | "night" | "triumph";
  onCompleteEffects?: EffectOp[];
  skippable?: boolean;
  /** where the player is placed when the cinematic finishes */
  endScene?: SceneId;
  endSpawn?: string;
  kicker?: string;
}

// ----------------------------- Finance ------------------------------------

export type FinanceTaskKind =
  | "statement"
  | "wacc"
  | "dcf"
  | "negotiation"
  | "presentation"
  | "ratio"
  | "budget";

export interface FinanceTable {
  title: string;
  columns: string[];
  rows: (string | number)[][];
  note?: string;
}

export interface FinanceStep {
  id: string;
  prompt: string;
  formula: string;
  unit: "percent" | "currency" | "ratio" | "number" | "choice" | "multiple";
  answer: number | string | string[];
  tolerance?: number;
  hint: string;
  explanation: string;
  choices?: string[];
  /** for multiple-select */
  correctChoices?: string[];
  table?: FinanceTable;
}

export interface FinanceTaskDef {
  id: string;
  title: string;
  company: string;
  kind: FinanceTaskKind;
  context: string;
  difficulty: 1 | 2 | 3;
  tables: FinanceTable[];
  steps: FinanceStep[];
  closingExplanation: string[];
  rewardXP: number;
  rewardMoney?: number;
  /** flag set on completion */
  flag?: string;
}

// ----------------------------- Items / economy ----------------------------

export type ItemCategory =
  | "suit"
  | "casual"
  | "shoes"
  | "watch"
  | "glasses"
  | "laptop"
  | "accessory"
  | "collectible"
  | "furniture"
  | "vehicle"
  | "consumable"
  | "document";

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  price: number;
  description: string;
  rarity: "common" | "uncommon" | "rare" | "prestige";
  icon: string;
  cosmeticOnly?: boolean;
  effect?: { energy?: number; reputation?: number; stress?: number };
  appearance?: Partial<OutfitStyle> & { mode?: "formal" | "casual" };
  furniture?: { scene?: SceneId; position?: Vec3; prop?: string; label?: string };
  vehicle?: { speed: number; comfort: number };
  slot?: "jacket" | "shirt" | "pants" | "shoes" | "watch" | "glasses" | "accessory";
  color?: string;
}

export interface InventoryState {
  items: Record<string, number>;
  equipped: {
    formal: OutfitStyle;
    casual: OutfitStyle;
    watch: string | null;
    glasses: string | null;
    accessory: string | null;
  };
  furniture: string[];
  vehicles: string[];
  ownedOutfits: string[];
}

export interface HousingState {
  apartmentId: "studio" | "midtown" | "penthouse";
  upgrades: string[];
  rentPerDay: number;
  comfort: number;
}

export interface EconomyState {
  money: number;
  salaryAnnual: number;
  savings: number;
  dailyExpenses: number;
  lastPayday: number;
  totalEarned: number;
}

export type CareerRank =
  | "Analyst"
  | "Associate"
  | "Senior Analyst"
  | "Manager"
  | "Director"
  | "Vice President"
  | "Managing Director";

// ----------------------------- Player / state -----------------------------

export interface PlayerState {
  name: string;
  background: BackgroundId;
  appearance: Appearance;
  skills: Skills;
  energy: number;
  maxEnergy: number;
  stress: number;
  outfitMode: "formal" | "casual";
  rankIndex: number;
  employeeId: string;
}

export interface ClockState {
  day: number; // 1-based
  minutes: number; // 0..1439
  paused: boolean;
  totalMinutesPlayed: number;
}

export interface MissionLog {
  active: Record<string, ActiveMission>;
  completed: string[];
  failed: string[];
  chapter: number;
  chapterStarted: boolean;
  decisions: Record<string, string>;
  dynamicDefs: Record<string, MissionDef>;
}

export type QualityLevel = "low" | "medium" | "high" | "ultra";
export type ShadowQuality = "off" | "low" | "medium" | "high";
export type TextureQuality = "low" | "medium" | "high";
export type WeatherKind = "clear" | "cloudy" | "overcast" | "rain" | "drizzle";

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambienceVolume: number;
  voiceVolume: number;
  muted: boolean;
  subtitles: boolean;
  /** Graphics preset — drives render scale, shadows, AA, textures and ambient density. */
  quality: QualityLevel;
  shadowQuality: ShadowQuality;
  /** Procedural texture resolution tier (fidelity of canvas-generated maps). */
  textureQuality: TextureQuality;
  antiAliasing: boolean;
  /** 0.7 (near) … 1.3 (far) multiplier for view / draw distance. */
  viewDistance: number;
  /** Enables particles, weather FX, extra crowd and prop life. */
  ambientEffects: boolean;
  weatherEnabled: boolean;
  sensitivity: number;
  invertY: boolean;
  showFps: boolean;
  cameraShake: boolean;
}

export interface GameSave {
  version: number;
  slot: number;
  savedAt: string;
  player: PlayerState;
  clock: ClockState;
  scene: SceneId;
  spawn: string;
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
}

export interface RandomEventDef {
  id: string;
  title: string;
  category: string;
  description: string;
  weight: number;
  minDay?: number;
  minLevel?: number;
  scene?: SceneId;
  choices: {
    id: string;
    text: string;
    effects: EffectOp[];
    result: string;
  }[];
}

export interface SideQuestTemplate {
  id: string;
  title: string;
  brief: string;
  npc: string;
  scene: SceneId;
  objectiveText: string;
  financeTask?: string;
  reward: MissionRewards;
  minDay?: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  body?: string;
  tone: "info" | "success" | "warning" | "relationship" | "money";
  createdAt: number;
  icon?: string;
}

export type PanelId =
  | "none"
  | "inventory"
  | "map"
  | "journal"
  | "pause"
  | "settings"
  | "finance"
  | "dialogue"
  | "wardrobe"
  | "housing"
  | "shop"
  | "missionBrief"
  | "missionComplete"
  | "event"
  | "save"
  | "character"
  | "skills"
  | "controls"
  | "credits"
  | "computer"
  | "elevator"
  | "notice"
  | "atm"
  | "ending";
