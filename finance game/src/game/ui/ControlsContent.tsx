"use client";

import { KeyCap, Kicker } from "./kit";

const ROWS: { keys: string[]; label: string; desc: string }[] = [
  { keys: ["W", "A", "S", "D"], label: "Move", desc: "Walk around the district and interiors" },
  { keys: ["Shift"], label: "Sprint", desc: "Move faster at the cost of energy" },
  { keys: ["Mouse"], label: "Camera", desc: "Click the world to capture the cursor; move to look, scroll to zoom" },
  { keys: ["←", "→", "↑", "↓"], label: "Camera (keyboard)", desc: "Rotate and tilt the camera without a mouse" },
  { keys: ["E"], label: "Interact", desc: "Talk to people, enter buildings, use desks and elevators" },
  { keys: ["Space"], label: "Jump", desc: "Hop over curbs and celebrate promotions" },
  { keys: ["M"], label: "District Map", desc: "See discovered places and fast-travel for ₹40" },
  { keys: ["J"], label: "Journal", desc: "Missions, chapter progress, decisions and relationships" },
  { keys: ["I"], label: "Briefcase", desc: "Inventory, outfit and cosmetics" },
  { keys: ["Esc"], label: "Pause", desc: "Close any open screen or pause the game" },
];

export function ControlsContent() {
  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-gold-500/20 bg-gold-500/[0.06] p-4 text-sm leading-relaxed text-gold-300/90">
        CORPORATE LIFE is played from a third-person camera. Walk up to anyone or anything glowing with a gold ring — a
        prompt appears at the bottom of the screen. Press <KeyCap>E</KeyCap> (or the Interact button on touch screens)
        to start the interaction.
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {ROWS.map((r) => (
          <div key={r.label} className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-black/25 p-3.5">
            <div className="flex flex-none flex-wrap gap-1 pt-0.5">
              {r.keys.map((k) => (
                <KeyCap key={k}>{k}</KeyCap>
              ))}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-white/85">{r.label}</div>
              <div className="mt-0.5 text-xs leading-relaxed text-white/45">{r.desc}</div>
            </div>
          </div>
        ))}
      </div>
      <div>
        <Kicker className="mb-2">Touch screens</Kicker>
        <div className="grid gap-2 sm:grid-cols-3">
          {[
            ["Left pad", "Drag to move — push the stick all the way to sprint"],
            ["Right side", "Swipe to look around the world"],
            ["Action buttons", "Interact, jump, sprint lock and quick menus"],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl border border-white/[0.06] bg-black/25 p-3.5">
              <div className="text-sm font-semibold text-white/85">{t}</div>
              <div className="mt-1 text-xs leading-relaxed text-white/45">{d}</div>
            </div>
          ))}
        </div>
      </div>
      <div>
        <Kicker className="mb-2">Tips for your first day</Kicker>
        <ul className="space-y-1.5 text-sm leading-relaxed text-white/60">
          <li>• Your apartment is in Riverside Residences, south-west of the plaza. Use the wardrobe before work.</li>
          <li>• Meridian Capital is the tallest tower on the northern edge of the district — the gold sign is hard to miss.</li>
          <li>• The elevator in the lobby reaches Floor 14 (your office) and Floor 32 (the executive suite).</li>
          <li>• Side quests appear from people around the district; check the notice board in the plaza.</li>
          <li>• Finance tasks at computers and whiteboards teach the actual formulas — hints are always free.</li>
          <li>• The game saves automatically every few seconds. You can also save manually from the pause menu.</li>
        </ul>
      </div>
    </div>
  );
}
