"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useGame } from "@/game/state/gameStore";
import { HUB_NODE, useUI } from "@/game/state/uiStore";
import { CHARACTER_MAP, BACKGROUND_MAP } from "@/game/data/characters";
import { getDialogueTree, checkCondition, speakerRole, type ConditionContext } from "@/game/data/dialogues";
import { SOCIAL_ACTIONS } from "@/game/data/social";
import type { DialogueChoice, DialogueNode, MissionDef, RelationshipMetrics, RelationshipState } from "@/game/types";
import { audio } from "@/game/systems/audio";
import { Icon, Kicker, Pill } from "./kit";
import { Portrait } from "./Portrait";

const TONE_STYLES: Record<string, { ring: string; text: string; icon: string; dot: string }> = {
  warm: { ring: "hover:border-rose-300/45 hover:bg-rose-300/[0.07]", text: "text-rose-100/90", icon: "heart-handshake", dot: "#f0a6c8" },
  professional: { ring: "hover:border-sky-300/45 hover:bg-sky-300/[0.07]", text: "text-sky-100/90", icon: "briefcase", dot: "#7cc4ff" },
  bold: { ring: "hover:border-gold-400/55 hover:bg-gold-500/[0.08]", text: "text-gold-100/95", icon: "zap", dot: "#f5cf6b" },
  sarcastic: { ring: "hover:border-violet-300/45 hover:bg-violet-300/[0.07]", text: "text-violet-100/90", icon: "smile-plus", dot: "#b79cf5" },
  empathetic: { ring: "hover:border-emerald-300/45 hover:bg-emerald-300/[0.07]", text: "text-emerald-100/90", icon: "hand-heart", dot: "#7bd4a4" },
  neutral: { ring: "hover:border-white/25 hover:bg-white/[0.06]", text: "text-white/85", icon: "circle", dot: "#9aa4b2" },
  leave: { ring: "hover:border-white/15 hover:bg-white/[0.04]", text: "text-white/55", icon: "door-open", dot: "#6b7686" },
};

function relationshipLabel(rel: RelationshipState | undefined): string {
  if (!rel || !rel.met) return "Not met";
  const score = rel.friendship + rel.trust + rel.respect - Math.max(0, rel.rivalry) * 0.8;
  if (score >= 95) return "Confidant";
  if (score >= 68) return "Ally";
  if (score >= 42) return "Colleague";
  if (score >= 18) return "Acquaintance";
  return rel.rivalry > 30 ? "Rival" : "Stranger";
}

export function DialogueUI() {
  const dialogue = useUI((s) => s.dialogue);
  const openDialogue = useUI((s) => s.openDialogue);
  const setDialogueNode = useUI((s) => s.setDialogueNode);
  const registerCloser = useUI((s) => s.registerDialogueCloser);
  const player = useGame((s) => s.player);
  const relationships = useGame((s) => s.relationships);
  const flags = useGame((s) => s.flags);
  const day = useGame((s) => s.clock.day);

  const [lineIdx, setLineIdx] = useState(0);
  const [typed, setTyped] = useState("");
  const [hubNote, setHubNote] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const appliedNodes = useRef<Set<string>>(new Set());
  const sessionKey = dialogue ? `${dialogue.npcId}:${dialogue.nodeId}:${day}` : "";

  const npc = dialogue ? CHARACTER_MAP[dialogue.npcId] : undefined;
  const tree = dialogue ? getDialogueTree(dialogue.npcId) : undefined;
  const isHub = dialogue?.nodeId === HUB_NODE;

  // clear the floating delta chip after it has been read
  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 2400);
    return () => window.clearTimeout(t);
  }, [flash]);

  // reset on node change
  useEffect(() => {
    setLineIdx(0);
    setTyped("");
    setFlash(null);
    if (isHub) setHubNote(null);
  }, [sessionKey, isHub]);

  // ESC / close button finishes dialogue and completes attached objective
  useEffect(() => {
    registerCloser(() => {
      setHubNote(null);
      useGame.getState().finishDialogue();
    });
  }, [registerCloser]);

  // resolve node (hub is synthetic)
  const hubData = useMemo(() => {
    if (!isHub || !dialogue || !npc || !tree) return null;
    const game = useGame.getState();
    const cur = game.conditionContext(dialogue.npcId);
    const ctx: ConditionContext = { ...cur };
    const rel = relationships[dialogue.npcId];
    const order: Record<string, number> = { main: 0, side: 1, dynamic: 2 };
    const activeIds = Object.keys(game.missions.active).sort((a, b) => {
      const da = game.getMissionDef(a);
      const db = game.getMissionDef(b);
      return (order[da?.type ?? "dynamic"] ?? 2) - (order[db?.type ?? "dynamic"] ?? 2);
    });
    let continueChoice: (DialogueChoice & { run: () => void }) | null = null;
    for (const mid of activeIds) {
      const c = game.currentObjective(mid);
      const def: MissionDef | undefined = game.getMissionDef(mid);
      if (!c || !def) continue;
      if (c.objective.type === "talk" && c.objective.targetId === dialogue.npcId) {
        const nodeId = c.objective.dialogue ?? def.acceptedDialogue;
        const hasAuthored = Boolean(nodeId && tree.nodes[nodeId]);
        continueChoice = {
          id: "continue_mission",
          text: `Continue: ${c.objective.text}`,
          tone: "bold",
          hint: def.title,
          run: () => {
            if (hasAuthored && nodeId) {
              openDialogue({ npcId: dialogue.npcId, nodeId, missionId: mid, objectiveId: c.objective.id });
            } else {
              useGame.getState().completeObjective(mid, c.objective.id);
              setHubNote("Noted. I'll take it from here — check your journal for what's next.");
              audio.confirm();
            }
          },
        };
        break;
      }
    }
    const greetedToday = rel?.lastTalkDay === day;
    const personalUnlocked = checkCondition({ minFriendship: 35 }, ctx) || checkCondition({ minTrust: 35 }, ctx);
    const hubChoices: (DialogueChoice & { run?: () => void; locked?: boolean; tag?: string })[] = [];
    if (continueChoice) hubChoices.push({ ...continueChoice, tag: "Mission" });
    hubChoices.push({
      id: "hub_catchup",
      text: greetedToday ? "Catch up (already chatted today)" : "Catch up",
      tone: "warm",
      locked: greetedToday,
      hint: greetedToday ? "You've already caught up today — come back tomorrow." : "A quick chat. Friendship +2, Trust +1, +8 XP",
      run: () => {
        const line = useGame.getState().catchUp(dialogue.npcId);
        if (!line) {
          setHubNote("We've already talked today. Come back tomorrow.");
        } else {
          setHubNote(line);
        }
      },
    });
    hubChoices.push({
      id: "hub_work",
      text: "Ask about the work",
      tone: "professional",
      run: () => setDialogueNode("work"),
    });
    hubChoices.push({
      id: "hub_personal",
      text: "Ask something personal",
      tone: "empathetic",
      locked: !personalUnlocked,
      hint: personalUnlocked ? "Deepen the relationship" : "Requires 35 Friendship or Trust",
      run: () => setDialogueNode("personal"),
    });
    hubChoices.push({
      id: "hub_advice",
      text: "Ask for finance advice",
      tone: "professional",
      run: () => setDialogueNode("advice"),
    });
    for (const meta of SOCIAL_ACTIONS) {
      const used = Boolean(flags[`social_${meta.id}_${dialogue.npcId}_${day}`]);
      hubChoices.push({
        id: `hub_${meta.id}`,
        text: meta.label,
        tone: meta.tone,
        locked: used,
        hint: used ? "Already done today — bring it up again tomorrow." : meta.hint,
        run: () => {
          const res = useGame.getState().socialAction(dialogue.npcId, meta.id);
          if (!res) return;
          setHubNote(res.line);
          if (res.deltaText) setFlash(res.deltaText);
        },
      });
    }
    hubChoices.push({
      id: "hub_leave",
      text: "Leave",
      tone: "neutral",
      run: () => useGame.getState().finishDialogue(),
    });
    return {
      node: {
        id: HUB_NODE,
        speaker: dialogue.npcId,
        text: [npc.greeting],
        choices: [],
      } as DialogueNode,
      choices: hubChoices,
    };
  }, [isHub, dialogue, npc, tree, day, relationships, flags, openDialogue, setDialogueNode]);

  // node for regular trees
  const node: DialogueNode | undefined = useMemo(() => {
    if (!dialogue || !tree) return undefined;
    if (isHub) return hubData?.node;
    const n = tree.nodes[dialogue.nodeId];
    if (n) return n;
    // missing node fall back to entry
    return tree.nodes[tree.entry];
  }, [dialogue, tree, isHub, hubData]);

  const lines = node?.text ?? [];
  const currentLine = lines[Math.min(lineIdx, Math.max(0, lines.length - 1))] ?? "";
  const lineComplete = typed.length >= currentLine.length;
  const hasMoreLines = lineIdx < lines.length - 1;

  // apply node effects once
  useEffect(() => {
    if (!dialogue || !node || isHub) return;
    const key = `${dialogue.npcId}:${node.id}`;
    if (appliedNodes.current.has(key)) return;
    appliedNodes.current.add(key);
    if (node.effects?.length) {
      const before = useGame.getState().xp;
      useGame.getState().applyEffects(node.effects);
      const gained = useGame.getState().xp - before;
      if (gained > 0) setFlash(`+${gained} XP`);
    }
  }, [dialogue, node, isHub]);

  // typewriter
  useEffect(() => {
    setTyped("");
    if (!currentLine) return;
    let i = 0;
    let timer = 0;
    const speed = sessionKey.includes(HUB_NODE) ? 16 : 18;
    const step = () => {
      i += 1;
      setTyped(currentLine.slice(0, i));
      if (i < currentLine.length) timer = window.setTimeout(step, speed);
    };
    timer = window.setTimeout(step, 80);
    return () => window.clearTimeout(timer);
  }, [currentLine, lineIdx, sessionKey]);

  const advance = useCallback(() => {
    if (!lineComplete) {
      setTyped(currentLine);
      return;
    }
    if (hasMoreLines) {
      audio.click();
      setLineIdx((i) => i + 1);
    }
  }, [lineComplete, currentLine, hasMoreLines]);

  // keyboard: Space/Enter advances lines or picks numeric choice; handled by GameRoot for Esc
  useEffect(() => {
    if (!dialogue) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "Enter") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "BUTTON")) return;
      e.preventDefault();
      advance();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialogue, advance]);

  if (!dialogue || !npc || !node) return null;

  const rel = relationships[dialogue.npcId];
  const relTier = relationshipLabel(rel);
  const displayText = typed;

  const rawChoices: (DialogueChoice & { run?: () => void; locked?: boolean; tag?: string })[] = isHub && hubData
    ? hubData.choices
    : (node.choices ?? []).map((c) => ({ ...c, run: undefined }));

  const ctxForChoice: ConditionContext = useGame.getState().conditionContext(dialogue.npcId);

  const showChoices = lineComplete && !hasMoreLines;

  const pickChoice = (choice: DialogueChoice & { run?: () => void; locked?: boolean }) => {
    if (choice.locked) {
      audio.error();
      return;
    }
    const game = useGame.getState();
    const ui = useUI.getState();
    const beforeXp = game.xp;
    const relBefore = dialogue ? game.relationships[dialogue.npcId] : undefined;
    audio.click();
    if (choice.effects?.length) {
      game.applyEffects(choice.effects);
      const after = useGame.getState();
      const gained = after.xp - beforeXp;
      const relAfter = dialogue ? after.relationships[dialogue.npcId] : undefined;
      const parts: string[] = [];
      if (gained > 0) parts.push(`+${gained} XP`);
      if (relBefore && relAfter) {
        const defs: [keyof RelationshipMetrics, string][] = [
          ["friendship", "Friendship"],
          ["trust", "Trust"],
          ["respect", "Respect"],
          ["rivalry", "Rivalry"],
        ];
        for (const [key, label] of defs) {
          const diff = relAfter[key] - relBefore[key];
          if (diff !== 0) parts.push(`${label} ${diff > 0 ? "+" : ""}${diff}`);
        }
      }
      if (parts.length) setFlash(parts.join(" · "));
    }
    // Session may have been closed by an "endDialogue" effect or replaced by startDialogue
    const dlgNow = ui.dialogue;
    if (!dlgNow || dlgNow.npcId !== dialogue.npcId) return;
    if (dlgNow.nodeId !== dialogue.nodeId) return;
    if (choice.run) {
      choice.run();
      return;
    }
    // hub choice? none here
    if (choice.next) {
      if (choice.next === HUB_NODE) {
        setDialogueNode(HUB_NODE);
        return;
      }
      const dest = tree?.nodes[choice.next];
      if (dest) {
        // if destination is hub equivalent (greet), show hub instead
        if (choice.next === "greet" || (tree && choice.next === tree.entry && !dest.choices?.length)) {
          setDialogueNode(HUB_NODE);
        } else {
          setDialogueNode(choice.next);
        }
        return;
      }
      // next node not found: finish
      useGame.getState().finishDialogue();
      return;
    }
    // no next → finish, completing attached objective
    useGame.getState().finishDialogue();
  };

  const speaker = node.speaker;
  const isPlayerSpeaking = speaker === "player";
  const speakerDef = CHARACTER_MAP[speaker];
  const speakerPortraitAppearance = isPlayerSpeaking ? player.appearance : speakerDef?.appearance ?? npc.appearance;
  const speakerName = isPlayerSpeaking ? player.name || "You" : speaker === "narrator" ? "" : speakerDef?.name ?? npc.name;
  const speakerSub = isPlayerSpeaking
    ? `Analyst · ${BACKGROUND_MAP[player.background]?.name ?? "New hire"}`
    : speaker === "narrator"
      ? ""
      : speakerDef?.role ?? npc.role;
  const accent = speakerDef?.accentColor ?? npc.accentColor;
  const mood = node.mood ?? "neutral";

  return (
    <div className="pointer-events-none fixed inset-0 z-50 select-none">
      {/* soft vignette + bottom gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(0,0,0,0.55)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-[62vh] bg-gradient-to-t from-black/92 via-black/60 to-transparent" />

      {/* top-left NPC relationship chip */}
      <div className="pointer-events-auto absolute left-5 top-5 flex items-center gap-3 sm:left-8 sm:top-7">
        <div className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-black/50 px-3.5 py-2.5 backdrop-blur-xl">
          <Portrait appearance={npc.appearance} size={40} accent={npc.accentColor} rounded="rounded-xl" mood={mood} />
          <div className="pr-1">
            <div className="text-sm font-semibold leading-tight text-white">{npc.name}</div>
            <div className="text-[11px] leading-tight text-white/45">{npc.role}</div>
          </div>
          <div className="hidden h-8 w-px bg-white/10 sm:block" />
          <div className="hidden items-center gap-1.5 sm:flex">
            <Pill tone={relTier === "Rival" ? "red" : relTier === "Confidant" || relTier === "Ally" ? "green" : "neutral"}>{relTier}</Pill>
          </div>
        </div>
        <AnimatePresence>
          {flash && (
            <motion.div
              key={flash + lineIdx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="rounded-full border border-gold-500/40 bg-gold-500/15 px-3 py-1 font-mono text-[11px] font-semibold text-gold-200 backdrop-blur"
            >
              {flash}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* top-right close */}
      <div className="pointer-events-auto absolute right-5 top-5 sm:right-8 sm:top-7">
        <button
          onClick={() => {
            audio.click();
            useGame.getState().finishDialogue();
          }}
          className="flex items-center gap-2 rounded-full border border-white/10 bg-black/45 px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55 backdrop-blur-xl transition hover:border-white/25 hover:text-white"
        >
          <Icon name="x" size={13} /> End conversation
        </button>
      </div>

      {/* main dialogue dock */}
      <div className="absolute inset-x-0 bottom-0 flex justify-center px-4 pb-5 sm:px-8 sm:pb-8">
        <motion.div
          initial={{ opacity: 0, y: 22 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-auto w-full max-w-5xl"
        >
          <div className="glass overflow-hidden rounded-3xl">
            <div className="h-[2px] w-full" style={{ background: `linear-gradient(90deg, ${accent}, transparent 72%)` }} />
            <div className="grid max-h-[56vh] grid-cols-1 overflow-y-auto md:grid-cols-[220px_minmax(0,1fr)]">
              {/* portrait column */}
              <div className="relative hidden flex-col items-center justify-between overflow-hidden border-r border-white/[0.06] bg-gradient-to-b from-white/[0.04] to-transparent p-5 md:flex">
                <div className="absolute inset-0 opacity-40" style={{ background: `radial-gradient(260px 200px at 50% 20%, ${accent}33, transparent 70%)` }} />
                <div className="relative">
                  <Portrait
                    appearance={speakerPortraitAppearance}
                    outfitMode={player.outfitMode}
                    size={168}
                    accent={isPlayerSpeaking ? "#f5cf6b" : accent}
                    rounded="rounded-3xl"
                    mood={mood}
                    className="shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] ring-1 ring-white/10"
                  />
                </div>
                <div className="relative mt-4 w-full text-center">
                  <div className="truncate text-sm font-semibold text-white">{speakerName}</div>
                  {speakerSub && <div className="mt-0.5 text-[11px] leading-snug text-white/45">{speakerSub}</div>}
                </div>
                <div className="relative mt-3 flex w-full items-center justify-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span key={i} className="h-1 w-1 rounded-full" style={{ background: "#f5cf6b", opacity: 0.2 + ((i + lineIdx) % 3) * 0.12 }} />
                  ))}
                </div>
              </div>

              {/* text + choices */}
              <div className="flex min-h-[240px] flex-col p-5 sm:p-6">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 md:hidden">
                    <Portrait appearance={speakerPortraitAppearance} outfitMode={player.outfitMode} size={34} accent={isPlayerSpeaking ? "#f5cf6b" : accent} rounded="rounded-lg" mood={mood} />
                    <div>
                      <div className="text-xs font-semibold text-white">{speakerName}</div>
                      {speakerSub && <div className="text-[10px] text-white/40">{speakerSub}</div>}
                    </div>
                  </div>
                  <Kicker className="hidden md:block">
                    {isHub ? "Conversation" : speaker === "narrator" ? "Scene" : "Dialogue"}
                    {node.closeUp ? " · Close-up" : ""}
                  </Kicker>
                  <div className="flex items-center gap-2">
                    {lines.length > 1 && (
                      <span className="font-mono text-[10px] text-white/30">
                        {Math.min(lineIdx + 1, lines.length)} / {lines.length}
                      </span>
                    )}
                    {isPlayerSpeaking && <Pill tone="gold">You</Pill>}
                  </div>
                </div>

                {/* line text */}
                <div
                  className="flex-1 cursor-pointer"
                  onClick={() => {
                    if (!showChoices) advance();
                  }}
                >
                  <p
                    className={`text-balance text-[15px] leading-relaxed text-white/95 sm:text-lg ${
                      speaker === "narrator" ? "font-serif italic text-white/75" : ""
                    }`}
                  >
                    {displayText}
                    {!lineComplete && <span className="ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[3px] animate-pulse bg-gold-400" />}
                  </p>
                </div>

                {/* hub note */}
                {isHub && hubNote && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 rounded-xl border border-rose-200/15 bg-rose-200/[0.05] px-3.5 py-2.5 text-sm leading-relaxed text-rose-50/85"
                  >
                    <span className="mr-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-200/60">{npc.name.split(" ")[0]}</span>
                    {hubNote}
                  </motion.div>
                )}

                {/* continue row while lines remain */}
                {!showChoices && (
                  <div className="mt-4 flex items-center justify-end gap-3">
                    <span className="text-[11px] text-white/30">Click or press Space</span>
                    <button
                      onClick={() => {
                        if (!lineComplete) setTyped(currentLine);
                        else advance();
                      }}
                      className="flex items-center gap-1.5 rounded-full border border-gold-500/35 bg-gold-500/10 px-4 py-1.5 text-xs font-semibold text-gold-200 transition hover:bg-gold-500/20"
                    >
                      {lineComplete ? "Continue" : "Skip text"} <Icon name={lineComplete ? "chevron-right" : "fast-forward"} size={13} />
                    </button>
                  </div>
                )}

                {/* choices */}
                <AnimatePresence>
                  {showChoices && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22 }}
                      className="mt-4 space-y-1.5"
                    >
                      {rawChoices.map((choice) => {
                        const lockedByCond = choice.requires ? !checkCondition(choice.requires, ctxForChoice) : false;
                        const locked = Boolean(choice.locked || lockedByCond);
                        const tone = TONE_STYLES[choice.tone ?? "neutral"] ?? TONE_STYLES.neutral;
                        const hint = choice.hint;
                        return (
                          <button
                            key={choice.id}
                            onClick={() => pickChoice(choice)}
                            disabled={locked}
                            className={`group flex w-full items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-left transition ${
                              locked ? "cursor-not-allowed opacity-45" : `${tone.ring} active:scale-[0.995]`
                            }`}
                          >
                            <span
                              className="flex h-7 w-7 flex-none items-center justify-center rounded-lg border"
                              style={{ borderColor: `${tone.dot}44`, background: `${tone.dot}14`, color: tone.dot }}
                            >
                              <Icon name={locked ? "lock" : choice.tag === "Mission" ? "target" : tone.icon} size={14} />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className={`block text-sm font-medium leading-snug ${tone.text}`}>{choice.text}</span>
                              {(hint || choice.tag) && (
                                <span className="mt-0.5 block text-[11px] leading-snug text-white/35">
                                  {choice.tag && <span className="mr-1.5 font-semibold uppercase tracking-[0.12em] text-gold-300/70">{choice.tag}</span>}
                                  {hint}
                                </span>
                              )}
                            </span>
                            {!locked && <Icon name="chevron-right" size={15} className="flex-none text-white/20 transition group-hover:text-white/60" />}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
          <div className="mt-2 hidden items-center justify-center gap-4 text-[10px] uppercase tracking-[0.16em] text-white/25 sm:flex">
            <span>Space · advance</span>
            <span>Esc · end conversation</span>
            <span>Choices marked with a lock need a closer relationship</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
