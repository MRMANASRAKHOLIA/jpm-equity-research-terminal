"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { CINEMATICS, cinematicDuration } from "@/game/data/cinematics";
import { CHARACTER_MAP } from "@/game/data/characters";
import { BACKGROUND_MAP } from "@/game/data/characters";
import { audio } from "@/game/systems/audio";
import { Icon, KeyCap } from "./kit";
import { Portrait } from "./Portrait";

export function CinematicUI() {
  const cinematic = useUI((s) => s.cinematic);
  const startedAt = useUI((s) => s.cinematicStartedAt);
  const playerName = useGame((s) => s.player.name);
  const background = useGame((s) => s.player.background);
  const playerAppearance = useGame((s) => s.player.appearance);
  const subtitlesOn = useGame((s) => s.settings.subtitles);
  const [elapsed, setElapsed] = useState(0);
  const [showTitle, setShowTitle] = useState(true);
  const finishedRef = useRef<string>("");
  const lastLineRef = useRef<string>("");

  const def = cinematic ? CINEMATICS[cinematic] : null;
  const total = useMemo(() => (def ? cinematicDuration(def) : 0), [def]);

  useEffect(() => {
    if (!cinematic) return;
    let raf = 0;
    const tick = () => {
      const e = Math.max(0, (Date.now() - useUI.getState().cinematicStartedAt) / 1000);
      setElapsed(e);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const titleTimer = window.setTimeout(() => setShowTitle(false), 5200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(titleTimer);
    };
  }, [cinematic, startedAt]);

  // voice blips when subtitle line changes
  const activeShot = useMemo(() => {
    if (!def) return 0;
    let acc = 0;
    for (let i = 0; i < def.shots.length; i++) {
      if (elapsed < acc + def.shots[i].duration) return i;
      acc += def.shots[i].duration;
    }
    return def.shots.length - 1;
  }, [def, elapsed]);

  const activeLine = useMemo(() => {
    if (!def) return null;
    const lines = def.lines.filter((l) => l.shot === activeShot);
    if (!lines.length) return null;
    // split the shot's duration evenly across its lines, but only start showing after 12% of shot
    const shotStart = def.shots.slice(0, activeShot).reduce((s, sh) => s + sh.duration, 0);
    const shotDur = def.shots[activeShot]?.duration ?? 5;
    const local = elapsed - shotStart;
    if (local < 0.35) return null;
    const per = Math.max(1.2, (shotDur - 0.35) / lines.length);
    const idx = Math.min(lines.length - 1, Math.floor((local - 0.35) / per));
    return lines[idx] ?? null;
  }, [def, activeShot, elapsed]);

  useEffect(() => {
    if (!activeLine) {
      lastLineRef.current = "";
      return;
    }
    if (lastLineRef.current !== activeLine.text) {
      lastLineRef.current = activeLine.text;
      const c = CHARACTER_MAP[activeLine.speaker];
      audio.voiceBlip(c?.voice.pitch ?? 0.9, c?.voice.timbre ?? "warm");
    }
  }, [activeLine]);

  // auto-complete when timeline ends (backup for the CameraRig trigger)
  useEffect(() => {
    if (!cinematic || !def) return;
    if (elapsed >= total && finishedRef.current !== `${cinematic}:${startedAt}`) {
      finishedRef.current = `${cinematic}:${startedAt}`;
      useGame.getState().onCinematicEnd(cinematic);
    }
  }, [elapsed, total, cinematic, def, startedAt]);

  if (!cinematic || !def) return null;

  const finish = () => {
    const key = `${cinematic}:${startedAt}`;
    if (finishedRef.current === key) return;
    finishedRef.current = key;
    audio.click();
    useGame.getState().onCinematicEnd(cinematic);
  };

  const speakerLabel = (speaker: string) => {
    if (speaker === "player") return playerName || "You";
    if (speaker === "narrator") return "";
    return CHARACTER_MAP[speaker]?.name ?? speaker;
  };
  const speakerSub = (speaker: string) => {
    if (speaker === "player") return BACKGROUND_MAP[background]?.name ?? "Analyst";
    return CHARACTER_MAP[speaker]?.profession ?? "";
  };
  const progress = Math.min(1, total > 0 ? elapsed / total : 1);
  const accent = def.music === "tense" ? "#ff6b6b" : def.music === "night" ? "#5ab8ff" : def.music === "triumph" ? "#f5cf6b" : "#e3b341";

  // speaker character card (lower-third style, top-left) for cinematic scenes
  const cardSpeaker = activeLine && activeLine.speaker !== "narrator" ? activeLine.speaker : null;
  const cardChar = cardSpeaker && cardSpeaker !== "player" ? CHARACTER_MAP[cardSpeaker] : undefined;
  const cardName = cardSpeaker === "player" ? playerName || "You" : cardChar?.name;
  const cardRole =
    cardSpeaker === "player"
      ? `${BACKGROUND_MAP[background]?.name ?? "Analyst"} · Meridian Capital`
      : cardChar
        ? cardChar.role
        : "";
  const cardAppearance = cardSpeaker === "player" ? playerAppearance : cardChar?.appearance;
  const cardAccent = cardSpeaker === "player" ? "#f5cf6b" : cardChar?.accentColor ?? accent;
  const cardTraits = cardChar?.personality.slice(0, 2) ?? [];

  return (
    <div className="pointer-events-none fixed inset-0 z-50 select-none">
      {/* cinematic vignette */}
      <div
        className="absolute inset-0"
        style={{ background: "radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,0.62) 100%)" }}
      />
      {/* subtle film grain lines */}
      <div
        className="absolute inset-0 opacity-[0.05] mix-blend-overlay"
        style={{ backgroundImage: "repeating-linear-gradient(0deg, #fff 0px, #fff 1px, transparent 1px, transparent 3px)" }}
      />

      {/* letterbox */}
      <motion.div
        initial={{ y: "-100%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="absolute left-0 right-0 top-0 bg-black"
        style={{ height: "10.5vh" }}
      />
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        className="absolute bottom-0 left-0 right-0 bg-black"
        style={{ height: "10.5vh" }}
      />

      {/* chapter title card */}
      <AnimatePresence>
        {showTitle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.9 }}
            className="absolute left-0 right-0 top-[15vh] flex flex-col items-center px-6 text-center"
          >
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35, duration: 0.7 }}
              className="mb-3 flex items-center gap-3"
            >
              <span className="h-px w-10" style={{ background: accent }} />
              <span className="text-[11px] font-semibold uppercase tracking-[0.4em]" style={{ color: accent }}>
                {def.kicker ?? "CORPORATE LIFE"}
              </span>
              <span className="h-px w-10" style={{ background: accent }} />
            </motion.div>
            <motion.h1
              initial={{ opacity: 0, y: 16, letterSpacing: "0.16em" }}
              animate={{ opacity: 1, y: 0, letterSpacing: "0.02em" }}
              transition={{ delay: 0.5, duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-4xl text-balance font-serif text-4xl font-semibold text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.85)] sm:text-6xl lg:text-7xl"
            >
              {def.title}
            </motion.h1>
            {def.subtitle && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.1, duration: 0.8 }}
                className="mt-4 text-xs uppercase tracking-[0.28em] text-white/60 sm:text-sm"
              >
                {def.subtitle}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* speaker introduction card */}
      <AnimatePresence>
        {!showTitle && cardSpeaker && cardName && cardAppearance && (
          <motion.div
            key={cardSpeaker}
            initial={{ opacity: 0, x: -18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -12 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-5 top-[12.5vh] hidden items-stretch sm:flex lg:left-8"
          >
            <div
              className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/60 py-2.5 pl-2.5 pr-5 shadow-[0_20px_60px_-24px_rgba(0,0,0,0.9)] backdrop-blur-xl"
              style={{ borderLeft: `2px solid ${cardAccent}` }}
            >
              <Portrait
                appearance={cardAppearance}
                size={54}
                accent={cardAccent}
                rounded="rounded-xl"
                mood={cardSpeaker === "player" ? "neutral" : "neutral"}
              />
              <div className="min-w-0">
                <div className="text-[9px] font-semibold uppercase tracking-[0.24em]" style={{ color: cardAccent }}>
                  {cardSpeaker === "player" ? "You" : "Speaking"}
                </div>
                <div className="mt-0.5 font-serif text-lg font-semibold leading-tight text-white">{cardName}</div>
                <div className="text-[11px] leading-snug text-white/50">{cardRole}</div>
                {cardTraits.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {cardTraits.map((trait) => (
                      <span
                        key={trait}
                        className="rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[9px] font-medium uppercase tracking-[0.1em] text-white/55"
                      >
                        {trait}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* subtitles */}
      <div className="absolute bottom-[13vh] left-0 right-0 flex justify-center px-6">
        <AnimatePresence mode="wait">
          {subtitlesOn && activeLine && (
            <motion.div
              key={`${activeLine.shot}:${activeLine.text}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.28 }}
              className="max-w-3xl rounded-2xl border border-white/[0.07] bg-black/55 px-4 py-3 text-center backdrop-blur-md sm:px-7 sm:py-4"
            >
              {activeLine.speaker !== "narrator" && (
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.2em]" style={{ color: activeLine.speaker === "player" ? "#f5cf6b" : accent }}>
                  {speakerLabel(activeLine.speaker)}
                  {speakerSub(activeLine.speaker) && (
                    <span className="ml-2 font-normal normal-case tracking-normal text-white/35">{speakerSub(activeLine.speaker)}</span>
                  )}
                </div>
              )}
              <div
                className={`text-balance text-base leading-relaxed sm:text-xl ${
                  activeLine.speaker === "narrator" ? "font-serif italic text-white/80" : "text-white"
                }`}
              >
                {activeLine.text}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* bottom controls: progress + skip */}
      <div className="pointer-events-auto absolute bottom-0 left-0 right-0 flex items-center justify-between gap-4 px-5 sm:px-9" style={{ height: "10.5vh" }}>
        <div className="flex flex-1 items-center gap-3">
          <span className="font-mono text-[10px] tabular-nums text-white/35">
            {Math.min(total, elapsed).toFixed(0).padStart(2, "0")} / {total.toFixed(0)}s
          </span>
          <div className="h-[3px] max-w-[220px] flex-1 overflow-hidden rounded-full bg-white/10 sm:max-w-xs">
            <div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${progress * 100}%`, background: accent }} />
          </div>
        </div>
        <div className="flex items-center gap-3">
          {!subtitlesOn && (
            <span className="hidden items-center gap-1.5 text-[11px] text-white/35 sm:flex">
              <Icon name="captions-off" size={13} /> Subtitles off
            </span>
          )}
          {def.skippable ? (
            <button
              onClick={finish}
              className="flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white/80 backdrop-blur transition hover:border-white/40 hover:bg-white/10 hover:text-white"
            >
              Skip <Icon name="skip-forward" size={14} />
            </button>
          ) : (
            <span className="flex items-center gap-2 text-[11px] text-white/35">
              <KeyCap>Space</KeyCap> plays out — no skip on story openers
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
