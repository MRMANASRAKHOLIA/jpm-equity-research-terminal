"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { rankName, useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { CHARACTER_MAP } from "@/game/data/characters";
import { CINEMATICS } from "@/game/data/cinematics";
import { RANDOM_EVENTS } from "@/game/data/events";
import { ITEM_MAP } from "@/game/data/items";
import { getScene } from "@/game/data/scenes";
import { audio } from "@/game/systems/audio";
import type { MissionDef, MissionRewards } from "@/game/types";
import { Btn, Icon, Kicker, Pill, inr } from "../kit";
import { Portrait } from "../Portrait";

// ---------------------------------------------------------------------------
// Mission brief
// ---------------------------------------------------------------------------

function RewardStrip({ rewards }: { rewards: MissionRewards }) {
  const chips: { label: string; tone: "gold" | "blue" | "green" | "violet" | "neutral" }[] = [];
  if (rewards.money) chips.push({ label: inr(rewards.money), tone: "gold" });
  if (rewards.xp) chips.push({ label: `${rewards.xp} XP`, tone: "blue" });
  if (rewards.reputation) chips.push({ label: `Reputation +${rewards.reputation}`, tone: "green" });
  if (rewards.skillPoints) chips.push({ label: `+${rewards.skillPoints} skill point${rewards.skillPoints > 1 ? "s" : ""}`, tone: "violet" });
  if (rewards.energy) chips.push({ label: `Energy ${rewards.energy > 0 ? "+" : ""}${rewards.energy}`, tone: "neutral" });
  if (rewards.items?.length) {
    chips.push({ label: rewards.items.map((id) => ITEM_MAP[id]?.name ?? id).join(", "), tone: "neutral" });
  }
  if (rewards.relationships) {
    const names = Object.keys(rewards.relationships).map((id) => CHARACTER_MAP[id]?.name?.split(" ")[0] ?? id);
    if (names.length) chips.push({ label: `${names.join(", ")} remember this`, tone: "green" });
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {chips.map((c) => (
        <Pill key={c.label} tone={c.tone}>
          {c.label}
        </Pill>
      ))}
    </div>
  );
}

export function MissionBriefModal() {
  const briefId = useUI((s) => s.missionBriefQueue[0] ?? null);
  const shift = useUI((s) => s.shiftMissionBrief);
  const dynamicDefs = useGame((s) => s.missions.dynamicDefs);
  const def: MissionDef | undefined = useMemo(
    () => (briefId ? useGame.getState().getMissionDef(briefId) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [briefId, dynamicDefs]
  );

  useEffect(() => {
    if (!briefId || def) return;
    // stale id with no def — drop it
    shift();
  }, [briefId, def, shift]);

  if (!briefId || !def) return null;
  const giver = CHARACTER_MAP[def.giver];
  const accept = () => {
    audio.confirm();
    shift();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 22, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="h-[2px] w-full flex-none bg-gradient-to-r from-gold-500 via-gold-400/50 to-transparent" />
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          <div className="flex items-start gap-4">
            {giver ? (
              <Portrait appearance={giver.appearance} size={58} accent={giver.accentColor} rounded="rounded-2xl" mood="serious" />
            ) : (
              <div className="flex h-14 w-14 flex-none items-center justify-center rounded-2xl border border-gold-500/30 bg-gold-500/10 text-gold-300">
                <Icon name="briefcase" size={24} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Kicker>New assignment</Kicker>
                {def.type === "main" ? (
                  <Pill tone="gold">Chapter {def.chapter} · Main</Pill>
                ) : def.type === "side" ? (
                  <Pill tone="violet">Side case</Pill>
                ) : (
                  <Pill tone="blue">Favour</Pill>
                )}
              </div>
              <h2 className="mt-1 font-serif text-2xl font-semibold leading-tight text-white sm:text-3xl">{def.title}</h2>
              <div className="mt-1 text-xs text-white/45">
                {giver ? `From ${giver.name} · ${giver.role}` : "Meridian Capital"} · {def.location}
              </div>
            </div>
          </div>

          <p className="mt-5 text-[15px] leading-relaxed text-white/70">{def.brief}</p>
          {def.description && def.description !== def.brief && (
            <p className="mt-2 text-[13px] leading-relaxed text-white/45">{def.description}</p>
          )}

          <div className="mt-5">
            <Kicker className="mb-2.5">Objectives</Kicker>
            <div className="space-y-2">
              {def.objectives.map((o, i) => (
                <div key={o.id} className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-black/25 px-3.5 py-2.5">
                  <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border border-gold-500/35 bg-gold-500/10 font-mono text-[10px] font-bold text-gold-300">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] leading-snug text-white/80">{o.text}</div>
                    {(o.hint || o.optional) && (
                      <div className="mt-0.5 text-[11px] text-white/35">
                        {o.optional ? "Optional · bonus XP & cash" : o.hint}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <Kicker className="mb-2">Rewards on completion</Kicker>
            <RewardStrip rewards={def.rewards} />
          </div>
        </div>
        <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] bg-black/25 px-5 py-4 sm:px-7">
          <span className="text-[11px] text-white/35">Tracked in your journal at all times (J).</span>
          <div className="flex gap-2">
            <Btn variant="ghost" size="sm" icon="map" onClick={() => { accept(); useUI.getState().openPanel("journal"); }}>
              Hide · open journal
            </Btn>
            <Btn variant="gold" icon="check" onClick={accept}>
              Accept assignment
            </Btn>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mission complete
// ---------------------------------------------------------------------------

export function MissionCompleteModal() {
  const doneId = useUI((s) => s.completionQueue[0] ?? null);
  const shift = useUI((s) => s.shiftMissionComplete);
  const dynamicDefs = useGame((s) => s.missions.dynamicDefs);
  const def: MissionDef | undefined = useMemo(
    () => (doneId ? useGame.getState().getMissionDef(doneId) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [doneId, dynamicDefs]
  );

  useEffect(() => {
    if (!doneId || def) return;
    shift();
  }, [doneId, def, shift]);

  if (!doneId || !def) return null;
  const giver = CHARACTER_MAP[def.giver];
  const close = () => {
    audio.click();
    shift();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 22, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="h-[2px] w-full flex-none bg-gradient-to-r from-emerald-400 via-gold-400/50 to-transparent" />
        <div className="min-h-0 flex-1 overflow-y-auto p-5 text-center sm:p-7">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.08, type: "spring", stiffness: 260, damping: 18 }}
            className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-300/40 bg-emerald-300/10 text-emerald-300"
          >
            <Icon name="badge-check" size={32} />
          </motion.div>
          <Kicker>Assignment complete</Kicker>
          <h2 className="mt-1.5 font-serif text-2xl font-semibold text-white sm:text-3xl">{def.title}</h2>
          <div className="mt-1 text-xs text-white/40">
            {def.type === "main" ? `Chapter ${def.chapter} · ${def.location}` : def.location}
          </div>

          <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-white/70">{def.completionText}</p>

          <div className="mt-5 rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-4 text-left">
            <Kicker className="mb-2.5">Credited to you</Kicker>
            <RewardStrip rewards={def.rewards} />
          </div>

          {giver && (
            <div className="mt-4 flex items-center justify-center gap-2.5 text-xs text-white/45">
              <Portrait appearance={giver.appearance} size={30} accent={giver.accentColor} rounded="rounded-lg" />
              <span>{giver.name.split(" ")[0]} will remember how this went.</span>
            </div>
          )}

          <div className="mt-6 flex justify-center">
            <Btn variant="gold" size="lg" icon="arrow-right" onClick={close}>
              Continue
            </Btn>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Random event
// ---------------------------------------------------------------------------

export function RandomEventModal() {
  const eventId = useUI((s) => s.eventId);
  const closeEvent = useUI((s) => s.closeEvent);
  const [result, setResult] = useState<string | null>(null);
  const def = useMemo(() => RANDOM_EVENTS.find((e) => e.id === eventId), [eventId]);

  useEffect(() => {
    setResult(null);
  }, [eventId]);

  if (!eventId || !def) return null;

  const choose = (choiceId: string) => {
    if (result) return;
    audio.confirm();
    const text = useGame.getState().resolveEvent(eventId, choiceId);
    setResult(text || "You made your choice and moved on.");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 22, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="h-[2px] w-full flex-none bg-gradient-to-r from-amber-400 via-amber-400/40 to-transparent" />
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl border border-amber-300/30 bg-amber-300/10 text-amber-200">
              <Icon name="zap" size={17} />
            </span>
            <div>
              <Kicker>District incident · {def.category}</Kicker>
              <h2 className="text-lg font-semibold leading-tight text-white sm:text-xl">{def.title}</h2>
            </div>
          </div>

          <p className="mt-4 text-[15px] leading-relaxed text-white/70">{def.description}</p>

          {!result ? (
            <div className="mt-5 space-y-2">
              {def.choices.map((c) => (
                <button
                  key={c.id}
                  onClick={() => choose(c.id)}
                  className="group flex w-full items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-3 text-left text-sm font-medium text-white/85 transition hover:border-amber-300/45 hover:bg-amber-300/[0.06] active:scale-[0.995]"
                >
                  <span className="h-1.5 w-1.5 flex-none rounded-full bg-amber-300/70" />
                  <span className="flex-1 leading-snug">{c.text}</span>
                  <Icon name="chevron-right" size={15} className="flex-none text-white/20 transition group-hover:text-amber-200" />
                </button>
              ))}
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5">
              <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.05] p-4">
                <Kicker className="mb-1.5">What happened</Kicker>
                <p className="text-sm leading-relaxed text-amber-50/85">{result}</p>
              </div>
              <div className="mt-5 flex justify-end">
                <Btn variant="gold" icon="check" onClick={() => { audio.click(); closeEvent(); }}>
                  Carry on
                </Btn>
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Board result
// ---------------------------------------------------------------------------

const BOARD_ENDING_LABEL: Record<string, string> = {
  honest: "The Honest Executive",
  dealmaker: "The Dealmaker",
  operator: "The Operator",
  fall: "The Fall",
};

export function BoardResultModal() {
  const result = useUI((s) => s.boardResult);
  const setBoardResult = useUI((s) => s.setBoardResult);
  if (!result) return null;
  const approved = result.approved;
  const total = Math.max(1, result.forVotes + result.againstVotes);
  const pct = Math.round((result.forVotes / total) * 100);
  const accent = approved ? "#48d597" : "#ff6b6b";

  const proceed = () => {
    audio.click();
    setBoardResult(null);
    const endingId = `ending_${result.ending}`;
    if (CINEMATICS[endingId]) {
      useUI.getState().startCinematic(endingId);
    } else {
      useUI.getState().setEnding(result.ending);
      useUI.getState().openPanel("ending");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl"
      >
        <div className="h-[2px] w-full flex-none" style={{ background: `linear-gradient(90deg, ${accent}, transparent 72%)` }} />
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          <div className="text-center">
            <div
              className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border"
              style={{ borderColor: `${accent}55`, background: `${accent}18`, color: accent }}
            >
              <Icon name={approved ? "gavel" : "shield-x"} size={30} />
            </div>
            <Kicker>Floor 32 · Board of Directors · Project Atlas</Kicker>
            <h2 className="mt-1.5 font-serif text-3xl font-semibold text-white">
              {approved ? "The board approves" : "The board rejects"}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/55">{result.note}</p>
          </div>

          <div className="mt-6 rounded-2xl border border-white/[0.07] bg-black/25 p-5">
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/35">Votes in favour</div>
                <div className="font-mono text-3xl font-semibold" style={{ color: accent }}>
                  {result.forVotes} <span className="text-lg text-white/30">/ {total}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-[0.18em] text-white/35">Against</div>
                <div className="font-mono text-2xl font-semibold text-white/55">{result.againstVotes}</div>
              </div>
            </div>
            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                className="h-full"
                style={{ background: accent }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-white/30">
              <span>{pct}% for</span>
              <span>Simple majority carries the resolution</span>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-white/50">
              <Icon name="sparkles" size={14} className="text-gold-300" />
              Your career path is set.
            </div>
            <Pill tone="gold">{BOARD_ENDING_LABEL[result.ending] ?? result.ending}</Pill>
          </div>

          <div className="mt-6 flex justify-center">
            <Btn variant="gold" size="lg" icon="clapperboard" onClick={proceed}>
              See how it ends
            </Btn>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Level up toast
// ---------------------------------------------------------------------------

export function LevelUpToast() {
  const levelUp = useUI((s) => s.levelUp);
  const clear = useUI((s) => s.clearLevelUp);

  useEffect(() => {
    if (!levelUp) return;
    const t = window.setTimeout(clear, 5200);
    return () => window.clearTimeout(t);
  }, [levelUp, clear]);

  return (
    <AnimatePresence>
      {levelUp && (
        <motion.button
          key={levelUp.level}
          initial={{ opacity: 0, y: 26, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 240, damping: 20 }}
          onClick={clear}
          className="pointer-events-auto fixed bottom-8 left-1/2 z-40 -translate-x-1/2"
        >
          <div className="flex items-center gap-3 rounded-2xl border border-gold-400/45 bg-[#0b0f18]/95 py-2.5 pl-3 pr-5 shadow-[0_20px_60px_-16px_rgba(227,179,65,0.45)] backdrop-blur-xl">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold-400/50 bg-gradient-to-b from-gold-400 to-gold-500 font-mono text-base font-bold text-[#1b1405]">
              {levelUp.level}
            </span>
            <span className="text-left">
              <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-300/80">Level up</span>
              <span className="block text-sm font-semibold text-white">
                Level {levelUp.level} · {levelUp.rank ?? rankName(levelUp.level)}
              </span>
            </span>
          </div>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

export function Overlays() {
  return (
    <>
      <LevelUpToast />
      <BoardResultModal />
      <RandomEventModal />
      <MissionCompleteModal />
      <MissionBriefModal />
    </>
  );
}
