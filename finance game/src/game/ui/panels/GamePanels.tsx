"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  HOUSING_TIERS,
  RANK_SALARIES,
  RANKS,
  rankIndexForLevel,
  rankName,
  useGame,
  xpForLevel,
} from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { CHARACTERS, CHARACTER_MAP } from "@/game/data/characters";
import { CHAPTERS, CHAPTER_MAP } from "@/game/data/chapters";
import { FINANCE_TASKS_WITH_PRESENTATION } from "@/game/data/finance";
import { RANDOM_EVENTS, SIDE_QUEST_TEMPLATES, SCENE_TRAVEL } from "@/game/data/events";
import { ITEM_MAP, RARITY_COLORS } from "@/game/data/items";
import { CITY_BUILDINGS } from "@/game/data/scenes/city";
import { SCENE_LIST, getScene } from "@/game/data/scenes";
import { shopStock } from "@/game/systems/interactions";
import { audio } from "@/game/systems/audio";
import { DAY_NAMES, dayOfWeek, formatClock } from "@/game/systems/clock";
import type { ItemDef, RelationshipState, SceneId, SkillId } from "@/game/types";
import { BiStatBar, Btn, EmptyState, Icon, Kicker, PanelShell, Pill, StatBar, inr, inrShort } from "../kit";
import { Portrait } from "../Portrait";

// ---------------------------------------------------------------------------
// shared helpers
// ---------------------------------------------------------------------------

function relTier(rel: RelationshipState | undefined): { label: string; tone: "neutral" | "gold" | "green" | "red" | "violet" | "blue" } {
  if (!rel || !rel.met) return { label: "Not met", tone: "neutral" };
  const score = rel.friendship + rel.trust + rel.respect - Math.max(0, rel.rivalry) * 0.8;
  if (rel.rivalry >= 55 && rel.friendship < 35) return { label: "Rival", tone: "red" };
  if (score >= 95) return { label: "Confidant", tone: "gold" };
  if (score >= 68) return { label: "Ally", tone: "green" };
  if (score >= 42) return { label: "Colleague", tone: "blue" };
  if (score >= 18) return { label: "Acquaintance", tone: "neutral" };
  return { label: rel.rivalry > 30 ? "Rival" : "Stranger", tone: rel.rivalry > 30 ? "red" : "neutral" };
}

const DECISION_LABELS: Record<string, string> = {
  ch4_evidence: "The Atlas files — what you did with the evidence",
  ch5_truth: "The crisis — how you advised the truth be told",
  ch5_comms: "The crisis — the story told to the street",
  ch6_atlas: "Project Atlas — negotiating posture with Lumen",
  ch6_diligence: "Project Atlas — diligence approach at Northbridge",
  ch7_style: "The promotion battle — how you competed with Kabir",
  ch7_offer: "The promotion battle — Kabir's offer",
  ch8_vote: "The executive floor — your recommendation to the board",
  board_vote: "The board's final vote on Project Atlas",
  ch2_rumour: "The rumour mill — how you handled the story",
  ch4_ally: "The CFO alliance — your commitment to Riya",
  ch3_dcf: "The Lumen DCF — the case you defended",
};

function prettyDecision(key: string, value: string): string {
  const v = value.replace(/_/g, " ");
  return v.charAt(0).toUpperCase() + v.slice(1);
}

// ---------------------------------------------------------------------------
// MAP
// ---------------------------------------------------------------------------

const MAP_SCENES: { id: SceneId; label: string; buildingId?: string; hint: string }[] = [
  { id: "city", label: "Meridian District", hint: "The plaza, the fountain and every tower" },
  { id: "hq_lobby", label: "Meridian Capital — Lobby", buildingId: "hq", hint: "Reception · Visitor sign-in" },
  { id: "hq_office", label: "Floor 14 — Corporate Finance", buildingId: "hq", hint: "Your desk · Finance bay · Boardroom" },
  { id: "hq_exec", label: "Floor 32 — Executive Suite", buildingId: "hq", hint: "CEO, CFO and the board" },
  { id: "apartment", label: "Riverside Residences", buildingId: "apartment", hint: "Your apartment · Bed · Wardrobe" },
  { id: "cafe", label: "Brew & Ledger", buildingId: "cafe", hint: "Coffee · Lunch · Community board" },
  { id: "school", label: "Ashford Business School", buildingId: "school", hint: "Meera Khanna · Library · Lectures" },
  { id: "restaurant", label: "Osteria Nove", buildingId: "restaurant", hint: "Strategy dinners · Wine bar" },
  { id: "startup", label: "Launchpad Hub", buildingId: "startup", hint: "Ishita Roy · Lumen Systems" },
  { id: "conference", label: "Conference Centre", buildingId: "conference", hint: "Fintech Summit · Networking" },
  { id: "bank", label: "Northbridge Bank", buildingId: "bank", hint: "ATM · Wealth advisor · Vault" },
  { id: "mall", label: "The Exchange", buildingId: "mall", hint: "Clothing · Furniture · Electronics" },
];

const SCENE_TRAVEL_FALLBACK: Record<SceneId, { spawn: string; cost: number; minutes: number }> = {
  city: { spawn: "plaza", cost: 0, minutes: 10 },
  hq_lobby: { spawn: "entry", cost: 40, minutes: 12 },
  hq_office: { spawn: "lounge", cost: 0, minutes: 5 },
  hq_exec: { spawn: "elevator", cost: 0, minutes: 4 },
  apartment: { spawn: "door", cost: 0, minutes: 10 },
  cafe: { spawn: "entry", cost: 0, minutes: 10 },
  bank: { spawn: "entry", cost: 0, minutes: 12 },
  startup: { spawn: "entry", cost: 0, minutes: 12 },
  school: { spawn: "entry", cost: 0, minutes: 14 },
  conference: { spawn: "entry", cost: 0, minutes: 12 },
  mall: { spawn: "entry", cost: 0, minutes: 12 },
  restaurant: { spawn: "entry", cost: 0, minutes: 12 },
};

export function MapPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const sceneId = useGame((s) => s.scene);
  const discovered = useGame((s) => s.discovered);
  const money = useGame((s) => s.economy.money);
  const fastTravel = useGame((s) => s.fastTravel);
  const [sel, setSel] = useState<SceneId>(sceneId === "hq_office" || sceneId === "hq_exec" ? "hq_lobby" : sceneId);

  const selected = MAP_SCENES.find((m) => m.id === sel) ?? MAP_SCENES[0];
  const travel = SCENE_TRAVEL[sel] ?? SCENE_TRAVEL_FALLBACK[sel];
  const known = sel === "city" || discovered.includes(sel) || sel === sceneId;
  const cost = sel === "city" ? 0 : 40;

  const go = (scene: SceneId) => {
    if (scene === sceneId) {
      closePanel();
      return;
    }
    const t = SCENE_TRAVEL[scene] ?? SCENE_TRAVEL_FALLBACK[scene];
    audio.click();
    fastTravel(scene, t.spawn);
  };

  return (
    <PanelShell
      title="Meridian District"
      kicker="Map & Travel"
      icon="map"
      onClose={closePanel}
      width="max-w-5xl"
      footer={
        <>
          <div className="flex items-center gap-2 text-xs text-white/40">
            <Icon name="wallet" size={13} className="text-gold-300" /> {inr(money)}
            <span className="text-white/20">·</span>
            <span>Cab fare ₹40 · free within your current building</span>
          </div>
          <Btn variant="ghost" size="sm" icon="x" onClick={closePanel}>
            Close
          </Btn>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_260px]">
        {/* schematic district map */}
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#070b12]">
          <svg viewBox="-104 -104 208 208" className="block aspect-square w-full">
            <defs>
              <radialGradient id="mapGlow" cx="50%" cy="50%" r="60%">
                <stop offset="0%" stopColor="#1a2436" />
                <stop offset="100%" stopColor="#070b12" />
              </radialGradient>
              <pattern id="mapGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.035)" strokeWidth="0.4" />
              </pattern>
            </defs>
            <rect x="-104" y="-104" width="208" height="208" fill="url(#mapGlow)" />
            <rect x="-104" y="-104" width="208" height="208" fill="url(#mapGrid)" />
            {/* roads */}
            {[-56, -18, 18, 56].map((p) => (
              <g key={p}>
                <line x1={p} y1={-92} x2={p} y2={92} stroke="rgba(255,255,255,0.05)" strokeWidth="3" />
                <line x1={-92} y1={p} x2={92} y2={p} stroke="rgba(255,255,255,0.05)" strokeWidth="3" />
              </g>
            ))}
            {/* plaza rings */}
            <circle cx="0" cy="4" r="26" fill="none" stroke="rgba(245,207,107,0.12)" strokeWidth="0.7" strokeDasharray="2 3" />
            <circle cx="0" cy="4" r="42" fill="none" stroke="rgba(245,207,107,0.07)" strokeWidth="0.6" strokeDasharray="1 4" />
            <circle cx="0" cy="4" r="4" fill="rgba(90,184,255,0.35)" />
            <text x="0" y="16" textAnchor="middle" fontSize="4" fill="rgba(245,207,107,0.55)" letterSpacing="0.6">
              MERIDIAN PLAZA
            </text>

            {/* city buildings from real world coordinates */}
            {CITY_BUILDINGS.map((b) => {
              const enterable = Boolean(b.enterScene && b.enterScene !== "city");
              const knownBuilding = enterable ? b.enterScene === "city" || discovered.includes(b.enterScene as SceneId) : false;
              const active = enterable && b.enterScene === sel;
              return (
                <g
                  key={b.id}
                  className={enterable ? "cursor-pointer" : ""}
                  onClick={() => {
                    if (!enterable || !b.enterScene) return;
                    const sc = b.enterScene as SceneId;
                    setSel(sc === "hq_lobby" || sc === "hq_office" || sc === "hq_exec" ? "hq_lobby" : sc);
                    audio.hover();
                  }}
                >
                  <rect
                    x={b.x - b.w / 2}
                    y={b.z - b.d / 2}
                    width={b.w}
                    height={b.d}
                    rx="2.4"
                    fill={active ? `${b.accent}45` : knownBuilding ? `${b.accent}22` : "#141c2a"}
                    stroke={active ? b.accent : knownBuilding ? `${b.accent}88` : "rgba(255,255,255,0.08)"}
                    strokeWidth={active ? 1 : 0.6}
                  />
                  <rect x={b.x - b.w / 2} y={b.z - b.d / 2} width={b.w} height="2.2" rx="1" fill={b.accent} opacity={knownBuilding || !enterable ? 0.85 : 0.2} />
                  <text
                    x={b.x}
                    y={b.z + 1.2}
                    textAnchor="middle"
                    fontSize={Math.min(4.6, Math.max(3.2, b.w / 7))}
                    fontWeight="700"
                    fill={knownBuilding || !enterable ? "rgba(255,255,255,0.8)" : "rgba(255,255,255,0.25)"}
                    style={{ pointerEvents: "none" }}
                  >
                    {b.sign ?? b.name}
                  </text>
                  {enterable && knownBuilding && (
                    <text x={b.x} y={b.z + 6} textAnchor="middle" fontSize="3" fill="rgba(255,255,255,0.35)" style={{ pointerEvents: "none" }}>
                      {b.enterScene === "hq_lobby" ? "Lobby · Fl 14 · Fl 32" : "Enterable"}
                    </text>
                  )}
                  {enterable && !knownBuilding && (
                    <text x={b.x} y={b.z + 6} textAnchor="middle" fontSize="3" fill="rgba(255,255,255,0.25)" style={{ pointerEvents: "none" }}>
                      Undiscovered
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 rounded-full border border-white/10 bg-black/50 px-2.5 py-1 text-[10px] text-white/50 backdrop-blur">
            <Icon name="mouse-pointer-click" size={11} className="text-gold-300" /> Click a building to inspect
          </div>
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-3 text-[10px] text-white/35">
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-gold-400/60" /> Discovered</span>
            <span className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-sm bg-white/15" /> Undiscovered</span>
          </div>
        </div>

        {/* right: locations list + detail */}
        <div className="flex flex-col gap-3">
          <div className="rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-4">
            <Kicker className="mb-1">Selected</Kicker>
            <div className="text-sm font-semibold text-white">{selected.label}</div>
            <div className="mt-0.5 text-xs leading-relaxed text-white/45">{selected.hint}</div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="text-[11px] text-white/40">
                {sel === sceneId ? (
                  <span className="flex items-center gap-1 text-emerald-300/80"><Icon name="map-pin" size={12} /> You are here</span>
                ) : known ? (
                  <span>Cab · ~{travel.minutes} min · {cost === 0 ? "Free" : inr(cost)}</span>
                ) : (
                  <span className="text-amber-200/70">Visit on foot to unlock travel</span>
                )}
              </div>
              <Btn
                variant={sel === sceneId ? "ghost" : "gold"}
                size="sm"
                icon={sel === sceneId ? "map-pin" : "navigation"}
                disabled={sel !== sceneId && (!known || money < cost)}
                onClick={() => go(sel)}
              >
                {sel === sceneId ? "Here" : "Travel"}
              </Btn>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
            {MAP_SCENES.map((m) => {
              const isKnown = m.id === "city" || discovered.includes(m.id) || m.id === sceneId;
              const active = m.id === sel;
              return (
                <button
                  key={m.id}
                  onClick={() => {
                    setSel(m.id);
                    audio.hover();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                    active ? "border-gold-500/45 bg-gold-500/[0.08]" : "border-white/[0.06] bg-black/20 hover:border-white/15"
                  }`}
                >
                  <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-lg border ${isKnown ? "border-white/10 bg-white/[0.04] text-gold-300" : "border-white/[0.05] bg-black/30 text-white/20"}`}>
                    <Icon name={isKnown ? "building-2" : m.id === "city" ? "trees" : "lock"} size={13} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-xs font-medium ${isKnown ? "text-white/80" : "text-white/35"}`}>{m.label}</span>
                    <span className="block truncate text-[10px] text-white/30">
                      {m.id === sceneId ? "Current location" : isKnown ? "Discovered" : "Not yet discovered"}
                    </span>
                  </span>
                  {m.id === sceneId && <span className="h-1.5 w-1.5 flex-none rounded-full bg-emerald-400" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// JOURNAL
// ---------------------------------------------------------------------------

export function JournalPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const missions = useGame((s) => s.missions);
  const relationships = useGame((s) => s.relationships);
  const player = useGame((s) => s.player);
  const clock = useGame((s) => s.clock);
  const flags = useGame((s) => s.flags);
  const [tab, setTab] = useState<"missions" | "people" | "chapters" | "decisions">("missions");
  const [person, setPerson] = useState<string>("arjun");

  const game = useGame.getState();
  const chapter = CHAPTER_MAP[missions.chapter];

  const activeMissions = useMemo(() => {
    const order: Record<string, number> = { main: 0, side: 1, dynamic: 2 };
    return Object.keys(missions.active)
      .map((mid) => ({ mid, def: game.getMissionDef(mid), act: missions.active[mid] }))
      .filter((x) => Boolean(x.def))
      .sort((a, b) => (order[a.def!.type] ?? 2) - (order[b.def!.type] ?? 2));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missions.active]);

  const completedMissions = useMemo(() => {
    return missions.completed
      .map((mid) => ({ mid, def: game.getMissionDef(mid) }))
      .filter((x) => Boolean(x.def))
      .reverse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missions.completed, missions.dynamicDefs]);

  const selPerson = CHARACTER_MAP[person];
  const selRel = relationships[person];
  const selTier = relTier(selRel);
  const memories = useMemo(() => [...(selRel?.memories ?? [])].sort((a, b) => b.day - a.day), [selRel]);

  const METRICS: { key: keyof Pick<RelationshipState, "friendship" | "trust" | "respect" | "rivalry" | "influence">; label: string; color: string }[] = [
    { key: "friendship", label: "Friendship", color: "#f0a6c8" },
    { key: "trust", label: "Trust", color: "#5ab8ff" },
    { key: "respect", label: "Respect", color: "#f5cf6b" },
    { key: "rivalry", label: "Rivalry", color: "#ff6b6b" },
    { key: "influence", label: "Influence", color: "#a78bfa" },
  ];

  const decisionEntries = Object.entries(missions.decisions);

  return (
    <PanelShell title="Career Journal" kicker={`Day ${clock.day} · ${DAY_NAMES[dayOfWeek(clock.day)]} · ${formatClock(clock.minutes)}`} icon="book-open" onClose={closePanel} width="max-w-5xl">
      <div className="mb-4 flex gap-1 rounded-xl border border-white/[0.07] bg-black/30 p-1">
        {(
          [
            ["missions", "Missions", "target"],
            ["people", "People", "users"],
            ["chapters", "Chapters", "book-open"],
            ["decisions", "Decisions", "git-branch"],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              audio.hover();
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === id ? "bg-gold-500 text-[#1b1405]" : "text-white/50 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Icon name={icon} size={13} />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {tab === "missions" && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <Kicker>Active assignments · {activeMissions.length}</Kicker>
            {activeMissions.length === 0 && (
              <EmptyState icon="target" title="No active assignments" body="Missions arrive automatically as you progress the story. Explore the district and talk to people." />
            )}
            {activeMissions.map(({ mid, def, act }) => {
              const m = def!;
              const cur = game.currentObjective(mid);
              return (
                <div key={mid} className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone={m.type === "main" ? "gold" : m.type === "side" ? "violet" : "blue"}>
                          {m.type === "main" ? `Chapter ${m.chapter}` : m.type === "side" ? "Side case" : "Favour"}
                        </Pill>
                        {m.deadlineDays && <Pill tone="amber">Day {act.startedDay + m.deadlineDays} deadline</Pill>}
                        <span className="text-[11px] text-white/35">{m.location}</span>
                      </div>
                      <div className="mt-1.5 text-base font-semibold text-white">{m.title}</div>
                    </div>
                    <span className="flex-none rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[10px] text-white/45">
                      {m.giver ? `From ${CHARACTER_MAP[m.giver]?.name.split(" ")[0] ?? "—"}` : "Assigned"}
                    </span>
                  </div>
                  <p className="mt-2 text-[13px] leading-relaxed text-white/55">{m.brief}</p>
                  <div className="mt-3 space-y-1.5">
                    {m.objectives.map((o) => {
                      const done = Boolean(act.objectives[o.id]?.done);
                      const current = cur?.objective.id === o.id && !done;
                      return (
                        <div
                          key={o.id}
                          className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 ${
                            done
                              ? "border-emerald-300/15 bg-emerald-300/[0.04]"
                              : current
                                ? "border-gold-500/30 bg-gold-500/[0.06]"
                                : "border-white/[0.05] bg-white/[0.015]"
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-[5px] border ${
                              done ? "border-emerald-300/50 bg-emerald-300/20 text-emerald-200" : current ? "border-gold-400/70 text-gold-300" : "border-white/15 text-transparent"
                            }`}
                          >
                            <Icon name={done ? "check" : current ? "dot" : "circle"} size={10} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className={`text-xs leading-snug ${done ? "text-white/35 line-through" : current ? "font-medium text-white/90" : "text-white/50"}`}>
                              {o.text}
                              {o.optional && <span className="ml-1.5 text-[10px] uppercase tracking-[0.12em] text-white/30">optional</span>}
                            </div>
                            {current && o.hint && (
                              <div className="mt-0.5 flex items-start gap-1 text-[11px] leading-snug text-gold-200/65">
                                <Icon name="lightbulb" size={11} className="mt-0.5 flex-none" /> {o.hint}
                              </div>
                            )}
                          </div>
                          {current && o.scene && <span className="flex-none text-[10px] text-white/30">{getScene(o.scene).name}</span>}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.05] pt-2.5">
                    {m.rewards.money ? <Pill tone="gold">{inr(m.rewards.money)}</Pill> : null}
                    {m.rewards.xp ? <Pill tone="blue">{m.rewards.xp} XP</Pill> : null}
                    {m.rewards.reputation ? <Pill tone="green">Rep +{m.rewards.reputation}</Pill> : null}
                    {m.rewards.items?.map((it) => (
                      <Pill key={it} tone="neutral">{ITEM_MAP[it]?.name ?? it}</Pill>
                    ))}
                    {m.rewards.skillPoints ? <Pill tone="violet">+{m.rewards.skillPoints} skill point</Pill> : null}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-3">
            <Kicker>Completed · {completedMissions.length}</Kicker>
            <div className="max-h-[430px] space-y-2 overflow-y-auto pr-1">
              {completedMissions.length === 0 && <div className="rounded-xl border border-white/[0.05] bg-black/20 p-4 text-xs text-white/40">Nothing completed yet. Your first review is waiting on Floor 14.</div>}
              {completedMissions.map(({ mid, def }) => {
                const m = def!;
                return (
                  <div key={mid} className="flex items-start gap-2.5 rounded-xl border border-white/[0.05] bg-black/20 px-3 py-2.5">
                    <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full border border-emerald-300/30 bg-emerald-300/10 text-emerald-300">
                      <Icon name="check" size={11} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white/70">{m.title}</div>
                      <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-white/35">{m.completionText}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <Kicker>Next chapter</Kicker>
            <div className="rounded-2xl border border-white/[0.06] bg-black/25 p-4">
              {chapter && (
                <>
                  <div className="text-xs font-semibold text-gold-300/80">
                    Chapter {chapter.number} · {chapter.title}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {chapter.mainMissions.map((mid) => {
                      const d = missions.completed.includes(mid);
                      return (
                        <span key={mid} className={`rounded-md border px-2 py-0.5 text-[10px] ${d ? "border-emerald-300/25 bg-emerald-300/[0.06] text-emerald-200/80" : "border-white/10 bg-white/[0.03] text-white/45"}`}>
                          {d ? "✓ " : ""}
                          {game.getMissionDef(mid)?.title ?? mid}
                        </span>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "people" && (
        <div className="grid gap-5 md:grid-cols-[240px_minmax(0,1fr)]">
          <div className="max-h-[520px] space-y-1.5 overflow-y-auto pr-1">
            {CHARACTERS.map((c) => {
              const r = relationships[c.id];
              const t = relTier(r);
              const active = person === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setPerson(c.id);
                    audio.hover();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${
                    active ? "border-gold-500/45 bg-gold-500/[0.08]" : "border-white/[0.05] bg-black/20 hover:border-white/15"
                  }`}
                >
                  <Portrait appearance={c.appearance} size={36} accent={c.accentColor} rounded="rounded-lg" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-white/85">{c.name}</span>
                    <span className="block truncate text-[10px] text-white/35">{c.role}</span>
                  </span>
                  {r?.met && <span className="h-1.5 w-1.5 flex-none rounded-full" style={{ background: t.tone === "red" ? "#ff6b6b" : t.tone === "gold" ? "#f5cf6b" : t.tone === "green" ? "#48d597" : "#5ab8ff" }} />}
                </button>
              );
            })}
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-5">
            <div className="flex items-start gap-4">
              <Portrait appearance={selPerson.appearance} size={78} accent={selPerson.accentColor} rounded="rounded-2xl" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-lg font-semibold text-white">{selPerson.name}</span>
                  <Pill tone={selTier.tone}>{selTier.label}</Pill>
                  {selRel?.met && <Pill tone="neutral">{selRel.talks} conversation{selRel.talks === 1 ? "" : "s"}</Pill>}
                </div>
                <div className="text-xs text-white/45">
                  {selPerson.role} · {selPerson.profession} · Age {selPerson.age}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {selPerson.personality.map((p) => (
                    <span key={p} className="rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-white/45">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-white/55">{selPerson.background}</p>

            {!selRel?.met ? (
              <div className="mt-4 rounded-xl border border-dashed border-white/10 bg-black/20 px-4 py-5 text-center text-xs text-white/35">
                You haven't met {selPerson.name.split(" ")[0]} yet. Find them in the district and introduce yourself.
              </div>
            ) : (
              <>
                <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                  {METRICS.map((m) => (
                    <div key={m.key} className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2">
                      <div className="mb-1 flex items-center justify-between text-[11px]">
                        <span className="text-white/50">{m.label}</span>
                        <span className="font-mono" style={{ color: m.color }}>
                          {Math.round(selRel[m.key])}
                        </span>
                      </div>
                      <StatBar value={selRel[m.key]} max={100} color={m.color} height={4} />
                    </div>
                  ))}
                </div>
                {selRel.lastTalkDay > 0 && (
                  <div className="mt-2.5 text-[11px] text-white/35">
                    Last spoke on Day {selRel.lastTalkDay}. Catch up with them once a day to build the relationship.
                  </div>
                )}
                <div className="mt-4">
                  <Kicker className="mb-2">Remembered moments</Kicker>
                  {memories.length === 0 ? (
                    <div className="rounded-xl border border-white/[0.05] bg-black/20 p-3 text-xs text-white/35">
                      No shared memories yet. Conversations, favours and choices get remembered here.
                    </div>
                  ) : (
                    <div className="max-h-[200px] space-y-1.5 overflow-y-auto pr-1">
                      {memories.map((mem) => (
                        <div key={mem.id} className="flex items-start gap-2.5 rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2">
                          <span
                            className="mt-1 h-1.5 w-1.5 flex-none rounded-full"
                            style={{ background: mem.sentiment === "positive" ? "#48d597" : mem.sentiment === "negative" ? "#ff6b6b" : "#9aa4b2" }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs leading-snug text-white/70">{mem.summary}</div>
                            <div className="mt-0.5 text-[10px] text-white/30">Day {mem.day}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === "chapters" && (
        <div className="space-y-2.5">
          {CHAPTERS.map((c) => {
            const isCurrent = c.number === missions.chapter;
            const isDone = c.mainMissions.every((m) => missions.completed.includes(m));
            const unlocked = c.number <= missions.chapter;
            return (
              <div
                key={c.number}
                className={`rounded-2xl border p-4 ${
                  isCurrent ? "border-gold-500/35 bg-gold-500/[0.05]" : isDone ? "border-white/[0.07] bg-black/25" : unlocked ? "border-white/[0.06] bg-black/20" : "border-white/[0.04] bg-black/10 opacity-55"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`font-mono text-[11px] ${isCurrent ? "text-gold-300" : "text-white/35"}`}>CH {String(c.number).padStart(2, "0")}</span>
                  <span className="text-sm font-semibold text-white/85">{unlocked ? c.title : "Locked chapter"}</span>
                  {isCurrent && <Pill tone="gold">Current</Pill>}
                  {isDone && !isCurrent && <Pill tone="green">Completed</Pill>}
                  {isCurrent && !missions.chapterStarted && <Pill tone="amber">Opening scene pending</Pill>}
                </div>
                {unlocked && (
                  <>
                    <div className="mt-1 text-[11px] uppercase tracking-[0.14em] text-white/30">{c.subtitle}</div>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">{c.summary}</p>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {c.mainMissions.map((mid) => {
                        const d = missions.completed.includes(mid);
                        const def = missions.dynamicDefs[mid] ?? useGame.getState().getMissionDef(mid);
                        return (
                          <span key={mid} className={`rounded-md border px-2 py-0.5 text-[10px] ${d ? "border-emerald-300/25 bg-emerald-300/[0.06] text-emerald-200/80" : "border-white/10 bg-white/[0.03] text-white/45"}`}>
                            {d ? "✓ " : ""}
                            {def?.title ?? mid}
                          </span>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            );
          })}
          {Object.values(missions.dynamicDefs).length > 0 && (
            <div className="pt-1">
              <Kicker className="mb-2">Favours & side cases taken on</Kicker>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(missions.dynamicDefs).map((d) => (
                  <Pill key={d.id} tone={missions.completed.includes(d.id) ? "green" : "violet"}>
                    {d.title}
                  </Pill>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "decisions" && (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-white/40">
            Every consequential choice is written here. The board remembers, and the ending you reach depends on the pattern of your decisions — not a single answer.
          </p>
          {decisionEntries.length === 0 ? (
            <EmptyState icon="git-branch" title="No decisions recorded yet" body="As you navigate office politics and the Atlas deal, the choices you make will appear here." />
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {decisionEntries.map(([k, v]) => (
                <div key={k} className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">{DECISION_LABELS[k] ?? k.replace(/_/g, " ")}</div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <Icon name="git-commit-horizontal" size={14} className="text-gold-300" />
                    <span className="text-sm font-medium text-white/85">{prettyDecision(k, v)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="rounded-2xl border border-white/[0.06] bg-black/20 p-4">
            <Kicker className="mb-2">Reputation standing</Kicker>
            <div className="flex items-center gap-3">
              <StatBar value={useGame.getState().reputation} max={100} color="#5ab8ff" height={6} className="flex-1" />
              <span className="font-mono text-xs text-sky-200">{Math.round(useGame.getState().reputation)} / 100</span>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-white/35">
              Integrity earns respect. Shortcuts earn speed. Some choices in the final chapters check your reputation, and the independent directors read it closely.
            </p>
          </div>
        </div>
      )}
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// INVENTORY / BRIEFCASE
// ---------------------------------------------------------------------------

type InvTab = "gear" | "consumables" | "documents" | "home";

function ItemRow({
  item,
  qty,
  selected,
  onSelect,
  badge,
}: {
  item: ItemDef;
  qty: number;
  selected: boolean;
  onSelect: () => void;
  badge?: React.ReactNode;
}) {
  return (
    <button
      onClick={onSelect}
      className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition ${
        selected ? "border-gold-500/45 bg-gold-500/[0.07]" : "border-white/[0.06] bg-black/20 hover:border-white/15"
      }`}
    >
      <span
        className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border"
        style={{ borderColor: `${RARITY_COLORS[item.rarity]}44`, background: `${RARITY_COLORS[item.rarity]}12`, color: RARITY_COLORS[item.rarity] }}
      >
        <Icon name={item.icon} size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-xs font-semibold text-white/85">{item.name}</span>
          {qty > 1 && <span className="font-mono text-[10px] text-white/40">×{qty}</span>}
          {badge}
        </span>
        <span className="block truncate text-[10px] text-white/35">{item.category} · {item.rarity}</span>
      </span>
    </button>
  );
}

export function InventoryPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const openPanel = useUI((s) => s.openPanel);
  const inventory = useGame((s) => s.inventory);
  const player = useGame((s) => s.player);
  const economy = useGame((s) => s.economy);
  const [tab, setTab] = useState<InvTab>("gear");
  const [selected, setSelected] = useState<string>(() => {
    const first = Object.keys(inventory.items)[0];
    return first ?? "";
  });

  const gearItems = useMemo(
    () =>
      Object.entries(inventory.items)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => ({ id, qty, item: ITEM_MAP[id] }))
        .filter((x): x is { id: string; qty: number; item: ItemDef } => Boolean(x.item))
        .filter((x) => ["suit", "casual", "shoes", "watch", "glasses", "accessory", "laptop"].includes(x.item.category)),
    [inventory.items]
  );
  const consumables = useMemo(
    () =>
      Object.entries(inventory.items)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => ({ id, qty, item: ITEM_MAP[id] }))
        .filter((x): x is { id: string; qty: number; item: ItemDef } => Boolean(x.item))
        .filter((x) => x.item.category === "consumable"),
    [inventory.items]
  );
  const documents = useMemo(
    () =>
      Object.entries(inventory.items)
        .filter(([, qty]) => qty > 0)
        .map(([id, qty]) => ({ id, qty, item: ITEM_MAP[id] }))
        .filter((x): x is { id: string; qty: number; item: ItemDef } => Boolean(x.item))
        .filter((x) => ["document", "collectible"].includes(x.item.category)),
    [inventory.items]
  );
  const homeItems = useMemo(() => {
    const out: { id: string; qty: number; item: ItemDef }[] = [];
    for (const id of inventory.furniture) {
      const it = ITEM_MAP[id];
      if (it) out.push({ id, qty: 1, item: it });
    }
    for (const id of inventory.vehicles) {
      const it = ITEM_MAP[id];
      if (it) out.push({ id, qty: 1, item: it });
    }
    return out;
  }, [inventory.furniture, inventory.vehicles]);

  const list = tab === "gear" ? gearItems : tab === "consumables" ? consumables : tab === "documents" ? documents : homeItems;
  const selItem = selected ? ITEM_MAP[selected] : undefined;
  const selQty = selected ? inventory.items[selected] ?? 0 : 0;
  const isFurniture = selected ? inventory.furniture.includes(selected) : false;
  const isVehicle = selected ? inventory.vehicles.includes(selected) : false;

  const equippedIds = [inventory.equipped.watch, inventory.equipped.glasses, inventory.equipped.accessory].filter(Boolean) as string[];

  const canEquip = (it: ItemDef) => Boolean(it.appearance || it.category === "watch" || it.category === "glasses" || it.category === "accessory");
  const canUse = (it: ItemDef) => it.category === "consumable" && Boolean(it.effect) && (selQty > 0 || it.id.startsWith("gift_"));
  const canSell = (it: ItemDef) =>
    !["document", "collectible", "furniture", "vehicle"].includes(it.category) &&
    !["suit_charcoal", "shirt_white", "shoes_oxford", "casual_hoodie", "laptop_standard"].includes(it.id) &&
    selQty > 0;

  const tabs: { id: InvTab; label: string; icon: string; count: number }[] = [
    { id: "gear", label: "Wardrobe", icon: "shirt", count: gearItems.length },
    { id: "consumables", label: "Provisions", icon: "coffee", count: consumables.length },
    { id: "documents", label: "Documents", icon: "file-text", count: documents.length },
    { id: "home", label: "Home & Garage", icon: "home", count: homeItems.length },
  ];

  return (
    <PanelShell
      title="Briefcase"
      kicker={`${player.name || "Analyst"} · ${rankName(useGame.getState().careerLevel)}`}
      icon="briefcase"
      onClose={closePanel}
      width="max-w-5xl"
      footer={
        <>
          <div className="flex items-center gap-2 text-xs text-white/40">
            <Icon name="wallet" size={13} className="text-gold-300" /> {inr(economy.money)}
            <span className="text-white/20">·</span>
            <span>Cash on hand</span>
          </div>
          <Btn variant="ghost" size="sm" icon="shopping-bag" onClick={() => openPanel("shop", "clothing")}>
            Visit Aster &amp; Co.
          </Btn>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <div className="mb-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  audio.hover();
                }}
                className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition ${
                  tab === t.id ? "border-gold-500/45 bg-gold-500/[0.08] text-gold-200" : "border-white/[0.06] bg-black/20 text-white/45 hover:border-white/15"
                }`}
              >
                <Icon name={t.icon} size={16} />
                {t.label}
                <span className="font-mono text-[9px] text-white/30">{t.count}</span>
              </button>
            ))}
          </div>
          <div className="max-h-[380px] space-y-1.5 overflow-y-auto pr-1">
            {list.length === 0 && (
              <EmptyState
                icon="briefcase"
                title="Nothing here yet"
                body={tab === "home" ? "Buy furniture and vehicles at The Exchange or Meridian Motors to fill this space." : "Items you pick up, win or buy will appear here."}
              />
            )}
            {list.map(({ id, qty, item }) => (
              <ItemRow
                key={id}
                item={item}
                qty={qty}
                selected={selected === id}
                onSelect={() => {
                  setSelected(id);
                  audio.hover();
                }}
                badge={
                  equippedIds.includes(id) ? (
                    <Pill tone="green">Equipped</Pill>
                  ) : id.startsWith("furn_") && isFurniture ? (
                    <Pill tone="blue">In apartment</Pill>
                  ) : isVehicle && inventory.vehicles.includes(id) ? (
                    <Pill tone="blue">Parked</Pill>
                  ) : undefined
                }
              />
            ))}
          </div>
        </div>

        {/* detail */}
        <div className="flex flex-col rounded-2xl border border-white/[0.07] bg-black/25 p-4">
          {selItem ? (
            <>
              <div className="mb-3 flex items-center gap-3">
                <span
                  className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl border"
                  style={{ borderColor: `${RARITY_COLORS[selItem.rarity]}55`, background: `${RARITY_COLORS[selItem.rarity]}14`, color: RARITY_COLORS[selItem.rarity] }}
                >
                  <Icon name={selItem.icon} size={26} />
                </span>
                <div className="min-w-0">
                  <div className="text-base font-semibold leading-tight text-white">{selItem.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Pill tone={selItem.rarity === "prestige" ? "gold" : selItem.rarity === "rare" ? "blue" : selItem.rarity === "uncommon" ? "green" : "neutral"}>
                      {selItem.rarity}
                    </Pill>
                    <span className="text-[11px] capitalize text-white/35">{selItem.category}</span>
                  </div>
                </div>
              </div>
              <p className="text-[13px] leading-relaxed text-white/60">{selItem.description}</p>
              <div className="mt-3 space-y-1.5 text-[11px]">
                {selItem.cosmeticOnly && (
                  <div className="flex items-center gap-1.5 text-sky-200/70">
                    <Icon name="info" size={12} /> Cosmetic only — never affects stats or outcomes.
                  </div>
                )}
                {selItem.effect?.energy && (
                  <div className="flex items-center gap-1.5 text-amber-200/80">
                    <Icon name="zap" size={12} /> Restores {selItem.effect.energy} energy
                  </div>
                )}
                {selItem.effect?.stress && <div className="text-rose-200/75">Stress {selItem.effect.stress > 0 ? "+" : ""}{selItem.effect.stress}</div>}
                {selItem.effect?.reputation && <div className="text-emerald-200/80">Reputation +{selItem.effect.reputation}</div>}
                {selItem.furniture && (
                  <div className="flex items-center gap-1.5 text-blue-200/75">
                    <Icon name="sofa" size={12} /> Shown in your apartment
                  </div>
                )}
                {selItem.vehicle && (
                  <div className="flex items-center gap-1.5 text-blue-200/75">
                    <Icon name="car" size={12} /> Speed {selItem.vehicle.speed} · Comfort {selItem.vehicle.comfort}
                  </div>
                )}
                {selQty > 0 && <div className="text-white/35">Owned: {selQty}</div>}
                {isFurniture && <div className="text-white/35">Installed in your apartment</div>}
                {isVehicle && <div className="text-white/35">In your garage</div>}
              </div>
              <div className="mt-auto space-y-2 pt-4">
                {canEquip(selItem) && selQty > 0 && (
                  <Btn
                    variant="gold"
                    size="sm"
                    icon="shirt"
                    className="w-full"
                    onClick={() => {
                      useGame.getState().equipItem(selItem.id);
                    }}
                  >
                    {equippedIds.includes(selItem.id) ? "Equipped · re-equip" : "Equip"}
                  </Btn>
                )}
                {canUse(selItem) && (
                  <Btn
                    variant="ghost"
                    size="sm"
                    icon="sparkles"
                    className="w-full"
                    onClick={() => {
                      useGame.getState().useItem(selItem.id);
                    }}
                  >
                    Use
                  </Btn>
                )}
                {canSell(selItem) && (
                  <Btn
                    variant="subtle"
                    size="sm"
                    icon="coins"
                    className="w-full"
                    onClick={() => {
                      if (useGame.getState().sellItem(selItem.id)) {
                        if ((useGame.getState().inventory.items[selItem.id] ?? 0) <= 0) setSelected("");
                      }
                    }}
                  >
                    Sell for {inr(Math.round(selItem.price * 0.5))}
                  </Btn>
                )}
                {!canEquip(selItem) && !canUse(selItem) && !canSell(selItem) && (
                  <div className="rounded-xl border border-white/[0.05] bg-black/20 px-3 py-2 text-center text-[11px] text-white/30">
                    {selItem.category === "document" || selItem.category === "collectible" ? "Keepsake — cannot be sold." : "Nothing to do with this item right now."}
                  </div>
                )}
              </div>
            </>
          ) : (
            <EmptyState icon="mouse-pointer-click" title="Select an item" body="Pick something from your briefcase to inspect, equip, use or sell." />
          )}
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-white/35">Current outfit</div>
              <div className="text-xs font-medium capitalize text-white/75">{player.outfitMode === "formal" ? "Office formal" : "Off-duty casual"}</div>
            </div>
            <div className="flex gap-1">
              {(["formal", "casual"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => useGame.getState().setOutfitMode(m)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold capitalize transition ${
                    player.outfitMode === m ? "border-gold-400/60 bg-gold-500/15 text-gold-200" : "border-white/10 text-white/45 hover:text-white"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// WARDROBE
// ---------------------------------------------------------------------------

export function WardrobePanel() {
  const closePanel = useUI((s) => s.closePanel);
  const openPanel = useUI((s) => s.openPanel);
  const player = useGame((s) => s.player);
  const inventory = useGame((s) => s.inventory);
  const money = useGame((s) => s.economy.money);

  const equippables = Object.entries(inventory.items)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ id, qty, item: ITEM_MAP[id] }))
    .filter((x): x is { id: string; qty: number; item: ItemDef } => Boolean(x.item))
    .filter((x) => x.item.appearance || ["watch", "glasses", "accessory"].includes(x.item.category));

  return (
    <PanelShell
      title="Wardrobe"
      kicker="Riverside Residences"
      icon="shirt"
      onClose={closePanel}
      width="max-w-4xl"
      footer={
        <>
          <div className="text-xs text-white/40">Wardrobe is cosmetic only — no outfit changes your stats.</div>
          <Btn variant="ghost" size="sm" icon="shopping-bag" onClick={() => openPanel("shop", "clothing")}>
            Shop new clothes
          </Btn>
        </>
      }
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-2 gap-3">
          {(["formal", "casual"] as const).map((m) => {
            const active = player.outfitMode === m;
            return (
              <button
                key={m}
                onClick={() => useGame.getState().setOutfitMode(m)}
                className={`rounded-2xl border p-3 text-center transition ${
                  active ? "border-gold-500/50 bg-gold-500/[0.07]" : "border-white/[0.07] bg-black/25 hover:border-white/20"
                }`}
              >
                <Portrait appearance={player.appearance} outfitMode={m} size={112} accent="#e3b341" rounded="rounded-2xl" className="mx-auto" />
                <div className="mt-2.5 text-xs font-semibold capitalize text-white/85">{m === "formal" ? "Office formal" : "Off-duty casual"}</div>
                <div className="mt-0.5 text-[10px] text-white/35">{active ? "Currently wearing" : "Tap to wear"}</div>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col rounded-2xl border border-white/[0.07] bg-black/25 p-4">
          <Kicker className="mb-2.5">Owned pieces you can wear</Kicker>
          <div className="max-h-[330px] space-y-1.5 overflow-y-auto pr-1">
            {equippables.length === 0 && <div className="rounded-xl border border-dashed border-white/10 p-4 text-center text-xs text-white/35">No wearable extras yet. Visit Aster &amp; Co. at The Exchange.</div>}
            {equippables.map(({ id, item }) => {
              const equipped = [inventory.equipped.watch, inventory.equipped.glasses, inventory.equipped.accessory].includes(id);
              const isOutfit = Boolean(item.appearance);
              return (
                <div key={id} className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 ${equipped ? "border-emerald-300/25 bg-emerald-300/[0.05]" : "border-white/[0.06] bg-black/20"}`}>
                  <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-white/10 bg-white/[0.03]" style={{ color: RARITY_COLORS[item.rarity] }}>
                    <Icon name={item.icon} size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-white/85">{item.name}</div>
                    <div className="text-[10px] text-white/35">
                      {isOutfit ? `Outfit · ${item.appearance?.mode === "casual" ? "casual" : "formal"}` : item.slot ?? item.category}
                    </div>
                  </div>
                  <Btn
                    size="sm"
                    variant={equipped ? "subtle" : "gold"}
                    onClick={() => useGame.getState().equipItem(id)}
                  >
                    {equipped ? "Worn" : isOutfit ? "Wear" : "Equip"}
                  </Btn>
                </div>
              );
            })}
          </div>
          <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] leading-relaxed text-white/40">
            <span className="text-white/65">Wallet:</span> {inr(money)}. New suits, shirts, shoes, watches and glasses are sold at Aster &amp; Co. in Meridian Mall. Equipping a piece updates your look everywhere — including dialogue portraits and cutscenes.
          </div>
        </div>
      </div>
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// HOUSING
// ---------------------------------------------------------------------------

export function HousingPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const housing = useGame((s) => s.housing);
  const money = useGame((s) => s.economy.money);
  const moveApartment = useGame((s) => s.moveApartment);

  return (
    <PanelShell
      title="Riverside Residences"
      kicker="Apartment Manager · Housing"
      icon="home"
      onClose={closePanel}
      width="max-w-4xl"
      footer={
        <>
          <div className="text-xs text-white/40">Rent is charged automatically at the end of each weekday.</div>
          <div className="flex items-center gap-2 text-xs">
            <Icon name="wallet" size={13} className="text-gold-300" />
            <span className="font-mono text-gold-200">{inr(money)}</span>
          </div>
        </>
      }
    >
      <div className="mb-4 rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Kicker>Current home</Kicker>
            <div className="mt-1 text-base font-semibold text-white">{HOUSING_TIERS.find((t) => t.id === housing.apartmentId)?.scenesLabel ?? "Riverside Studio"}</div>
          </div>
          <div className="flex gap-2">
            <Pill tone="gold">Rent {inr(housing.rentPerDay)}/day</Pill>
            <Pill tone="blue">Comfort {housing.comfort}/3</Pill>
          </div>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-white/45">
          A more comfortable home restores more stress when you sleep and gives you a better start to the day. Furniture you buy at The Exchange appears in your apartment automatically.
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {HOUSING_TIERS.map((t) => {
          const current = housing.apartmentId === t.id;
          const canAfford = money >= t.cost;
          return (
            <div key={t.id} className={`flex flex-col rounded-2xl border p-4 ${current ? "border-gold-500/45 bg-gold-500/[0.06]" : "border-white/[0.07] bg-black/25"}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-white">{t.name}</div>
                  <div className="mt-0.5 text-[11px] text-white/40">{t.scenesLabel}</div>
                </div>
                {current && <Pill tone="green">Living here</Pill>}
              </div>
              <p className="mt-2.5 flex-1 text-xs leading-relaxed text-white/55">{t.description}</p>
              <div className="mt-3 space-y-1.5 text-[11px]">
                <div className="flex justify-between text-white/45">
                  <span>Rent</span>
                  <span className="font-mono text-gold-200/85">{inr(t.rentPerDay)}/day</span>
                </div>
                <div className="flex justify-between text-white/45">
                  <span>Comfort</span>
                  <span className="font-mono text-sky-200/85">{t.comfort}/3</span>
                </div>
                <div className="flex justify-between text-white/45">
                  <span>Deposit</span>
                  <span className="font-mono text-white/70">{t.cost === 0 ? "—" : inr(t.cost)}</span>
                </div>
              </div>
              <Btn
                className="mt-3.5 w-full"
                size="sm"
                variant={current ? "subtle" : canAfford ? "gold" : "ghost"}
                disabled={current || !canAfford}
                icon={current ? "check" : "key-round"}
                onClick={() => moveApartment(t.id)}
              >
                {current ? "Current home" : t.cost === 0 ? "Move in" : canAfford ? `Move in · ${inr(t.cost)}` : `Need ${inr(t.cost - money)} more`}
              </Btn>
            </div>
          );
        })}
      </div>
      {housing.upgrades.length > 0 && (
        <div className="mt-4">
          <Kicker className="mb-2">Furniture owned · {housing.upgrades.length}</Kicker>
          <div className="flex flex-wrap gap-1.5">
            {housing.upgrades.map((id) => (
              <Pill key={id} tone="blue">{ITEM_MAP[id]?.name ?? id}</Pill>
            ))}
          </div>
        </div>
      )}
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// SKILLS & CAREER
// ---------------------------------------------------------------------------

const SKILL_META: Record<SkillId, { label: string; icon: string; color: string; desc: string }> = {
  finance: { label: "Finance", icon: "trending-up", color: "#f5cf6b", desc: "Technical modelling, valuation and accounting. Raises finance lab rewards and unlocks sharper advice." },
  communication: { label: "Communication", icon: "message-square-text", color: "#5ab8ff", desc: "Presenting, persuading and negotiating. Helps in boardroom conversations and salary talks." },
  leadership: { label: "Leadership", icon: "users", color: "#a78bfa", desc: "Running teams and building coalitions. Matters as you move toward the manager's chair." },
  tech: { label: "Tech & Data", icon: "cpu", color: "#48d597", desc: "Working with data rooms, dashboards and systems. Useful for diligence and analytical work." },
};

export function SkillsPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const player = useGame((s) => s.player);
  const skillPoints = useGame((s) => s.skillPoints);
  const careerLevel = useGame((s) => s.careerLevel);
  const xp = useGame((s) => s.xp);
  const economy = useGame((s) => s.economy);
  const spendSkillPoint = useGame((s) => s.spendSkillPoint);
  const need = xpForLevel(careerLevel);
  const rank = rankName(careerLevel);
  const rankIdx = rankIndexForLevel(careerLevel);

  return (
    <PanelShell
      title="Skills & Career"
      kicker="Ashford Career Development"
      icon="sparkles"
      onClose={closePanel}
      width="max-w-3xl"
      footer={
        <>
          <div className="text-xs text-white/40">Earn skill points from chapters and major milestones.</div>
          <Pill tone={skillPoints > 0 ? "gold" : "neutral"}>{skillPoints} point{skillPoints === 1 ? "" : "s"} available</Pill>
        </>
      }
    >
      <div className="mb-5 rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Kicker>Current position</Kicker>
            <div className="mt-1 text-xl font-semibold text-white">{rank}</div>
            <div className="text-xs text-white/45">Level {careerLevel} · {player.employeeId} · {player.name || "Analyst"}</div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">Base salary</div>
            <div className="font-mono text-sm text-gold-200">{inr(economy.salaryAnnual)} / yr</div>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <StatBar value={xp} max={need} color="#f5cf6b" height={6} className="flex-1" />
          <span className="font-mono text-[11px] text-white/45">{xp} / {need} XP to level {careerLevel + 1}</span>
        </div>
      </div>

      <div className="space-y-2.5">
        {(Object.keys(SKILL_META) as SkillId[]).map((key) => {
          const meta = SKILL_META[key];
          const val = player.skills[key];
          const canSpend = skillPoints > 0 && val < 10;
          return (
            <div key={key} className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-black/25 p-4">
              <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border" style={{ borderColor: `${meta.color}44`, background: `${meta.color}12`, color: meta.color }}>
                <Icon name={meta.icon} size={20} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-white">{meta.label}</span>
                  <span className="font-mono text-xs" style={{ color: meta.color }}>{val} / 10</span>
                </div>
                <div className="mt-1.5 flex gap-0.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < val ? meta.color : "rgba(255,255,255,0.08)" }} />
                  ))}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-white/40">{meta.desc}</p>
              </div>
              <Btn
                size="sm"
                variant={canSpend ? "gold" : "ghost"}
                icon="plus"
                disabled={!canSpend}
                onClick={() => spendSkillPoint(key)}
              >
                {val >= 10 ? "Max" : "Improve"}
              </Btn>
            </div>
          );
        })}
      </div>

      <div className="mt-4 rounded-2xl border border-white/[0.06] bg-black/20 p-4">
        <Kicker className="mb-2">Career ladder</Kicker>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          {RANKS.map((r, i) => (
            <span key={r} className={`flex items-center gap-1.5`}>
              <span className={`rounded-lg border px-2 py-1 ${i === rankIdx ? "border-gold-400/60 bg-gold-500/15 text-gold-200" : i < rankIdx ? "border-emerald-300/20 bg-emerald-300/[0.05] text-emerald-200/60" : "border-white/[0.07] text-white/35"}`}>
                {r}
              </span>
              {i < RANKS.length - 1 && <Icon name="chevron-right" size={11} className="text-white/20" />}
            </span>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-white/35">
          Ranks rise with your career level (every two levels). Each rank raises your base salary — starting at {inr(RANK_SALARIES[0])} and reaching {inr(RANK_SALARIES[RANKS.length - 1])} as Managing Director.
        </p>
      </div>
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// COMPUTER (workstation hub)
// ---------------------------------------------------------------------------

const INBOX_MAIL: Record<number, { from: string; subject: string; body: string }[]> = {
  1: [
    { from: "Ananya Desai · People Team", subject: "Welcome to Meridian Capital", body: "Your badge is ready at reception. Vikram Malhotra likes punctuality and dislikes surprises — plan accordingly. Coffee is on Floor 14." },
    { from: "IT Helpdesk", subject: "Workstation credentials", body: "Your Floor 14 terminal is live. Use it to open the finance labs from your briefcase whenever you need to brush up." },
  ],
  2: [{ from: "Riya Kapoor · CFO", subject: "Read the footnotes", body: "The people who survive here are the ones who read past the headline number. Keep your models boring and your questions sharp." }],
  3: [{ from: "Meera Khanna · IB Mentor", subject: "Lumen Systems", body: "The DCF is only as good as its terminal value. Build the model, then defend the assumptions — not the output." }],
  4: [{ from: "Ananya Desai · People Team", subject: "A word to the wise", body: "If you hear something about restructuring, come and ask me directly. Half the floor is running on rumours and bad coffee." }],
  5: [{ from: "Riya Kapoor · CFO", subject: "Hurdle rates in a storm", body: "When the market reprices risk, yesterday's WACC is fiction. Recalculate before the board call." }],
  6: [{ from: "Arjun Mehta · CEO", subject: "Project Atlas", body: "Everyone in this building has an opinion on Lumen. I need someone who can separate the synergies from the story." }],
  7: [{ from: "Vikram Malhotra · Head of Corporate Finance", subject: "One seat", body: "I'm retiring. There is one manager's chair and two of you circling it. Compete on the work — or don't compete at all." }],
  8: [{ from: "Sanjay Mehta · Board Chair", subject: "The board will see you now", body: "The floor is yours, Analyst. Bring the numbers and leave the spin at the door." }],
};

export function ComputerPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const openFinance = useUI((s) => s.openFinance);
  const financeCompleted = useGame((s) => s.financeCompleted);
  const missions = useGame((s) => s.missions);
  const clock = useGame((s) => s.clock);
  const [tab, setTab] = useState<"labs" | "favours" | "mail">("labs");

  const labs = FINANCE_TASKS_WITH_PRESENTATION;
  const activeDyn = Object.keys(missions.active).filter((k) => k.startsWith("dyn_"));

  const startFavour = (tid: string) => {
    audio.click();
    useGame.getState().startSideQuest(tid);
  };

  return (
    <PanelShell title="Workstation" kicker="Meridian OS · Meridian Capital" icon="monitor" onClose={closePanel} width="max-w-4xl" accent="#5ab8ff">
      <div className="mb-4 flex gap-1 rounded-xl border border-white/[0.07] bg-black/30 p-1">
        {(
          [
            ["labs", "Finance labs", "graduation-cap"],
            ["favours", "Side requests", "clipboard-list"],
            ["mail", "Inbox", "mail"],
          ] as const
        ).map(([id, label, icon]) => (
          <button
            key={id}
            onClick={() => {
              setTab(id);
              audio.hover();
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              tab === id ? "bg-signal-blue/20 text-sky-200 ring-1 ring-signal-blue/35" : "text-white/50 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Icon name={icon} size={13} /> {label}
          </button>
        ))}
      </div>

      {tab === "labs" && (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-white/45">
            The Meridian learning library. Every lab teaches a real finance method with step-by-step feedback and free hints. First completions pay cash, XP and a Finance skill increase; replays pay reduced XP only.
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {labs.map((t) => {
              const done = Boolean(financeCompleted[t.id]);
              return (
                <div key={t.id} className={`flex flex-col rounded-2xl border p-4 ${done ? "border-emerald-300/20 bg-emerald-300/[0.035]" : "border-white/[0.07] bg-black/25"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35">{t.company}</div>
                      <div className="mt-0.5 text-sm font-semibold text-white">{t.title}</div>
                    </div>
                    {done ? <Pill tone="green">Completed</Pill> : <Pill tone={t.difficulty === 3 ? "amber" : "neutral"}>{t.difficulty === 1 ? "Foundation" : t.difficulty === 2 ? "Applied" : "Advanced"}</Pill>}
                  </div>
                  <p className="mt-2 line-clamp-3 flex-1 text-xs leading-relaxed text-white/50">{t.context}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Pill tone="blue">{t.rewardXP} XP</Pill>
                      {t.rewardMoney ? <Pill tone="gold">{inr(t.rewardMoney)}</Pill> : <Pill tone="neutral">Salary impact</Pill>}
                      <Pill tone="neutral">{t.steps.length} steps</Pill>
                    </div>
                    <Btn
                      size="sm"
                      variant={done ? "ghost" : "gold"}
                      icon={done ? "rotate-ccw" : "play"}
                      onClick={() => {
                        openFinance(t.id, "computer");
                      }}
                    >
                      {done ? "Review" : "Open"}
                    </Btn>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "favours" && (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-white/45">
            Small requests from people around the district. You can hold up to three open favours at once; each is a short errand that pays cash, XP and relationship gains. Community boards at Brew &amp; Ledger and around the city refresh them too.
          </p>
          {activeDyn.length > 0 && (
            <div className="rounded-2xl border border-signal-violet/25 bg-signal-violet/[0.05] p-4">
              <Kicker className="mb-2">Currently helping with</Kicker>
              <div className="space-y-1.5">
                {activeDyn.map((id) => (
                  <div key={id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-white/80">{useGame.getState().getMissionDef(id)?.title}</span>
                    <span className="text-white/40">{useGame.getState().getMissionDef(id)?.location}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {SIDE_QUEST_TEMPLATES.map((t) => {
              const dynId = `dyn_${t.id}`;
              const active = Boolean(missions.active[dynId]);
              const completed = missions.completed.includes(dynId);
              const locked = (t.minDay ?? 1) > clock.day;
              return (
                <div key={t.id} className={`rounded-2xl border p-4 ${completed ? "border-emerald-300/15 bg-emerald-300/[0.03]" : active ? "border-signal-violet/30 bg-signal-violet/[0.05]" : "border-white/[0.07] bg-black/25"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-white">{t.title}</div>
                      <div className="text-[11px] text-white/40">
                        {CHARACTER_MAP[t.npc]?.name} · {getScene(t.scene).name}
                      </div>
                    </div>
                    {completed ? <Pill tone="green">Done</Pill> : active ? <Pill tone="violet">Active</Pill> : locked ? <Pill tone="neutral">Day {t.minDay}+</Pill> : null}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-white/50">{t.brief}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {t.reward.money ? <Pill tone="gold">{inr(t.reward.money)}</Pill> : null}
                      {t.reward.xp ? <Pill tone="blue">{t.reward.xp} XP</Pill> : null}
                    </div>
                    {!active && !completed && (
                      <Btn size="sm" variant="ghost" icon="plus" disabled={locked || activeDyn.length >= 3} onClick={() => startFavour(t.id)}>
                        Take on
                      </Btn>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "mail" && (
        <div className="space-y-2.5">
          {(INBOX_MAIL[Math.min(8, Math.max(1, missions.chapter))] ?? INBOX_MAIL[1]).map((m) => (
            <div key={m.subject} className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-sky-200/85">{m.from}</span>
                <span className="font-mono text-[10px] text-white/30">Day {clock.day}</span>
              </div>
              <div className="mt-1 text-sm font-medium text-white">{m.subject}</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-white/55">{m.body}</p>
            </div>
          ))}
          <div className="rounded-2xl border border-dashed border-white/[0.1] bg-black/15 p-4 text-center text-[11px] text-white/30">
            Older threads were archived by IT. Important updates appear as notifications in the top-right of your HUD.
          </div>
        </div>
      )}
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// SHOP
// ---------------------------------------------------------------------------

const SHOP_META: Record<string, { title: string; kicker: string; blurb: string; accent: string; icon: string }> = {
  clothing: {
    title: "Aster & Co.",
    kicker: "Meridian Mall · Tailoring & Wardrobe",
    blurb: "Sharp suits, easy casualwear and finishing touches. Everything here is cosmetic — wear it from your Briefcase or Wardrobe.",
    accent: "#e3b341",
    icon: "shirt",
  },
  cafe: {
    title: "Brew & Ledger",
    kicker: "Counter service",
    blurb: "Espresso, sandwiches and something green. Consumables go into your Briefcase — use them when you need a lift.",
    accent: "#e0a06a",
    icon: "coffee",
  },
  furniture: {
    title: "Form & Function",
    kicker: "Meridian Mall · Home",
    blurb: "Pieces that show up in your apartment immediately after purchase. Home comfort is its own kind of compensation.",
    accent: "#7fd4ff",
    icon: "sofa",
  },
  vehicles: {
    title: "Meridian Motors",
    kicker: "Parking level · Garage",
    blurb: "From a reliable bike to something that turns heads on Meridian Plaza. Vehicles are a statement — the metro still works.",
    accent: "#ff8b6b",
    icon: "car",
  },
  electronics: {
    title: "Volt",
    kicker: "Meridian Mall · Electronics",
    blurb: "Smartwatches, glasses and faster machines. Cool tools, zero gameplay advantage.",
    accent: "#5ab8ff",
    icon: "cpu",
  },
  school: {
    title: "Ashford Bookshop",
    kicker: "Ashford Business School",
    blurb: "Books and laptops for the curious. Gift a book to someone who matters, or upgrade your machine.",
    accent: "#b59bff",
    icon: "book-open",
  },
};

export function ShopPanel({ payload }: { payload: string | null }) {
  const closePanel = useUI((s) => s.closePanel);
  const money = useGame((s) => s.economy.money);
  const inventory = useGame((s) => s.inventory);
  const financeCompleted = useGame((s) => s.financeCompleted);
  const key = payload && SHOP_META[payload] ? payload : "clothing";
  const meta = SHOP_META[key] ?? SHOP_META.clothing;
  const stock = shopStock(key);
  const [selected, setSelected] = useState<string>(stock[0] ?? "");
  const [flash, setFlash] = useState<string | null>(null);

  const ownedCount = (id: string, item: ItemDef) => {
    if (item.category === "furniture") return inventory.furniture.includes(id) ? 1 : 0;
    if (item.category === "vehicle") return inventory.vehicles.includes(id) ? 1 : 0;
    return inventory.items[id] ?? 0;
  };

  const buy = (id: string) => {
    const ok = useGame.getState().buyItem(id);
    if (ok) {
      setFlash(id);
      window.setTimeout(() => setFlash((f) => (f === id ? null : f)), 900);
    }
  };

  const items = stock.map((id) => ITEM_MAP[id]).filter(Boolean) as ItemDef[];
  const sel = selected ? ITEM_MAP[selected] : undefined;

  return (
    <PanelShell
      title={meta.title}
      kicker={meta.kicker}
      icon={meta.icon}
      onClose={closePanel}
      width="max-w-5xl"
      accent={meta.accent}
      footer={
        <>
          <div className="text-xs text-white/40">Purchases are final. Consumables can be used from your Briefcase.</div>
          <div className="flex items-center gap-2 rounded-full border border-gold-500/25 bg-gold-500/[0.08] px-3 py-1.5">
            <Icon name="wallet" size={13} className="text-gold-300" />
            <span className="font-mono text-xs font-semibold text-gold-200">{inr(money)}</span>
          </div>
        </>
      }
    >
      <p className="mb-4 text-xs leading-relaxed text-white/45">{meta.blurb}</p>
      <div className="grid gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
        <div className="grid max-h-[420px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {items.map((item) => {
            const count = ownedCount(item.id, item);
            const active = selected === item.id;
            const affordable = money >= item.price;
            const disabledFurniture = item.category === "furniture" && count > 0;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSelected(item.id);
                  audio.hover();
                }}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                  active ? "border-gold-500/50 bg-gold-500/[0.07]" : "border-white/[0.06] bg-black/25 hover:border-white/15"
                }`}
              >
                <span
                  className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border"
                  style={{ borderColor: `${RARITY_COLORS[item.rarity]}44`, background: `${RARITY_COLORS[item.rarity]}12`, color: RARITY_COLORS[item.rarity] }}
                >
                  <Icon name={item.icon} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-white/90">{item.name}</span>
                    {count > 0 && <span className="rounded bg-white/10 px-1 font-mono text-[9px] text-white/55">{item.category === "furniture" || item.category === "vehicle" ? "Owned" : `×${count}`}</span>}
                  </span>
                  <span className={`mt-1 block font-mono text-[11px] ${affordable ? "text-gold-300" : "text-signal-red"}`}>{inr(item.price)}</span>
                </span>
                {flash === item.id && <Icon name="check-circle-2" size={16} className="flex-none text-signal-green" />}
                {disabledFurniture && <Icon name="home" size={14} className="flex-none text-sky-300/70" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col rounded-2xl border border-white/[0.07] bg-black/25 p-4">
          {sel ? (
            <>
              <div className="flex items-center gap-3">
                <span
                  className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl border"
                  style={{ borderColor: `${RARITY_COLORS[sel.rarity]}55`, background: `${RARITY_COLORS[sel.rarity]}14`, color: RARITY_COLORS[sel.rarity] }}
                >
                  <Icon name={sel.icon} size={26} />
                </span>
                <div className="min-w-0">
                  <div className="text-base font-semibold leading-tight text-white">{sel.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <Pill tone={sel.rarity === "prestige" ? "gold" : sel.rarity === "rare" ? "blue" : sel.rarity === "uncommon" ? "green" : "neutral"}>{sel.rarity}</Pill>
                    <span className="text-[11px] capitalize text-white/35">{sel.category}</span>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-white/60">{sel.description}</p>
              <div className="mt-3 space-y-1.5 text-[11px]">
                {sel.cosmeticOnly && (
                  <div className="flex items-center gap-1.5 text-sky-200/70">
                    <Icon name="info" size={12} /> Cosmetic only — no gameplay advantage.
                  </div>
                )}
                {sel.effect?.energy && (
                  <div className="flex items-center gap-1.5 text-amber-200/80">
                    <Icon name="zap" size={12} /> Restores {sel.effect.energy} energy when used
                  </div>
                )}
                {sel.effect?.reputation && <div className="text-emerald-200/80">Reputation +{sel.effect.reputation} when used</div>}
                {sel.effect?.stress && <div className="text-rose-200/75">Stress {sel.effect.stress > 0 ? "+" : ""}{sel.effect.stress}</div>}
                {sel.furniture && (
                  <div className="flex items-center gap-1.5 text-blue-200/75">
                    <Icon name="sofa" size={12} /> Placed in your apartment right away
                  </div>
                )}
                {sel.vehicle && (
                  <div className="flex items-center gap-1.5 text-blue-200/75">
                    <Icon name="car" size={12} /> Speed {sel.vehicle.speed} · Comfort {sel.vehicle.comfort}
                  </div>
                )}
                {sel.id === "laptop_pro" && financeCompleted && Object.keys(financeCompleted).length >= 2 && (
                  <div className="flex items-center gap-1.5 text-gold-200/75">
                    <Icon name="laptop" size={12} /> A faster machine for your finance labs
                  </div>
                )}
              </div>
              <div className="mt-auto pt-5">
                {(() => {
                  const count = sel.category === "furniture" ? (inventory.furniture.includes(sel.id) ? 1 : 0) : sel.category === "vehicle" ? (inventory.vehicles.includes(sel.id) ? 1 : 0) : inventory.items[sel.id] ?? 0;
                  const alreadyOwnedFurniture = sel.category === "furniture" && count > 0;
                  const alreadyOwnedVehicle = sel.category === "vehicle" && count > 0;
                  const affordable = money >= sel.price;
                  return (
                    <Btn
                      variant={affordable && !alreadyOwnedFurniture && !alreadyOwnedVehicle ? "gold" : "ghost"}
                      icon={alreadyOwnedFurniture || alreadyOwnedVehicle ? "check" : "shopping-bag"}
                      className="w-full"
                      disabled={!affordable || alreadyOwnedFurniture || alreadyOwnedVehicle}
                      onClick={() => buy(sel.id)}
                    >
                      {alreadyOwnedFurniture ? "Already in your apartment" : alreadyOwnedVehicle ? "Already in your garage" : affordable ? `Buy · ${inr(sel.price)}` : `Need ${inr(sel.price - money)} more`}
                    </Btn>
                  );
                })()}
                <div className="mt-2 text-center text-[11px] text-white/30">
                  {sel.category === "consumable" ? `You own ${inventory.items[sel.id] ?? 0} · use from Briefcase` : sel.category === "furniture" || sel.category === "vehicle" ? "Delivered on purchase" : `You own ${inventory.items[sel.id] ?? 0}`}
                </div>
              </div>
            </>
          ) : (
            <EmptyState icon="shopping-bag" title="Pick something" body="Choose an item to see the details." />
          )}
        </div>
      </div>
    </PanelShell>
  );
}
