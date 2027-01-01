# AGENTS.md — Engineering & Rendering Rulebook

Strict architectural, engineering, and rendering standards for **Hearth & Roast: Seed-to-Cup**.
Read this file before adding features, refactoring, or modifying engine, state, or UI modules.

## Stack & Exact Versions

- **Rendering:** PixiJS `^8.24.0` (pure 2D WebGL only — never install or use `@pixi/3d`)
- **UI:** React `^19.0.1` + Tailwind CSS `^4.3.3` (`@tailwindcss/vite`)
- **State:** Zustand `^5.1.1`
- **Build & Tooling:** Vite `^8.3.0`, TypeScript `^7.0.2`, `tsx` (`^4.21.0`)
- **Scripts:** `npm run dev` (port 3000), `npm run build` (`vite build`), `npm run lint` (`tsc --noEmit`)

## Repository Boundaries

```
src/
  data/
    items.ts              # Declarative item, seed, placeable, and recipe catalogs (pure TS)
    maps/hillsideFarm.ts  # Static map blueprints + invisible PathsMask flags (pure TS)
  engine/
    coords.ts             # Single source of truth for Tile / World / Screen conversions & tile hashes
    prng.ts               # Shared deterministic seeded PRNG (mulberry32 / hashSeed)
    input.ts              # Semantic InputAction mapping (raw key codes -> gameplay intents)
    worldConfig.ts        # Tuning constants, palette, types, weather weights, pure helpers
    roastLogic.ts         # Pure roasting zone & sweet-spot math
    simulation.ts         # Headless simulation (collision, pathfinding, economy, day/season cycle)
    simulation.test.ts    # Pure Node/tsx unit tests for simulation, saves, PRNG, and input
    spriteRegistry.ts     # Boot-time 2x HiDPI vector-to-texture compiler & cleanup helper
    terrainRenderer.ts    # Static terrain/path/river baking (cacheAsTexture)
    atmospherePass.ts     # Dusk, seasonal wash/leaves, weather FX, hearth glows, global grain pass
    audioSynth.ts         # Audio tone/filter helpers
    audioEngine.ts        # Procedural Web Audio API SFX & rain ambience
    FarmStage.ts          # PixiJS v8 stage owner, app.ticker loop, pointer/input wiring
  state/
    gameStore.ts          # Zustand store adapter bridging simulation actions to HUD & FarmStage
    saveManager.ts        # Versioned plain-JSON save serialization, validation & localStorage I/O
  components/             # Thin presentation-only React + Tailwind HUD, icons, and modals
  App.tsx                 # Mounts FarmStage into a ref with strict unmount cleanup + renders FarmHUD
```

---

## Non-Negotiable Safeguards

### 1. Headless Simulation & Decoupling
- Keep core game logic (collision, pathfinding, economy, time progression, crafting, roasting math, state transitions) in pure TypeScript modules under `src/engine/` (`simulation.ts`, `roastLogic.ts`, `worldConfig.ts`, `coords.ts`, `prng.ts`, `input.ts`) and `src/data/`.
- **Zero** imports of `pixi.js`, `react`, or DOM globals (`window`, `document`, `localStorage`) inside simulation or data modules.
- Rendering (`FarmStage.ts`) and UI (`src/components/`) only observe or project simulation state and dispatch actions; they never own simulation truth.

### 2. React & Game Loop Separation
- PixiJS owns the `<canvas>` and `app.ticker`.
- React and Tailwind are strictly for HUD, overlays, icons, and menus.
- Never bind high-frequency loop state (movement, walk cycles, particles, weather, Y-sorting, camera lerp) to React `useState` or re-renders.
- Inside `FarmStage.ts` and `app.ticker`, read and mutate Zustand state exclusively via `useGameStore.getState()`.

### 3. Clamped Delta-Time & Frame-Rate Independence
- Never drive movement, timers, cooldowns, or animations by frame counts.
- Multiply every time-dependent update by elapsed delta-time in seconds (`dt`).
- Clamp `dt` to a hard ceiling of `0.05` (50 ms) inside `tick` (`const dt = Math.min(this.app.ticker.deltaMS / 1000, 0.05);`) so tab-switching spikes never break collision, pathing, or timers.
- For UI animations outside PixiJS (e.g., `RoasterModal.tsx`), compute progress from elapsed `performance.now()` timestamps, never frame counters.

### 4. PixiJS v8 Lifecycle & HMR Safety
- Every canvas mount `useEffect` (`src/App.tsx`) must handle Pixi v8's async `app.init()` with a cancellation/destroyed guard: check `if (this.destroyed) { this.app.destroy(true); return; }` immediately after `await this.app.init(...)`.
- Always call `stage.destroy()` on unmount, removing all DOM/window/canvas listeners, disconnecting observers, unsubscribing from Zustand, removing ticker callbacks, and calling `this.app.destroy(true, { children: true, texture: true })` to prevent WebGL context exhaustion during Vite HMR.
- Never use deprecated Pixi v7 APIs (e.g., `cacheAsBitmap`, legacy `Graphics` v7 draw calls). Use Pixi v8 APIs (`cacheAsTexture`, `generateTexture`, `.fill()` / `.stroke()`).

### 5. Rendering Performance & Memory
- Treat procedural vector code as a boot-time asset compiler, never a live per-frame renderer.
- Compile procedural props, characters, crops, and FX into cached 2× HiDPI textures in `src/engine/spriteRegistry.ts` (`renderer.generateTexture(...)`, displayed at `WORLD_SPRITE_SCALE = 0.5`), and destroy temporary `Graphics` wrappers immediately after baking.
- Bake static ground geometry inside `backLayer` (`src/engine/terrainRenderer.ts`) with `cacheAsTexture(true)` and reuse pooled `Sprite` instances for particles, autumn leaves, and floating labels.
- Whenever a dynamic ground layer (such as `terrainLayer`, `soilContainer`, or `placedPathContainer`) is cached with `cacheAsTexture(true)`, call `updateCacheTexture()` after hoeing soil, watering a tile, or placing/removing a stone path so cached ground art never freezes stale.
- `renderer.generateTexture(...)` produces standalone textures; Pixi v8 batches up to 16 textures per draw call—keep assets packable into shared texture atlases and monitor draw calls once distinct baked sprites grow past a few dozen.
- Explicitly destroy discarded textures and render targets (including calling `destroySpriteRegistry(this.registry)` on teardown) to prevent VRAM leaks.
- Avoid allocating new objects, arrays, or closures inside `app.ticker` hot paths; reuse pre-allocated pools and buffers.

### 6. World Layer Architecture
- Keep static map blueprints (`src/data/maps/hillsideFarm.ts`, including invisible `PathsMask` rules and `sortTileOffset` metadata) strictly decoupled from dynamic runtime state (`tiles`, `placedObjects`, `dryingRack`).
- Preserve the strict back-to-front layer stack in `FarmStage.ts`:
  1. `backLayer` — continuous static meadow, jittered paths, animated water, stone wall, footbridge.
  2. `terrainLayer` — flat tilled soil (dry/wet), placed stone paths, contact shadows, rain ripples, target cursor.
  3. `entityLayer` (`sortableChildren = true`) — static obstacles (`Buildings`) interwoven with dynamic entities, sorted in World Space by bottom/feet Y plus `sortTileOffset * TILE_SIZE`.
  4. `frontLayer` (`sortableChildren = true`) — non-colliding overhead art (cabin roof eaves, tree canopies, Covered Drying Shed roof).
  5. `fxLayer` & `atmosphere.screenLayer` — additive hearth glows, placement ghost, dusk tint, seasonal wash/leaves, weather overlay, global paper-grain pass (`eventMode = 'none'`).

### 7. Procedural Art Standards
- Avoid sterile checkerboard ground tiles: break up base fills with organic low-contrast color patches and deterministic quadratic/bezier edge jitter on paths and riverbanks.
- Enforce a **two-tier stroke hierarchy**: dark outer ink strokes strictly on silhouettes; interior detail lines at half width tinted as a darker shade of their own fill.
- Use deterministic `(tx, ty)` hashing (`tileHash`, `getTileVariation` in `coords.ts`) for subtle per-tile flips and minor scale/value shifts.
- Anchor entities and props with tight elliptical contact shadows beneath their feet/base.
- Apply a subtle low-opacity global paper-grain pass (`paper_grain` `TilingSprite`, `alpha = 0.055`, `eventMode = 'none'`).

### 8. Deterministic Seeded Randomness
- **`Math.random()` is banned across `src/`.**
- Route all procedural art variation, terrain jitter, weather rolls, particle bursts, weather droplets, and audio noise/jitter through `src/engine/prng.ts` (`createSeededRng`, `mulberry32`, `hashSeed`).
- Gameplay RNG (e.g., `advanceDayState`, `rollWeatherForSeason`) must accept an explicit `rng: () => number` parameter defaulting to a deterministic seed derived from game state (never wall-clock or `Math.random()`).

### 9. Centralized Coordinates & Input Abstraction
- All conversions between Tile Space, World Space (`TILE_SIZE = 64`), and Screen Space live exclusively in `src/engine/coords.ts` (`tileToWorld`, `tileCenterToWorld`, `worldToTile`, `worldToScreen`, `screenToWorld`, `computeSortZIndex`). Never duplicate rounding or zoom math elsewhere.
- Map raw keyboard codes (`KeyboardEvent.code`) to semantic `InputAction` values (`MOVE_UP`, `MOVE_DOWN`, `MOVE_LEFT`, `MOVE_RIGHT`, `INTERACT`, `CONFIRM`, `CANCEL`, `TOGGLE_PAUSE`, `TOGGLE_BACKPACK`, `CYCLE_SEED`, `TOGGLE_MUTE`, `SELECT_TOOL_1..6`, `ZOOM_IN`, `ZOOM_OUT`) exclusively in `src/engine/input.ts`. Do not scatter raw key-code string checks inside gameplay modules or components.

### 10. Versioned Plain-JSON Saves
- All persistent state in `src/state/saveManager.ts` must be flat, plain, JSON-serializable data with a top-level `schemaVersion: number` field (`SAVE_SCHEMA_VERSION`).
- Never store PixiJS objects, class instances, functions, DOM nodes, or circular references in Zustand simulation slices or save payloads.
- Validate and sanitize every field in `parseFarmSave` on load; reject corrupt or incompatible schemas cleanly instead of crashing.
- When incrementing `SAVE_SCHEMA_VERSION` or migrating legacy fields (e.g., pre-`schemaVersion` saves using `version`), handle the migration explicitly inside `parseFarmSave`.
