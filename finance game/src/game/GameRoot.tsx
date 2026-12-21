"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_SETTINGS, useGame } from "@/game/state/gameStore";
import { useUI, type Screen } from "@/game/state/uiStore";
import { CINEMATICS } from "@/game/data/cinematics";
import { getScene } from "@/game/data/scenes";
import { loadSettings, autosave } from "@/game/systems/save";
import {
  cameraRuntime,
  controlRuntime,
  inputRuntime,
  interactionRuntime,
  playerRuntime,
  touchRuntime,
} from "@/game/systems/runtime";
import { audio, type MusicMood } from "@/game/systems/audio";
import { deriveWeather, setWeatherOverride, useWeather } from "@/game/systems/weather";
import { useAtmosphere } from "@/game/world/atmosphereStore";
import { npcPositions } from "@/game/world/npcRegistry";
import type { GameSettings } from "@/game/types";
import { GameCanvas } from "@/game/world/GameCanvas";
import { MainMenu } from "@/game/ui/MainMenu";
import { CharacterCreator } from "@/game/ui/CharacterCreator";
import { HUD } from "@/game/ui/HUD";
import { DialogueUI } from "@/game/ui/DialogueUI";
import { CinematicUI } from "@/game/ui/CinematicUI";
import { FinanceTaskUI } from "@/game/ui/FinanceTaskUI";
import {
  ComputerPanel,
  HousingPanel,
  InventoryPanel,
  JournalPanel,
  MapPanel,
  ShopPanel,
  SkillsPanel,
  WardrobePanel,
} from "@/game/ui/panels/GamePanels";
import {
  AtmPanel,
  ControlsPanel,
  CreditsPanel,
  ElevatorPanel,
  EndingPanel,
  NoticePanel,
  PausePanel,
  SavePanel,
  SettingsPanel,
} from "@/game/ui/panels/SystemPanels";
import { Overlays } from "@/game/ui/panels/Overlays";

// ---------------------------------------------------------------------------
// Simulation loop (throttled to 10 Hz to keep React/Zustand work light)
// ---------------------------------------------------------------------------

function SimulationLoop() {
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const STEP = 0.1;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      acc += dt;
      if (acc < STEP) return;
      const step = Math.min(acc, 0.25);
      acc = 0;
      const g = useGame.getState();
      if (g.started) g.tick(step);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return null;
}

// ---------------------------------------------------------------------------
// Audio director: ambience + generative music follow the world
// ---------------------------------------------------------------------------

function AudioDirector() {
  const screen = useUI((s) => s.screen);
  const scene = useGame((s) => s.scene);
  const chapter = useGame((s) => s.missions.chapter);
  const cinematic = useUI((s) => s.cinematic);
  const isNight = useGame((s) => s.clock.minutes >= 1200 || s.clock.minutes < 330);
  const ending = useUI((s) => s.ending);

  useEffect(() => {
    if (screen !== "game") {
      audio.setAmbience(null);
      audio.setMusic("menu");
      return;
    }
    const def = getScene(scene);
    audio.setAmbience(def.ambience);
    const cineDef = cinematic ? CINEMATICS[cinematic] : null;
    if (cineDef) {
      audio.setMusic(cineDef.music ?? "corporate");
      return;
    }
    if (ending) {
      audio.setMusic("triumph");
      return;
    }
    let mood: MusicMood = "corporate";
    const svc = getScene(scene);
    const outside = svc.kind === "city";
    if (ending) mood = "triumph";
    else if (chapter === 8) mood = "promotion";
    else if (chapter === 7) mood = "politics";
    else if (chapter === 5) mood = "crisis";
    else if (chapter === 4) mood = "politics";
    else if (chapter === 6) mood = "hopeful";
    else if (chapter === 3) mood = "tense";
    else if (isNight) mood = "night";
    else if (outside) mood = "city";
    else mood = "corporate";
    void svc;
    audio.setMusic(mood);
  }, [screen, scene, chapter, cinematic, isNight, ending]);

  return null;
}

function WeatherDirector() {
  const enabled = useGame((s) => s.settings.weatherEnabled);
  const ambient = useGame((s) => s.settings.ambientEffects);
  const started = useGame((s) => s.started);
  const screen = useUI((s) => s.screen);

  useEffect(() => {
    if (screen !== "game" || !started) {
      audio.setRain(0);
      return;
    }
    let lastThunder = performance.now();
    const step = () => {
      const g = useGame.getState();
      const w = useWeather.getState();
      if (!enabled) {
        useWeather.setState({ kind: "clear", intensity: 0, cloud: 0.05, wind: 0.12, wetness: Math.max(0, w.wetness - 0.08) });
        audio.setRain(0);
        return;
      }
      const bucket = `${g.clock.day}:${Math.floor(g.clock.minutes / 180)}`;
      if (w.bucket !== bucket && w.bucket !== "override") {
        const next = deriveWeather(g.clock.day, g.clock.minutes);
        useWeather.setState({ ...next, bucket });
      }
      const cur = useWeather.getState();
      const wetTarget = cur.kind === "rain" ? 1 : cur.kind === "drizzle" ? 0.65 : 0;
      const wetness = cur.wetness + (wetTarget - cur.wetness) * 0.06;
      const cloud = cur.cloud + ((cur.kind === "clear" ? 0.06 : cur.cloud) - cur.cloud) * 0.04;
      useWeather.setState({ wetness });
      void cloud;
      const outside = getScene(g.scene).kind === "city";
      const rainLevel = ambient ? cur.intensity * (outside ? 1 : 0.22) : 0;
      audio.setRain(rainLevel);
      const now = performance.now();
      if (outside && ambient && cur.kind === "rain" && now - lastThunder > 16000 + Math.random() * 14000) {
        lastThunder = now;
        audio.thunder();
      }
    };
    const t = window.setInterval(step, 420);
    step();
    return () => window.clearInterval(t);
  }, [enabled, ambient, started, screen]);

  return null;
}

// ---------------------------------------------------------------------------
// Panel switch
// ---------------------------------------------------------------------------

function ActivePanel() {
  const panel = useUI((s) => s.panel);
  const payload = useUI((s) => s.panelPayload);
  const cinematic = useUI((s) => s.cinematic);
  if (cinematic) return null;
  switch (panel) {
    case "inventory":
      return <InventoryPanel />;
    case "map":
      return <MapPanel />;
    case "journal":
      return <JournalPanel />;
    case "pause":
      return <PausePanel />;
    case "settings":
      return <SettingsPanel />;
    case "controls":
      return <ControlsPanel />;
    case "credits":
      return <CreditsPanel />;
    case "wardrobe":
      return <WardrobePanel />;
    case "housing":
      return <HousingPanel />;
    case "shop":
      return <ShopPanel payload={payload} />;
    case "skills":
    case "character":
      return <SkillsPanel />;
    case "computer":
      return <ComputerPanel />;
    case "elevator":
      return <ElevatorPanel />;
    case "notice":
      return <NoticePanel />;
    case "atm":
      return <AtmPanel />;
    case "save":
      return <SavePanel />;
    case "ending":
      return <EndingPanel />;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Game view
// ---------------------------------------------------------------------------

function GameView() {
  const started = useGame((s) => s.started);
  const cinematic = useUI((s) => s.cinematic);
  const dialogue = useUI((s) => s.dialogue);
  const financeTask = useUI((s) => s.financeTask);
  const fade = useUI((s) => s.fade);

  if (!started) return null;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#05070b]">
      <GameCanvas />
      <HUD />
      {cinematic ? (
        <CinematicUI />
      ) : (
        <>
          {dialogue && <DialogueUI />}
          {!dialogue && financeTask && <FinanceTaskUI />}
          <ActivePanel />
          {!dialogue && !financeTask && <Overlays />}
        </>
      )}
      {/* soft screen fade */}
      <div
        className="pointer-events-none fixed inset-0 z-[60] bg-black transition-opacity duration-300"
        style={{ opacity: Math.max(0, Math.min(1, fade)) }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

export function GameRoot() {
  const screen = useUI((s) => s.screen);
  const [creatorSlot, setCreatorSlot] = useState(1);
  const booted = useRef(false);

  // load persisted settings once
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;
    const saved = loadSettings<Partial<GameSettings>>();
    if (saved) {
      const merged = { ...DEFAULT_SETTINGS, ...saved };
      useGame.setState({ settings: merged });
      audio.applySettings({
        master: merged.masterVolume,
        music: merged.musicVolume,
        sfx: merged.sfxVolume,
        ambience: merged.ambienceVolume,
        voice: merged.voiceVolume,
        muted: merged.muted,
      });
    }
    // Dev-only QA handle: lets automated smoke tests drive the real stores/runtime.
    // Stripped from production builds.
    if (process.env.NODE_ENV !== "production") {
      (window as unknown as Record<string, unknown>).__corp = {
        game: useGame,
        ui: useUI,
        weather: useWeather,
        atmo: useAtmosphere,
        audio,
        setWeatherOverride,
        rt: {
          playerRuntime,
          cameraRuntime,
          interactionRuntime,
          inputRuntime,
          touchRuntime,
          controlRuntime,
          npcPositions,
        },
      };
    }
  }, []);

  // audio needs a user gesture to unlock
  useEffect(() => {
    let done = false;
    const unlock = () => {
      if (done) return;
      done = true;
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
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const ui = useUI.getState();
      const game = useGame.getState();
      if (ui.screen !== "game" || !game.started) return;

      if (e.code === "Escape") {
        if (ui.dialogue) {
          e.preventDefault();
          ui.closeDialogueWithEffect();
          return;
        }
        if (ui.panel !== "none" && !ui.cinematic) {
          e.preventDefault();
          ui.closePanel();
          return;
        }
        const modalOpen =
          !!ui.financeTask ||
          !!ui.cinematic ||
          !!ui.eventId ||
          !!ui.boardResult ||
          ui.missionBriefQueue.length > 0 ||
          ui.completionQueue.length > 0;
        if (modalOpen) return;
        e.preventDefault();
        ui.openPanel("pause");
        return;
      }

      const blocking =
        !!ui.dialogue ||
        !!ui.cinematic ||
        !!ui.financeTask ||
        !!ui.eventId ||
        !!ui.boardResult ||
        ui.missionBriefQueue.length > 0 ||
        ui.completionQueue.length > 0;
      if (blocking) return;

      const toggle = (panel: "map" | "journal" | "inventory", key: string) => {
        if (e.code !== key) return false;
        e.preventDefault();
        if (ui.panel === panel) ui.closePanel();
        else ui.openPanel(panel);
        return true;
      };
      if (toggle("map", "KeyM")) return;
      if (toggle("journal", "KeyJ")) return;
      if (toggle("inventory", "KeyI") || toggle("inventory", "KeyB")) return;
      if (e.code === "KeyP") {
        e.preventDefault();
        if (ui.panel === "pause") ui.closePanel();
        else if (ui.panel === "none") ui.openPanel("pause");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // autosave while playing
  useEffect(() => {
    const interval = window.setInterval(() => {
      const g = useGame.getState();
      if (g.started && useUI.getState().screen === "game") autosave();
    }, 30000);
    const onHide = () => {
      const g = useGame.getState();
      if (g.started && useUI.getState().screen === "game") autosave(true);
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") onHide();
    };
    window.addEventListener("pagehide", onHide);
    window.addEventListener("beforeunload", onHide);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("beforeunload", onHide);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const setScreen = (s: Screen) => useUI.getState().setScreen(s);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#05070b] text-white">
      {screen === "menu" && (
        <MainMenu
          onNewCareer={(slot) => {
            setCreatorSlot(slot);
            setScreen("creator");
          }}
        />
      )}
      {screen === "creator" && <CharacterCreator slot={creatorSlot} onBack={() => setScreen("menu")} />}
      {screen === "game" && (
        <>
          <GameView />
          <SimulationLoop />
        </>
      )}
      <AudioDirector />
      <WeatherDirector />
    </div>
  );
}

export default GameRoot;
