"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useGame } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { CHARACTER_MAP, CHARACTER_ORDER } from "@/game/data/characters";
import { CHAPTER_MAP } from "@/game/data/chapters";
import type { GameSave } from "@/game/types";
import {
  deleteSlot,
  formatPlaytime,
  lastPlayedLabel,
  listSlots,
  loadAutosave,
  loadSlot,
  slotMeta,
  type SlotMeta,
} from "@/game/systems/save";
import { cloudDownloadSaves, supabaseEnabled } from "@/game/lib/supabase";
import { audio } from "@/game/systems/audio";
import { getScene } from "@/game/data/scenes";
import { Portrait } from "./Portrait";
import { Btn, Icon, Kicker, PanelShell, Pill, inr } from "./kit";
import { SettingsContent } from "./SettingsContent";
import { ControlsContent } from "./ControlsContent";

const FEATURED = ["arjun", "riya", "vikram", "meera", "kabir", "ananya"];

const TICKER = [
  "WACC",
  "DCF",
  "EBITDA",
  "ROE",
  "Gross margin",
  "Terminal value",
  "CAPM",
  "Current ratio",
  "Debt / equity",
  "Free cash flow",
  "Due diligence",
  "Synergy",
  "Working capital",
  "Beta",
  "Enterprise value",
];

export function MainMenu({ onNewCareer }: { onNewCareer: (slot: number) => void }) {
  const [slots, setSlots] = useState<(SlotMeta | null)[]>(() => listSlots());
  const [cloud, setCloud] = useState<GameSave[]>([]);
  const [modal, setModal] = useState<"none" | "load" | "settings" | "controls" | "credits">("none");
  const [selected, setSelected] = useState("arjun");
  const [autosaveMeta, setAutosaveMeta] = useState<SlotMeta | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = () => {
    setSlots(listSlots());
    const auto = loadAutosave();
    setAutosaveMeta(auto ? slotMeta(auto) : null);
  };

  useEffect(() => {
    refresh();
    const initAudio = () => {
      audio.init();
      const s = useGame.getState().settings;
      audio.applySettings({
        master: s.masterVolume,
        music: s.musicVolume,
        sfx: s.sfxVolume,
        ambience: s.ambienceVolume,
        voice: s.voiceVolume,
        muted: s.muted,
      });
      audio.setMusic("menu");
      audio.setAmbience(null);
      window.removeEventListener("pointerdown", initAudio);
      window.removeEventListener("keydown", initAudio);
    };
    window.addEventListener("pointerdown", initAudio);
    window.addEventListener("keydown", initAudio);
    if (supabaseEnabled) {
      cloudDownloadSaves()
        .then((saves) => setCloud(saves))
        .catch(() => undefined);
    }
    return () => {
      window.removeEventListener("pointerdown", initAudio);
      window.removeEventListener("keydown", initAudio);
    };
  }, []);

  const latestSlot = useMemo(() => {
    const withDates = slots
      .filter((s): s is SlotMeta => Boolean(s))
      .sort((a, b) => (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
    return withDates[0] ?? null;
  }, [slots]);

  const hasLocal = Boolean(autosaveMeta || latestSlot);

  const continueGame = (save?: GameSave | null) => {
    audio.click();
    const target = save ?? loadAutosave() ?? (latestSlot ? loadSlot(latestSlot.slot) : null);
    if (target) {
      useGame.getState().continueGame(target);
    }
  };

  const continueFromCloud = () => {
    if (!cloud.length) return;
    const sorted = [...cloud].sort((a, b) => (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
    continueGame(sorted[0]);
  };

  const startSlot = () => {
    if (hasLocal) return 1;
    const empty = slots.findIndex((s) => !s);
    return empty >= 0 ? empty + 1 : 1;
  };

  const person = CHARACTER_MAP[selected] ?? CHARACTER_MAP.arjun;
  const ch1 = CHAPTER_MAP[1];

  return (
    <div className="slide-bg scanlines relative h-full w-full overflow-hidden">
      {/* ambient decoration */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.16]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.12) 1px, transparent 1px)",
          backgroundSize: "72px 72px",
          maskImage: "radial-gradient(ellipse at 50% 20%, black 10%, transparent 72%)",
          WebkitMaskImage: "radial-gradient(ellipse at 50% 20%, black 10%, transparent 72%)",
        }}
      />
      <div className="pointer-events-none absolute -left-40 top-1/4 h-[520px] w-[520px] rounded-full bg-gold-500/[0.07] blur-[130px]" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-[460px] w-[460px] rounded-full bg-signal-blue/[0.07] blur-[130px]" />

      {/* top bar */}
      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-9">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold-500/40 bg-gold-500/10 font-mono text-sm font-bold text-gold-300">
            CL
          </div>
          <div>
            <div className="text-[13px] font-semibold tracking-[0.22em] text-white/85">CORPORATE LIFE</div>
            <div className="text-[10px] uppercase tracking-[0.2em] text-white/35">Meridian District</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Btn size="sm" variant="subtle" icon="settings" onClick={() => { audio.click(); setModal("settings"); }}>
            Settings
          </Btn>
          <Btn size="sm" variant="subtle" icon="help-circle" onClick={() => { audio.click(); setModal("controls"); }}>
            How to play
          </Btn>
          <Btn size="sm" variant="subtle" icon="award" onClick={() => { audio.click(); setModal("credits"); }}>
            Credits
          </Btn>
        </div>
      </header>

      {/* main split */}
      <main className="relative z-10 mx-auto grid h-[calc(100%-150px)] w-full max-w-[1400px] grid-cols-1 items-center gap-10 overflow-y-auto px-6 pb-6 sm:px-10 lg:grid-cols-[1.08fr_0.92fr] lg:overflow-hidden">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }} className="max-w-2xl">
          <div className="mb-4 flex items-center gap-2">
            <span className="h-px w-8 bg-gold-500/70" />
            <Kicker className="text-gold-300/80">An open-world career RPG · Finance taught by living it</Kicker>
          </div>
          <h1 className="text-balance text-5xl font-semibold leading-[0.92] tracking-[-0.04em] text-white sm:text-7xl xl:text-[92px]">
            CORPORATE
            <br />
            <span className="gold-text">LIFE</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-white/60 sm:text-lg">
            You start Monday morning in a studio apartment with a suit, a laptop, and a desk on Floor 14. Eight
            chapters later, the board votes on whether the company — and your career — survives.
          </p>

          <div className="mt-6 flex flex-wrap gap-2">
            <Pill tone="gold">8 chapters</Pill>
            <Pill tone="neutral">30 missions</Pill>
            <Pill tone="neutral">15 characters with memory</Pill>
            <Pill tone="blue">6 finance labs</Pill>
            <Pill tone="green">Explorable 3D district</Pill>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:max-w-md">
            {(hasLocal || autosaveMeta || cloud.length > 0) && (
              <Btn
                variant="gold"
                size="lg"
                icon="play"
                className="w-full justify-start"
                onClick={() => {
                  if (hasLocal || autosaveMeta) continueGame();
                  else continueFromCloud();
                }}
              >
                <span className="flex flex-col items-start">
                  <span>Continue Career</span>
                  {(autosaveMeta || latestSlot) && (
                    <span className="text-[11px] font-medium normal-case text-[#1b1405]/70">
                      {(() => {
                        const m = (autosaveMeta ?? latestSlot)!;
                        return `${m.name} · Day ${m.day} · ${m.rank} · ${getScene(m.scene).name}`;
                      })()}
                    </span>
                  )}
                </span>
              </Btn>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Btn
                variant={hasLocal || autosaveMeta || cloud.length > 0 ? "ghost" : "gold"}
                size="lg"
                icon="plus"
                onClick={() => {
                  audio.confirm();
                  onNewCareer(startSlot());
                }}
              >
                New Career
              </Btn>
              <Btn variant="ghost" size="lg" icon="folder-open" onClick={() => { refresh(); audio.click(); setModal("load"); }}>
                Load Career
              </Btn>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3 text-[11px] text-white/35">
            <Icon name="save" size={13} />
            <span>Autosaves locally and to your Supabase cloud when configured.</span>
          </div>
        </motion.div>

        {/* right column: cast + chapter card */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12 }}
          className="hidden flex-col gap-4 lg:flex"
        >
          <div className="glass rounded-3xl p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <Kicker>People to know</Kicker>
                <div className="mt-1 text-lg font-semibold text-white">Meridian Capital, Floor 14</div>
              </div>
              <Pill tone="gold">15 NPCs</Pill>
            </div>
            <div className="flex gap-2.5">
              {FEATURED.map((id) => {
                const c = CHARACTER_MAP[id];
                const active = selected === id;
                return (
                  <button
                    key={id}
                    onClick={() => {
                      setSelected(id);
                      audio.hover();
                    }}
                    className={`group flex-1 rounded-2xl border p-1.5 transition ${
                      active ? "border-gold-500/60 bg-gold-500/10" : "border-white/[0.06] bg-black/25 hover:border-white/20"
                    }`}
                  >
                    <Portrait
                      appearance={c.appearance}
                      outfitMode="formal"
                      size={64}
                      accent={c.accentColor}
                      rounded="rounded-xl"
                      className="mx-auto"
                      mood={active ? "happy" : "neutral"}
                    />
                    <div className="mt-1.5 truncate text-center text-[10px] font-semibold text-white/70">{c.name.split(" ")[0]}</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 rounded-2xl border border-white/[0.06] bg-black/30 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold text-white">{person.name}</div>
                  <div className="text-xs text-white/40">{person.profession}</div>
                </div>
                <div className="flex flex-wrap justify-end gap-1">
                  {person.personality.slice(0, 2).map((t) => (
                    <Pill key={t} tone="neutral">
                      {t}
                    </Pill>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-white/60">“{person.greeting}”</p>
              <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-gold-300/70">
                <Icon name="lightbulb" size={12} />
                {person.financeTip}
              </div>
            </div>
          </div>

          <div className="glass flex items-center gap-4 rounded-3xl p-4">
            <div className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl border border-gold-500/30 bg-gold-500/10 text-gold-300">
              <Icon name="briefcase" size={22} />
            </div>
            <div className="min-w-0 flex-1">
              <Kicker>Chapter one</Kicker>
              <div className="mt-0.5 truncate text-sm font-semibold text-white">{ch1?.title ?? "The First Day"}</div>
              <div className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-white/45">{ch1?.summary}</div>
            </div>
            {latestSlot && (
              <div className="hidden flex-none text-right xl:block">
                <div className="micro">Last saved</div>
                <div className="mt-1 font-mono text-xs text-white/60">{lastPlayedLabel(latestSlot.savedAt)}</div>
              </div>
            )}
          </div>
        </motion.div>
      </main>

      {/* ticker */}
      <footer className="absolute bottom-0 left-0 right-0 z-10 border-t border-white/[0.06] bg-black/40 py-3 backdrop-blur">
        <div className="overflow-hidden">
          <div className="animate-ticker flex gap-8 whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.22em] text-white/30">
            {[...TICKER, ...TICKER].map((t, i) => (
              <span key={i} className="flex items-center gap-8">
                {t}
                <span className="text-gold-500/60">◆</span>
              </span>
            ))}
          </div>
        </div>
      </footer>

      {modal === "load" && (
        <PanelShell
          title="Load a Career"
          kicker="Saved games"
          icon="folder-open"
          onClose={() => setModal("none")}
          width="max-w-2xl"
          footer={
            <>
              <div className="text-xs text-white/35">
                {supabaseEnabled ? `Cloud sync active · ${cloud.length} cloud save${cloud.length === 1 ? "" : "s"}` : "Cloud sync off — saves stay on this device"}
              </div>
              <Btn variant="ghost" size="sm" onClick={() => setModal("none")}>Close</Btn>
            </>
          }
        >
          <div className="space-y-3">
            {slots.map((slot, i) => (
              <div key={i} className="flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-black/25 p-4">
                <div className="flex h-12 w-12 flex-none items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] font-mono text-sm font-semibold text-white/50">
                  0{i + 1}
                </div>
                {slot ? (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-white">{slot.name}</span>
                        <Pill tone="gold">{slot.rank}</Pill>
                      </div>
                      <div className="mt-1 truncate text-xs text-white/40">
                        Day {slot.day} · Chapter {slot.chapter} · {slot.sceneName} · {formatPlaytime(slot.playSeconds)} played · {lastPlayedLabel(slot.savedAt)}
                      </div>
                    </div>
                    <div className="hidden text-right sm:block">
                      <div className="micro">Cash</div>
                      <div className="font-mono text-xs text-gold-300">{inr(slot.money)}</div>
                    </div>
                    <Btn
                      variant="gold"
                      size="sm"
                      icon="play"
                      onClick={() => {
                        const save = loadSlot(i + 1);
                        if (save) continueGame(save);
                      }}
                    >
                      Load
                    </Btn>
                    <button
                      onClick={() => {
                        deleteSlot(i + 1);
                        refresh();
                        audio.click();
                      }}
                      className="flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-white/10 text-white/40 transition hover:border-signal-red/40 hover:text-signal-red"
                      title="Delete save"
                    >
                      <Icon name="trash-2" size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-white/60">Empty slot</div>
                      <div className="mt-0.5 text-xs text-white/30">Start a new career here.</div>
                    </div>
                    <Btn
                      variant="ghost"
                      size="sm"
                      icon="plus"
                      onClick={() => {
                        setModal("none");
                        onNewCareer(i + 1);
                      }}
                    >
                      New Career
                    </Btn>
                  </>
                )}
              </div>
            ))}

            {cloud.length > 0 && (
              <div className="pt-2">
                <Kicker className="mb-2">Cloud saves</Kicker>
                <div className="space-y-2">
                  {cloud.map((save, i) => {
                    const m = slotMeta(save);
                    return (
                      <div key={`${save.savedAt}-${i}`} className="flex items-center gap-4 rounded-2xl border border-signal-blue/15 bg-signal-blue/[0.04] p-3.5">
                        <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-signal-blue/25 bg-signal-blue/10 text-signal-blue">
                          <Icon name="cloud" size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-white">{m.name}</div>
                          <div className="truncate text-xs text-white/40">
                            Day {m.day} · {m.rank} · {m.sceneName} · {lastPlayedLabel(m.savedAt)}
                          </div>
                        </div>
                        <Btn variant="ghost" size="sm" icon="download" onClick={() => continueGame(save)}>
                          Load
                        </Btn>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {autosaveMeta && (
              <div className="flex items-center gap-3 rounded-2xl border border-gold-500/15 bg-gold-500/[0.04] p-3.5">
                <Icon name="save" size={16} className="text-gold-300" />
                <div className="min-w-0 flex-1 text-xs text-white/55">
                  Autosave found: <span className="text-white/80">{autosaveMeta.name}</span> · Day {autosaveMeta.day} ·{" "}
                  {lastPlayedLabel(autosaveMeta.savedAt)}
                </div>
                <Btn
                  variant="outline"
                  size="sm"
                  icon="play"
                  onClick={() => {
                    const save = loadAutosave();
                    if (save) continueGame(save);
                  }}
                >
                  Resume autosave
                </Btn>
              </div>
            )}
            {busy && <div className="text-center text-xs text-white/40">Loading…</div>}
          </div>
        </PanelShell>
      )}

      {modal === "settings" && (
        <PanelShell title="Settings" kicker="Preferences" icon="settings" onClose={() => setModal("none")} width="max-w-2xl">
          <SettingsContent />
        </PanelShell>
      )}

      {modal === "controls" && (
        <PanelShell title="How to Play" kicker="Controls & tips" icon="gamepad-2" onClose={() => setModal("none")} width="max-w-3xl">
          <ControlsContent />
        </PanelShell>
      )}

      {modal === "credits" && (
        <PanelShell title="Credits" kicker="Corporate Life" icon="award" onClose={() => setModal("none")} width="max-w-xl">
          <div className="space-y-4 text-sm leading-relaxed text-white/60">
            <p>
              <span className="font-semibold text-white">CORPORATE LIFE</span> is a self-contained open-world finance RPG.
              All 3D characters, buildings, props, signage, music, ambience and sound effects are generated procedurally at
              runtime — no external art or audio assets.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                ["World & rendering", "Three.js + React Three Fiber"],
                ["Interface", "Next.js + Tailwind CSS + Framer Motion"],
                ["State", "Zustand"],
                ["Cloud saves", "Supabase (optional)"],
                ["Finance curriculum", "WACC, DCF, ratio analysis, negotiation, presentations"],
                ["Setting", "Meridian District — a fictional financial capital"],
              ].map(([a, b]) => (
                <div key={a} className="rounded-xl border border-white/[0.06] bg-black/25 p-3">
                  <div className="micro">{a}</div>
                  <div className="mt-1 text-sm text-white/70">{b}</div>
                </div>
              ))}
            </div>
            <p className="text-xs text-white/35">
              Every company, index, person and number in the game is fictional. Nothing here is investment advice. The
              finance labs teach standard textbook methods with illustrative data.
            </p>
          </div>
        </PanelShell>
      )}
    </div>
  );
}
