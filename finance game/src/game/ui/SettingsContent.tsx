"use client";

import { useGame } from "@/game/state/gameStore";
import { saveSettings } from "@/game/systems/save";
import { audio } from "@/game/systems/audio";
import type { GameSettings, QualityLevel, ShadowQuality, TextureQuality } from "@/game/types";
import { Kicker } from "./kit";

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/[0.05] py-3 last:border-0">
      <div className="min-w-0">
        <div className="text-sm font-medium text-white/85">{label}</div>
        {hint && <div className="mt-0.5 text-xs text-white/40">{hint}</div>}
      </div>
      <div className="flex-none">{children}</div>
    </div>
  );
}

function Slider({
  value,
  onChange,
  min = 0,
  max = 1,
  step = 0.05,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-36 sm:w-48"
      />
      <span className="w-10 text-right font-mono text-xs text-white/55">
        {max > 1 ? `${value.toFixed(1)}` : `${Math.round(value * 100)}%`}
      </span>
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!on)}
      className={`relative h-6 w-11 rounded-full border transition ${on ? "border-gold-500/50 bg-gold-500/80" : "border-white/15 bg-white/[0.06]"}`}
      aria-pressed={on}
    >
      <span
        className={`absolute top-0.5 h-4.5 w-4.5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`}
        style={{ width: 18, height: 18 }}
      />
    </button>
  );
}

function Segment<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: T[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex gap-1 rounded-lg border border-white/10 bg-black/40 p-1">
      {options.map((o) => (
        <button
          key={o}
          onClick={() => onChange(o)}
          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
            value === o ? "bg-gold-500 text-[#1b1405]" : "text-white/55 hover:text-white"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function SettingsContent() {
  const settings = useGame((s) => s.settings);
  const setSettings = useGame((s) => s.setSettings);
  const update = (patch: Partial<GameSettings>) => {
    setSettings(patch);
    saveSettings();
  };
  return (
      <div className="space-y-6">
        <div>
          <Kicker className="mb-2">Audio</Kicker>
          <div className="rounded-xl border border-white/[0.06] bg-black/25 px-4">
            <Row label="Mute all audio" hint="Silences music, effects, ambience and voice">
              <Toggle
                on={settings.muted}
                onChange={(v) => {
                  update({ muted: v });
                  audio.setMuted(v);
                }}
              />
            </Row>
            <Row label="Master volume">
              <Slider value={settings.masterVolume} onChange={(v) => update({ masterVolume: v })} />
            </Row>
            <Row label="Music" hint="Adaptive score that shifts with chapter, scene and time of day">
              <Slider value={settings.musicVolume} onChange={(v) => update({ musicVolume: v })} />
            </Row>
            <Row label="Sound effects" hint="Footsteps, doors, elevators, keyboards, UI and rewards">
              <Slider value={settings.sfxVolume} onChange={(v) => update({ sfxVolume: v })} />
            </Row>
            <Row label="Ambience" hint="Location beds, weather and the living world around you">
              <Slider value={settings.ambienceVolume} onChange={(v) => update({ ambienceVolume: v })} />
            </Row>
            <Row label="Character voices" hint="Procedural voice blips during dialogue (subtitled)">
              <Slider value={settings.voiceVolume} onChange={(v) => update({ voiceVolume: v })} />
            </Row>
          </div>
        </div>

        <div>
          <Kicker className="mb-2">Gameplay &amp; Camera</Kicker>
          <div className="rounded-xl border border-white/[0.06] bg-black/25 px-4">
            <Row label="Subtitles" hint="Show dialogue subtitles during conversations and cinematics">
              <Toggle on={settings.subtitles} onChange={(v) => update({ subtitles: v })} />
            </Row>
            <Row label="Mouse sensitivity">
              <Slider value={settings.sensitivity} min={0.4} max={2} step={0.05} onChange={(v) => update({ sensitivity: v })} />
            </Row>
            <Row label="Invert camera Y">
              <Toggle on={settings.invertY} onChange={(v) => update({ invertY: v })} />
            </Row>
            <Row label="Camera shake">
              <Toggle on={settings.cameraShake} onChange={(v) => update({ cameraShake: v })} />
            </Row>
            <Row label="Show FPS counter" hint="Displays live frame rate in the top corner of the HUD">
              <Toggle on={settings.showFps} onChange={(v) => update({ showFps: v })} />
            </Row>
          </div>
        </div>

        <div>
          <Kicker className="mb-2">Graphics &amp; World</Kicker>
          <div className="rounded-xl border border-white/[0.06] bg-black/25 px-4">
            <Row label="Quality preset" hint="Sets shadows, textures, anti-aliasing, view distance and ambient effects">
              <div className="flex gap-1 rounded-lg border border-white/10 bg-black/40 p-1">
                {(["low", "medium", "high", "ultra"] as QualityLevel[]).map((q) => (
                  <button
                    key={q}
                    onClick={() => update({ quality: q })}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize transition sm:px-3 ${
                      settings.quality === q ? "bg-gold-500 text-[#1b1405]" : "text-white/55 hover:text-white"
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </Row>
            <Row label="Shadow quality" hint="Off · Low · Medium · High (soft shadows)">
              <Segment
                value={settings.shadowQuality}
                options={["off", "low", "medium", "high"] as ShadowQuality[]}
                onChange={(v) => update({ shadowQuality: v })}
              />
            </Row>
            <Row label="Texture quality" hint="Resolution of procedural surfaces, facades and signage">
              <Segment
                value={settings.textureQuality}
                options={["low", "medium", "high"] as TextureQuality[]}
                onChange={(v) => update({ textureQuality: v })}
              />
            </Row>
            <Row label="Anti-aliasing" hint="Smooths geometric edges (MSAA)">
              <Toggle on={settings.antiAliasing} onChange={(v) => update({ antiAliasing: v })} />
            </Row>
            <Row label="View distance" hint="How far the skyline, crowds and city detail stay visible">
              <Slider value={settings.viewDistance} min={0.7} max={1.3} step={0.05} onChange={(v) => update({ viewDistance: v })} />
            </Row>
            <Row label="Ambient effects" hint="Rain, wet reflections, particles, traffic and living crowd animation">
              <Toggle on={settings.ambientEffects} onChange={(v) => update({ ambientEffects: v })} />
            </Row>
            <Row label="Dynamic weather" hint="Clouds, rain, wet streets and thunder follow the day">
              <Toggle on={settings.weatherEnabled} onChange={(v) => update({ weatherEnabled: v })} />
            </Row>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-white/35">
            Settings apply immediately and are saved to this browser. If the 3D view struggles on integrated graphics,
            choose Medium or Low, or reduce view distance and disable ambient effects.
          </p>
        </div>
      </div>
  );
}
