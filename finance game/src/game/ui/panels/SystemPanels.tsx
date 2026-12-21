"use client";

import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { RANKS, rankName, useGame, xpForLevel } from "@/game/state/gameStore";
import { useUI } from "@/game/state/uiStore";
import { CHARACTERS, CHARACTER_MAP } from "@/game/data/characters";
import { CHAPTER_MAP } from "@/game/data/chapters";
import { CINEMATICS } from "@/game/data/cinematics";
import { getScene } from "@/game/data/scenes";
import { elevatorOptions } from "@/game/systems/interactions";
import { autosave, listSlots, saveToSlot, type SlotMeta } from "@/game/systems/save";
import { DAY_NAMES, dayOfWeek, formatClock } from "@/game/systems/clock";
import type { PanelId, SceneId } from "@/game/types";
import { audio } from "@/game/systems/audio";
import { Btn, Icon, Kicker, PanelShell, Pill, StatBar, inr } from "../kit";
import { Portrait } from "../Portrait";
import { SettingsContent } from "../SettingsContent";
import { ControlsContent } from "../ControlsContent";

// ---------------------------------------------------------------------------
// Pause menu
// ---------------------------------------------------------------------------

type PauseTab = "menu" | "save" | "settings" | "controls";

function SaveSlots({ compact = false }: { compact?: boolean }) {
  const slot = useGame((s) => s.slot);
  const [slotsVersion, setSlotsVersion] = useState(0);
  const slots = useMemo<(SlotMeta | null)[]>(() => listSlots(), [slotsVersion]);
  const game = useGame.getState();
  const save = (n: number) => {
    saveToSlot(n);
    if (n !== slot) useGame.setState({ slot: n });
    setSlotsVersion((v) => v + 1);
  };
  return (
    <div className="space-y-2.5">
      {slots.map((meta, i) => {
        const n = i + 1;
        const current = slot === n;
        return (
          <div
            key={n}
            className={`flex flex-wrap items-center gap-3 rounded-2xl border p-4 ${
              current ? "border-gold-500/35 bg-gold-500/[0.05]" : "border-white/[0.07] bg-black/25"
            }`}
          >
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] font-mono text-sm font-bold text-white/60">
              0{n}
            </div>
            <div className="min-w-0 flex-1">
              {meta ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">{meta.name || "Analyst"}</span>
                    <Pill tone="gold">{meta.rank}</Pill>
                    {current && <Pill tone="green">Active slot</Pill>}
                  </div>
                  <div className="mt-0.5 text-[11px] text-white/40">
                    Chapter {meta.chapter} · Day {meta.day} · {meta.sceneName} · {inr(meta.money)}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold text-white/55">Empty slot</div>
                  <div className="mt-0.5 text-[11px] text-white/30">No career saved here yet.</div>
                </>
              )}
            </div>
            <Btn size="sm" variant={current ? "gold" : "ghost"} icon={meta ? "refresh-cw" : "save"} onClick={() => save(n)}>
              {meta ? (current ? "Overwrite" : "Overwrite") : "Save here"}
            </Btn>
          </div>
        );
      })}
      {!compact && (
        <p className="pt-1 text-[11px] leading-relaxed text-white/35">
          Saves live in this browser and, when Supabase is connected, in your private cloud slot. The game also
          autosaves regularly to this browser.
        </p>
      )}
      <div className="sr-only">{String(game.slot)}</div>
    </div>
  );
}

function PauseMenuBody() {
  const [tab, setTab] = useState<PauseTab>("menu");
  const clock = useGame((s) => s.clock);
  const player = useGame((s) => s.player);
  const xp = useGame((s) => s.xp);
  const careerLevel = useGame((s) => s.careerLevel);
  const slot = useGame((s) => s.slot);
  const closePanel = useUI((s) => s.closePanel);
  const openPanel = useUI((s) => s.openPanel);
  const playSeconds = useGame((s) => s.playSeconds);

  const quit = () => {
    audio.close();
    autosave(true);
    useGame.getState().quitToMenu();
  };

  const tabs: { id: PauseTab; label: string; icon: string }[] = [
    { id: "menu", label: "Resume", icon: "play" },
    { id: "save", label: "Save", icon: "save" },
    { id: "settings", label: "Settings", icon: "settings" },
    { id: "controls", label: "Controls", icon: "gamepad-2" },
  ];

  return (
    <div className="space-y-5">
      <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-black/30 p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              audio.click();
              if (t.id === "menu") {
                closePanel();
                return;
              }
              setTab(t.id);
            }}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition ${
              tab === t.id ? "bg-gold-500 text-[#1b1405]" : "text-white/50 hover:bg-white/[0.05] hover:text-white"
            }`}
          >
            <Icon name={t.icon} size={13} />
            <span className="hidden sm:inline">{t.label}</span>
          </button>
        ))}
      </div>

      {tab === "menu" && (
        <>
          <div className="rounded-2xl border border-gold-500/20 bg-gold-500/[0.05] p-4">
            <div className="flex items-center gap-3">
              <Portrait appearance={player.appearance} outfitMode={player.outfitMode} size={56} accent="#e3b341" rounded="rounded-xl" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold text-white">{player.name || "Analyst"}</span>
                  <Pill tone="gold">{rankName(careerLevel)}</Pill>
                </div>
                <div className="mt-0.5 text-[11px] text-white/45">
                  {getScene(useGame.getState().scene).name} · Day {clock.day} ({DAY_NAMES[dayOfWeek(clock.day)]}) ·{" "}
                  {formatClock(clock.minutes)}
                </div>
              </div>
              <div className="hidden text-right sm:block">
                <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">Play time</div>
                <div className="font-mono text-xs text-white/65">
                  {Math.floor(playSeconds / 3600)}h {Math.floor((playSeconds % 3600) / 60)}m
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <StatBar value={xp} max={Math.max(1, xpForLevel(careerLevel))} color="#f5cf6b" height={5} className="flex-1" />
              <span className="font-mono text-[10px] text-white/40">
                Lv {careerLevel} · {xp}/{xpForLevel(careerLevel)} XP
              </span>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Btn variant="gold" size="lg" icon="play" className="w-full" onClick={closePanel}>
              Resume career
            </Btn>
            <Btn variant="ghost" icon="save" className="w-full" onClick={() => setTab("save")}>
              Save / Load slot
            </Btn>
            <Btn variant="ghost" icon="map" className="w-full" onClick={() => openPanel("map")}>
              District map
            </Btn>
            <Btn variant="ghost" icon="book-open" className="w-full" onClick={() => openPanel("journal")}>
              Journal
            </Btn>
            <Btn variant="ghost" icon="briefcase" className="w-full" onClick={() => openPanel("inventory")}>
              Briefcase
            </Btn>
            <Btn variant="ghost" icon="sparkles" className="w-full" onClick={() => openPanel("skills")}>
              Skills &amp; career
            </Btn>
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-black/25 p-4">
            <Kicker className="mb-2">Quick reference</Kicker>
            <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-[11px] text-white/45 sm:grid-cols-3">
              <span><b className="text-white/70">WASD</b> move</span>
              <span><b className="text-white/70">Shift</b> sprint</span>
              <span><b className="text-white/70">Space</b> jump</span>
              <span><b className="text-white/70">E</b> interact / talk</span>
              <span><b className="text-white/70">M</b> map</span>
              <span><b className="text-white/70">J</b> journal</span>
              <span><b className="text-white/70">I</b> briefcase</span>
              <span><b className="text-white/70">Esc</b> pause / close</span>
              <span><b className="text-white/70">Mouse</b> look · wheel zoom</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4">
            <span className="text-[11px] text-white/30">Career slot 0{slot || 1} · autosaves continuously</span>
            <div className="flex gap-2">
              <Btn variant="subtle" size="sm" icon="info" onClick={() => openPanel("credits")}>
                Credits
              </Btn>
              <Btn variant="danger" size="sm" icon="log-out" onClick={quit}>
                Save &amp; return to title
              </Btn>
            </div>
          </div>
        </>
      )}

      {tab === "save" && (
        <div className="space-y-3">
          <Kicker>Manual save slots</Kicker>
          <SaveSlots />
        </div>
      )}

      {tab === "settings" && <SettingsContent />}
      {tab === "controls" && <ControlsContent />}
    </div>
  );
}

export function PausePanel() {
  const closePanel = useUI((s) => s.closePanel);
  return (
    <PanelShell
      title="Paused"
      kicker="Corporate Life"
      icon="pause"
      onClose={closePanel}
      width="max-w-2xl"
      bodyClass="py-4 sm:py-5"
    >
      <PauseMenuBody />
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// Simple wrapper panels
// ---------------------------------------------------------------------------

export function SavePanel() {
  const closePanel = useUI((s) => s.closePanel);
  return (
    <PanelShell title="Save Career" kicker="Local slots · browser storage" icon="save" onClose={closePanel} width="max-w-2xl">
      <SaveSlots />
    </PanelShell>
  );
}

export function SettingsPanel() {
  const closePanel = useUI((s) => s.closePanel);
  return (
    <PanelShell title="Settings" kicker="Audio · Camera · Graphics" icon="settings" onClose={closePanel} width="max-w-2xl">
      <SettingsContent />
    </PanelShell>
  );
}

export function ControlsPanel() {
  const closePanel = useUI((s) => s.closePanel);
  return (
    <PanelShell title="How to Play" kicker="Controls & systems" icon="gamepad-2" onClose={closePanel} width="max-w-2xl">
      <ControlsContent />
    </PanelShell>
  );
}

export function CreditsPanel() {
  const closePanel = useUI((s) => s.closePanel);
  return (
    <PanelShell title="Credits" kicker="Corporate Life" icon="info" onClose={closePanel} width="max-w-xl">
      <div className="space-y-5 text-sm leading-relaxed text-white/60">
        <p>
          <span className="font-semibold text-white">Corporate Life</span> is an original open-world corporate RPG and
          finance learning game set in the fictional Meridian District. Every character, company and number is
          fictional.
        </p>
        <div>
          <Kicker className="mb-2">Built with</Kicker>
          <div className="flex flex-wrap gap-1.5">
            {["Next.js", "React Three Fiber", "Three.js", "Zustand", "Framer Motion", "Tailwind CSS", "Supabase"].map((t) => (
              <Pill key={t} tone="neutral">{t}</Pill>
            ))}
          </div>
        </div>
        <div>
          <Kicker className="mb-2">Finance topics covered</Kicker>
          <div className="flex flex-wrap gap-1.5">
            {["Financial statements", "WACC & CAPM", "DCF valuation", "Terminal value", "Budgeting & variance", "Negotiation", "Board presentations"].map((t) => (
              <Pill key={t} tone="gold">{t}</Pill>
            ))}
          </div>
        </div>
        <p className="text-xs text-white/35">
          All 3D characters, city geometry, textures, music and sound effects are generated procedurally at runtime.
          Nothing here is investment advice.
        </p>
      </div>
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// Notice board
// ---------------------------------------------------------------------------

interface NoticeDef {
  title: string;
  kicker: string;
  icon: string;
  accent: string;
  body: { heading?: string; text: string }[];
  confirmLabel?: string;
}

function noticeDef(payload: string | null, playerName: string, day: number): NoticeDef {
  switch (payload) {
    case "sleep_confirm":
      return {
        title: "Turn in for the night?",
        kicker: "Riverside Residences",
        icon: "bed-double",
        accent: "#a78bfa",
        body: [
          {
            text: `It's ${formatClock(useGame.getState().clock.minutes)} on Day ${day}. Sleeping ends the day, restores your energy, pays any salary due, charges rent and brings tomorrow's opportunities. Unsaved progress is kept by the autosave.`,
          },
        ],
        confirmLabel: "Sleep until 07:00",
      };
    case "city_news":
      return {
        title: "The Meridian Ledger",
        kicker: "District headlines",
        icon: "newspaper",
        accent: "#5ab8ff",
        body: [
          {
            heading: "Meridian Capital shakes up the floor",
            text: "Analyst turnover at Meridian is at a five-year low, and insiders say Head of Corporate Finance Vikram Malhotra is quietly planning his succession. Two names keep surfacing in the corridor: Kabir Sethi and a new hire nobody can pronounce yet.",
          },
          {
            heading: "Lumen Systems raises again",
            text: "Launchpad Hub's favourite infrastructure startup closed a fresh round. CEO & founder Ishita Roy told reporters the company is 'not for sale at a discount', sending speculation about a strategic buyer straight to Meridian's executive floor.",
          },
          {
            heading: "Northbridge holds rates",
            text: "Northbridge Bank's Wealth Advisor notes savings rates remain steady. Rainy-day balances still earn interest — a quiet edge for analysts who read their contracts.",
          },
        ],
      };
    case "directory":
      return {
        title: "Meridian Capital — Directory",
        kicker: "HQ Lobby",
        icon: "building-2",
        accent: "#e3b341",
        body: [
          { heading: "Floor 14 — Corporate Finance", text: "Your desk, the finance bay, the boardroom, the team notice board and the department printer. Entrance by elevator from the lobby." },
          { heading: "Floor 32 — Executive Suite", text: "Office of the CEO Arjun Mehta, CFO Riya Kapoor, the executive boardroom and the board's agenda. Access by elevator; expect to be challenged." },
          { heading: "Visitors & guests", text: "All visitors sign in at the lobby terminal. First-day analysts should check in at reception before heading up." },
          { heading: "People you will meet", text: CHARACTERS.filter((c) => ["arjun", "riya", "kabir", "ananya", "vikram", "priya"].includes(c.id)).map((c) => `${c.name} — ${c.role}`).join(" · ") },
        ],
      };
    case "office_rumors":
      return {
        title: "Team Notice Board",
        kicker: "Floor 14 · Corporate Finance",
        icon: "clipboard-list",
        accent: "#e3b341",
        body: [
          { heading: "Q3 pack — sign-off", text: "All analysts must have their review materials checked against the source statements before the pack goes up. Footnotes are not optional." },
          { heading: "Model standards", text: "Valuation models must show WACC build-up and a DCF. 'It came from a spreadsheet online' is not an audit trail." },
          { heading: "House style", text: "When the room gets loud, the person with the clearest number wins. Bring the number." },
          { heading: "Rumour mill notice", text: "Management reminds staff that unverified restructuring rumours must be brought to HR or a manager, not repeated at the coffee machine." },
        ],
      };
    case "board_agenda":
      return {
        title: "Board Agenda — Confidential",
        kicker: "Floor 32 · Executive Suite",
        icon: "landmark",
        accent: "#f5cf6b",
        body: [
          { heading: "Project Atlas", text: "The board will vote on Meridian's proposed acquisition of Lumen Systems. The recommendation must cover valuation, walk-away price and the integration risk." },
          { heading: "What the board weighs", text: "Directors vote on more than the model. Coalition support from the CEO, CFO and independent directors is earned through the quarter." },
          { heading: "Reminder", text: "Material non-public information must never leave this floor. The board reads integrity into the numbers." },
        ],
      };
    case "side_quests":
      return {
        title: "Community Board",
        kicker: "Brew & Ledger · Meridian District",
        icon: "clipboard-list",
        accent: "#a78bfa",
        body: [
          { heading: "Small favours, real relationships", text: "Local founders, recruiters and neighbours pin requests here. Lending a hand pays cash, XP and relationship gains." },
          { heading: "How to take one on", text: "You can carry up to three open favours at once. Ask at the counter or use the workstation's 'Side requests' tab in your office." },
          { heading: "Today's queue", text: `${day} day${day === 1 ? "" : "s"} into your career. The board refreshes as you make a name for yourself.` },
        ],
      };
    case "bank_advice":
      return {
        title: "Northbridge Bank — Wealth Desk",
        kicker: "Savings & liquidity",
        icon: "landmark",
        accent: "#5ab8ff",
        body: [
          { heading: "Pay yourself first", text: "Move a slice of every salary into savings before the weekend does it for you. Savings earn interest overnight; cash under the mattress earns nothing." },
          { heading: "Watch the rent line", text: "Rent is deducted automatically each day at the end of the day. A bigger apartment restores more stress overnight — but never let rent outrun your salary." },
          { heading: "Emergency fund", text: "Three months of expenses is the textbook cushion. In practice, even ₹25,000 set aside turns a surprise into an inconvenience." },
          { heading: "Use the ATM", text: "Deposits and withdrawals are instant. The ATM is right beside this desk." },
        ],
      };
    case "startup_jobs":
      return {
        title: "Launchpad Hub — Job Board",
        kicker: "Startups hiring",
        icon: "rocket",
        accent: "#ff8b6b",
        body: [
          { heading: "Lumen Systems (Seed → Series A)", text: "Infrastructure analytics for mid-market banks. Hiring a founding finance analyst. Equity is paper until it isn't — ask about runway." },
          { heading: "Founders' note", text: "Ishita Roy built Lumen out of a frustration: banks run strategy on spreadsheets nobody trusts. She still answers her own emails." },
          { heading: "Career perspective", text: "Big-company training opens doors. Startup equity closes them — sometimes on a better house. Worth a coffee chat either way." },
        ],
      };
    case "alumni":
      return {
        title: "Ashford Business School — Alumni Network",
        kicker: "Old classmates, open doors",
        icon: "graduation-cap",
        accent: "#5ab8ff",
        body: [
          { heading: "Meera Khanna (Class of '11)", text: "Investment banking mentor and guest lecturer. Known for shredding weak assumptions and buying coffee for anyone who defends a number." },
          { heading: "Why alumni matter", text: "Most senior rooms are small. A good word from someone who watched you think travels further than a polished CV." },
          { heading: "Upcoming lectures", text: "Valuation in volatile markets · Project finance basics · Negotiating your first offer. Check the school notice board for timing." },
        ],
      };
    case "conference_agenda":
      return {
        title: "Fintech Summit — Today's Agenda",
        kicker: "Conference Centre",
        icon: "calendar-days",
        accent: "#5ab8ff",
        body: [
          { heading: "10:30 — Where the growth is", text: "Founders and analysts on the next wave of financial infrastructure. Coffee at the back; business cards optional." },
          { heading: "13:00 — Networking lunch", text: "The most valuable thirty minutes of the day. Recruiters (Neha), investors (Aditya) and founders (Ishita) are all in the room." },
          { heading: "16:00 — Deal-making in a higher-rate world", text: "How WACC and cost of capital changed the way boards approve acquisitions. Relevant if you're circling a deal." },
        ],
      };
    case "visitor":
      return {
        title: "Welcome to Meridian Capital",
        kicker: "HQ Lobby · Reception",
        icon: "badge-check",
        accent: "#e3b341",
        body: [
          { heading: `Signed in: ${playerName}`, text: "Your visitor badge has been issued for Floor 14 — Corporate Finance. The security turnstile at the back opens for your badge." },
          { heading: "First day checklist", text: "Take the elevator to Floor 14, find your desk in the finance bay, and check in with Vikram Malhotra. Press E at the elevator when you're ready." },
        ],
      };
    default:
      return {
        title: "Notice",
        kicker: "Meridian District",
        icon: "info",
        accent: "#e3b341",
        body: [{ text: "Nothing posted here right now. Check back later." }],
      };
  }
}

export function NoticePanel() {
  const closePanel = useUI((s) => s.closePanel);
  const payload = useUI((s) => s.panelPayload);
  const openPanel = useUI((s) => s.openPanel);
  const playerName = useGame((s) => s.player.name || "Analyst");
  const day = useGame((s) => s.clock.day);
  const def = useMemo(() => noticeDef(payload, playerName, day), [payload, playerName, day]);

  const confirm = () => {
    audio.click();
    if (payload === "sleep_confirm") {
      closePanel();
      useGame.getState().sleep();
    } else if (payload === "side_quests") {
      openPanel("computer");
    } else if (payload === "directory" || payload === "visitor") {
      openPanel("elevator");
    } else {
      closePanel();
    }
  };

  return (
    <PanelShell
      title={def.title}
      kicker={def.kicker}
      icon={def.icon}
      onClose={closePanel}
      width="max-w-2xl"
      accent={def.accent}
      footer={
        <>
          <span className="text-[11px] text-white/35">Meridian District · Day {day}</span>
          <div className="flex gap-2">
            <Btn variant="ghost" size="sm" icon="x" onClick={closePanel}>
              Close
            </Btn>
            <Btn variant="gold" size="sm" icon={payload === "sleep_confirm" ? "moon" : payload === "visitor" ? "arrow-up" : "check"} onClick={confirm}>
              {payload === "sleep_confirm" ? "Sleep" : payload === "visitor" ? "Go to elevator" : payload === "directory" ? "Take the elevator" : payload === "side_quests" ? "Open workstation" : "Noted"}
            </Btn>
          </div>
        </>
      }
    >
      <div className="space-y-4">
        {def.body.map((b, i) => (
          <div key={i} className="rounded-2xl border border-white/[0.06] bg-black/25 p-4">
            {b.heading && <div className="mb-1 text-sm font-semibold text-white/90">{b.heading}</div>}
            <p className="text-[13px] leading-relaxed text-white/55">{b.text}</p>
          </div>
        ))}
      </div>
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// Elevator
// ---------------------------------------------------------------------------

export function ElevatorPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const scene = useGame((s) => s.scene);
  const options = useMemo(() => elevatorOptions(scene), [scene]);

  const go = (target: SceneId, spawn: string) => {
    audio.elevator();
    useUI.getState().closePanel();
    useGame.getState().enterScene(target, spawn);
  };

  return (
    <PanelShell
      title="Elevator"
      kicker={getScene(scene).name}
      icon="arrow-up-down"
      onClose={closePanel}
      width="max-w-md"
      accent="#7cc4ff"
      footer={
        <>
          <span className="text-[11px] text-white/35">Meridian Capital HQ · Express lift</span>
          <Btn variant="ghost" size="sm" icon="x" onClick={closePanel}>
            Step out
          </Btn>
        </>
      }
    >
      {options.length === 0 ? (
        <p className="text-sm leading-relaxed text-white/45">
          The lift only serves the Meridian Capital tower. Head back to HQ to use it.
        </p>
      ) : (
        <div className="space-y-2">
          {options.map((o) => (
            <button
              key={`${o.scene}:${o.spawn}`}
              onClick={() => go(o.scene, o.spawn)}
              className="group flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] bg-black/25 p-4 text-left transition hover:border-sky-300/35 hover:bg-sky-300/[0.05]"
            >
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-sky-300/25 bg-sky-300/[0.08] text-sky-200">
                <Icon name="building-2" size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-white/90">{o.label}</span>
                <span className="mt-0.5 block text-[11px] text-white/40">{o.hint}</span>
              </span>
              <Icon name="chevron-right" size={16} className="flex-none text-white/20 transition group-hover:text-sky-200" />
            </button>
          ))}
        </div>
      )}
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// ATM
// ---------------------------------------------------------------------------

export function AtmPanel() {
  const closePanel = useUI((s) => s.closePanel);
  const economy = useGame((s) => s.economy);
  const [amount, setAmount] = useState("5000");
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const value = Math.floor(Number(amount.replace(/[^0-9]/g, "")) || 0);

  const run = (kind: "deposit" | "withdraw") => {
    setError(null);
    setFlash(null);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Enter a rupee amount first.");
      audio.error();
      return;
    }
    if (kind === "deposit" && value > economy.money) {
      setError("That's more cash than you're carrying.");
      audio.error();
      return;
    }
    if (kind === "withdraw" && value > economy.savings) {
      setError("Not enough in savings for that withdrawal.");
      audio.error();
      return;
    }
    const ok = useGame.getState().bankTransaction(kind, value);
    if (ok) setFlash(kind === "deposit" ? `Deposited ${inr(value)} into savings.` : `Withdrew ${inr(value)} to cash.`);
  };

  return (
    <PanelShell
      title="Northbridge ATM"
      kicker="Meridian District · 24-hour banking"
      icon="landmark"
      onClose={closePanel}
      width="max-w-lg"
      accent="#5ab8ff"
      footer={
        <>
          <span className="text-[11px] text-white/35">Savings earn interest each night.</span>
          <Btn variant="ghost" size="sm" icon="x" onClick={closePanel}>
            Done
          </Btn>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-gold-500/25 bg-gold-500/[0.06] p-4">
          <Kicker>Cash on hand</Kicker>
          <div className="mt-1 font-mono text-xl font-semibold text-gold-200">{inr(economy.money)}</div>
        </div>
        <div className="rounded-2xl border border-sky-300/25 bg-sky-300/[0.06] p-4">
          <Kicker>Savings balance</Kicker>
          <div className="mt-1 font-mono text-xl font-semibold text-sky-200">{inr(economy.savings)}</div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-white/[0.07] bg-black/25 p-4">
        <label className="mb-2 block text-xs font-medium text-white/55">Amount (₹)</label>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-mono text-base text-white/35">₹</span>
          <input
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value.replace(/[^0-9]/g, "").slice(0, 9));
              setError(null);
              setFlash(null);
            }}
            inputMode="numeric"
            className="panel-input pl-9 font-mono text-lg"
            placeholder="0"
          />
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {[1000, 5000, 10000, 25000, 50000].map((v) => (
            <button
              key={v}
              onClick={() => {
                audio.hover();
                setAmount(String(v));
                setError(null);
                setFlash(null);
              }}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 font-mono text-[11px] text-white/55 transition hover:border-gold-500/40 hover:text-gold-200"
            >
              {inr(v)}
            </button>
          ))}
        </div>
        {error && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-300/25 bg-rose-300/[0.06] px-3 py-2 text-xs text-rose-100">
            <Icon name="alert-triangle" size={13} /> {error}
          </div>
        )}
        {flash && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300/25 bg-emerald-300/[0.06] px-3 py-2 text-xs text-emerald-100">
            <Icon name="check-circle-2" size={13} /> {flash}
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Btn variant="gold" icon="arrow-down-to-line" disabled={value <= 0 || value > economy.money} onClick={() => run("deposit")}>
            Deposit to savings
          </Btn>
          <Btn variant="ghost" icon="arrow-up-from-line" disabled={value <= 0 || value > economy.savings} onClick={() => run("withdraw")}>
            Withdraw to cash
          </Btn>
        </div>
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-white/35">
        Salary lands in cash at the end of each weekday. Savings are a cushion for rent, deposits and opportunities — but
        cash is what the shop and the cab accept.
      </p>
    </PanelShell>
  );
}

// ---------------------------------------------------------------------------
// Ending
// ---------------------------------------------------------------------------

const ENDING_META: Record<string, { title: string; subtitle: string; accent: string; icon: string; blurb: string }> = {
  honest: {
    title: "The Honest Executive",
    subtitle: "You told the truth when a lie was cheaper.",
    accent: "#f5cf6b",
    icon: "shield-check",
    blurb:
      "You built your career on clean numbers and straight answers. The board trusts you because you gave them reasons to — and the market rewarded it.",
  },
  dealmaker: {
    title: "The Dealmaker",
    subtitle: "You closed the deal everyone said was impossible.",
    accent: "#ff8b6b",
    icon: "handshake",
    blurb:
      "You played hard, and you played to win. Atlas is yours, the price is paid, and the next deal is already on someone's desk.",
  },
  operator: {
    title: "The Operator",
    subtitle: "You learned how the building really works.",
    accent: "#7cc4ff",
    icon: "chess-knight",
    blurb:
      "You survived every room, every rival and every rumour. You know which levers move people — and you use them with a steady hand.",
  },
  fall: {
    title: "The Fall",
    subtitle: "The vote didn't go your way.",
    accent: "#ff6b6b",
    icon: "trending-down",
    blurb:
      "Atlas was rejected and the floor remembered who backed it. It isn't the end of your story — only the end of this chapter at Meridian.",
  },
};

export function EndingPanel() {
  const endingId = useUI((s) => s.ending);
  const payload = useUI((s) => s.panelPayload);
  const setEnding = useUI((s) => s.setEnding);
  const closePanel = useUI((s) => s.closePanel);
  const player = useGame((s) => s.player);
  const clock = useGame((s) => s.clock);
  const economy = useGame((s) => s.economy);
  const careerLevel = useGame((s) => s.careerLevel);
  const reputation = useGame((s) => s.reputation);
  const relationships = useGame((s) => s.relationships);
  const completed = useGame((s) => s.missions.completed);
  const financeCompleted = useGame((s) => s.financeCompleted);
  const playSeconds = useGame((s) => s.playSeconds);
  const base = (endingId ?? (payload ? payload.replace("ending_", "") : "operator")) || "operator";
  const meta = ENDING_META[base] ?? ENDING_META.operator;
  const title = CINEMATICS[`ending_${base}`]?.title ?? meta.title;

  const allies = Object.entries(relationships)
    .filter(([, r]) => r.met && r.friendship + r.trust + r.respect >= 120)
    .map(([id]) => CHARACTER_MAP[id]?.name?.split(" ")[0])
    .filter(Boolean);

  const done = () => {
    audio.confirm();
    setEnding(null);
    closePanel();
    autosave(true);
    useGame.getState().quitToMenu();
  };

  return (
    <PanelShell
      title={title}
      kicker={`Career ending · ${meta.subtitle}`}
      icon={meta.icon}
      onClose={closePanel}
      width="max-w-3xl"
      accent={meta.accent}
      footer={
        <>
          <span className="text-[11px] text-white/35">Thank you for playing Corporate Life.</span>
          <div className="flex gap-2">
            <Btn variant="ghost" size="sm" icon="play" onClick={closePanel}>
              Keep exploring
            </Btn>
            <Btn variant="gold" size="sm" icon="log-out" onClick={done}>
              Return to title
            </Btn>
          </div>
        </>
      }
    >
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
        <div className="rounded-3xl border p-6 text-center" style={{ borderColor: `${meta.accent}33`, background: `${meta.accent}0d` }}>
          <div
            className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border"
            style={{ borderColor: `${meta.accent}55`, background: `${meta.accent}18`, color: meta.accent }}
          >
            <Icon name={meta.icon} size={30} />
          </div>
          <Kicker>{player.name || "Analyst"} · {rankName(careerLevel)}</Kicker>
          <h3 className="mt-1.5 font-serif text-3xl font-semibold text-white sm:text-4xl">{title}</h3>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/60">{meta.blurb}</p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            ["calendar", "Days", String(clock.day)],
            ["target", "Missions", String(completed.length)],
            ["graduation-cap", "Finance labs", String(Object.keys(financeCompleted).length)],
            ["clock", "Play time", `${Math.floor(playSeconds / 3600)}h ${Math.floor((playSeconds % 3600) / 60)}m`],
          ].map(([icon, label, value]) => (
            <div key={label} className="rounded-2xl border border-white/[0.07] bg-black/25 p-4 text-center">
              <Icon name={icon} size={16} className="mx-auto mb-1.5 text-gold-300/80" />
              <div className="font-mono text-lg font-semibold text-white">{value}</div>
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/35">{label}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
            <Kicker className="mb-2.5">Final standing</Kicker>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between"><span className="text-white/45">Rank</span><span className="font-medium text-gold-200">{rankName(careerLevel)}</span></div>
              <div className="flex justify-between"><span className="text-white/45">Net worth</span><span className="font-mono text-white/80">{inr(economy.money + economy.savings)}</span></div>
              <div className="flex justify-between"><span className="text-white/45">Total earned</span><span className="font-mono text-white/80">{inr(economy.totalEarned)}</span></div>
              <div>
                <div className="mb-1 flex justify-between"><span className="text-white/45">Reputation</span><span className="font-mono text-sky-200">{Math.round(reputation)} / 100</span></div>
                <StatBar value={reputation} max={100} color="#5ab8ff" height={4} />
              </div>
            </div>
          </div>
          <div className="rounded-2xl border border-white/[0.07] bg-black/25 p-4">
            <Kicker className="mb-2.5">People in your corner</Kicker>
            {allies.length ? (
              <div className="flex flex-wrap gap-1.5">
                {allies.map((n) => (
                  <Pill key={n} tone="green">{n}</Pill>
                ))}
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-white/40">You climbed alone. The next run might be friendlier.</p>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-white/35">
              Other endings depend on who you backed, how you handled Project Atlas and how you competed with Kabir. Start a
              new career or load an earlier save to see a different summit.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 text-center text-xs leading-relaxed text-white/40">
          {RANKS.length - 1} promotions · {Object.keys(CHAPTER_MAP).length} chapters · one executive floor. Your save
          stays in slot 0{useGame.getState().slot || 1} if you want to keep exploring Meridian.
        </div>
      </motion.div>
    </PanelShell>
  );
}

export type { PanelId };
