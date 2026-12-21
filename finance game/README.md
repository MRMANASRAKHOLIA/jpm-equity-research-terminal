# CORPORATE LIFE

An open-world corporate RPG that teaches finance inside a living city. You join
Meridian Capital as a new analyst, work through eight chapters of office
politics and real financial analysis, and walk (or sprint) through a city that
keeps running while you do it — weather, traffic, coworkers, markets and your
own career moving at the same time.

Everything in the world is generated in code: geometry, textures, characters,
weather and audio are all procedural, so the build ships with **no external art,
model or sound assets**.

---

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run typecheck  # tsc --noEmit
npm run build      # production build (next build)
```

Node 18+ is required. The game runs entirely in the browser — no backend is
needed to play.

---

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| Mouse | Camera |
| `Shift` | Sprint (costs energy) |
| `Space` | Jump |
| `E` | Interact / talk / pick up |
| `M` | Map |
| `I` | Inventory |
| `J` | Journal (missions) |
| `Esc` | Pause / close panel |
| Touch | On-screen stick + action buttons on phones and tablets |

Dialogue, finance tasks, shops, settings and the mission log are all driven from
in-world interactions — there is no separate menu-only mode.

---

## What is in the build

- **Open world** — a city district plus the Meridian Capital HQ (lobby, Floor
  14, meeting rooms) with collision, navigation and a third-person camera rig.
- **15 named NPCs** with schedules, activities, relationships and full dialogue
  trees — they move through the world rather than standing as static portraits.
- **8 chapters** of main story with opening cinematics, main missions and side
  missions; progress, money, XP, reputation and skill points persist.
- **Finance gameplay** — valuation and analysis tasks, market events, budget
  decisions and a paper-money system tied to mission outcomes. Learning content
  is driven by real financial concepts, not quizzes bolted on the side.
- **Living world systems** — day/night clock, dynamic weather (rain, fog,
  clouds), ambient city life, and a WebAudio engine for music and effects.
- **Character creator** with saved customization, plus cosmetics that are
  purely non-competitive.
- **Quality presets** — Low / Medium / High / Ultra, each applying a coherent
  set of shadow, texture, anti-aliasing, view-distance and ambient-effect
  settings. Sub-settings can still be tuned individually.
- **Audio engine** — procedural WebAudio music and ambience with independent
  volume controls.

## Saves

- **3 local save slots** stored in `localStorage`, with slot metadata shown in
  the load menu. Progress and customization survive reloads and work offline.
- **Optional cloud saves** via Supabase. Copy `.env.example` to `.env.local`
  and fill in:

  ```
  NEXT_PUBLIC_SUPABASE_URL=
  NEXT_PUBLIC_SUPABASE_ANON_KEY=
  ```

  Apply `supabase/schema.sql` to your project. With no keys present, the game
  still runs fully offline — cloud saves are additive, never required.

---

## Project layout

```
src/app/         Next.js app router shell (layout, page, global styles)
src/game/
  GameRoot.tsx   Mount point: menu → creator → world
  data/          Chapters, characters, missions, dialogue, items, events, scenes
  state/         Zustand stores — game state and UI state
  systems/       Clock, weather, audio, collision, navigation, interactions, save
  world/         R3F scene: world, props, player, camera, NPCs, weather FX, textures
  ui/            HUD, dialogue, panels, cinematics, settings, controls reference
```

Business logic lives in `systems/` and `state/`; the `world/` and `ui/`
directories are presentation only.

## Tech stack

Next.js 14 · React 18 · Three.js + React Three Fiber (+ drei) · Zustand ·
Tailwind CSS · Framer Motion · Lucide icons · Supabase (optional)

## Status and disclaimer

All gameplay systems listed above are implemented and playable in this build.
`corporate-life-open-world-rpg.json` is a bundled data snapshot used by the
content pipeline.

This is an independent educational project. Company names, people and events
are fictional. It is not affiliated with, endorsed by, or connected to any real
financial institution.
