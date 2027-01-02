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
    items.ts              # Declarative item, seed, placeable, house_blend, and recipe catalogs (pure TS)
    characterAppearance.ts # Plain-JSON CharacterAppearance schema, presets & pure derivePartPalette math
    assetCatalog.ts       # Studio-ready headless manifest mapping all world, village & character assets to 5 domains
    regulars.ts           # 5 Highland Village regulars cast, coffee preference matcher & 3-stop schedules (pure TS)
    maps/
      worldMapTypes.ts    # Generalized WorldMapConfig, MapWarp & PathsMask contracts (pure TS)
      hillsideFarm.ts     # 24×16 Hillside Farm blueprint + east trailhead warp (pure TS)
      highlandTown.ts     # 48×36 Highland Village exterior blueprint, Market Square, cottages & overlook (pure TS)
      mapRegistry.ts      # Multi-location map lookup, warp, building & mailbox queries (pure TS)
  engine/
    coords.ts             # Single source of truth for Tile / World / Screen conversions & tile hashes
    prng.ts               # Shared deterministic seeded PRNG (mulberry32, hashSeed, valueNoise2D, fbm2D)
    input.ts              # Semantic InputAction mapping (raw key codes -> gameplay intents)
    worldConfig.ts        # Tuning constants, palette, types, ProcessingMethod, weather weights, pure helpers
    roastLogic.ts         # Pure roasting zone & sweet-spot math
    regularSchedules.ts   # Deterministic 3-stop polyline waypoint interpolator (zero A*, zero per-frame allocs)
    simulation.ts         # Headless simulation (multi-location state, regulars, 5 domain slices, day processors, economy)
    simulation.test.ts    # Pure Node/tsx unit tests for simulation, maps, regulars, domains, catalog, saves & scale
    art/
      scaleBudget.ts      # Pure headless character-anchored scale baseline, asset specs & 4-bit CTM math
      primitives.ts       # Boot-time washes, top-left lighting, hatching, connected-tile & variable ink helpers
      categories/
        terrain.ts        # Seam-free 16-state CTM soil, world-space loam wash, 4-bit organic wet overlays, paths & bridge
        foliage.ts        # Waist-high crops (4-12 du), borderless clutter, bushes & split towering trees
        props.ts          # Farm workstations, chests, drying racks, signposts & diegetic markers
        villageProps.ts   # Highland Village streetlamps, fountain, benches, planters, mailboxes & spyglass
        structures.ts     # Cabin & Covered Drying Shed (split base/frontLayer eaves) & 16-state CTM fences
        villageStructures.ts # Split base/frontLayer Market Square stalls, Bakery, Supply Shop & Cottages
        characters.ts     # Modular socket-based 25x13 du Farmer & 5 Regular NPC part compilers
        fx.ts             # Contact shadows, additive glows, repeat paper grain & pooled particle sprites
    spriteRegistry.ts     # Thin orchestrator invoking category compilers, domain queries & VRAM-safe appearance re-bake
    farmerRig.ts          # Modular socket-based directional character rig, 12 FPS stride & micro-blinks
    terrainRenderer.ts    # `resolution: 1` static backLayer RenderTexture baker (mobile GPU safe) & dynamic ground sync
    steppedClock.ts       # Dual-rate Stepped-FPS clock (15/12/8/6 FPS) & pure sun/audio/surface math
    AtmosphereLayer.ts    # Cloud shadows, 4-phase sun tint, above-twilight glows, motes & 6 FPS rain rings
    atmospherePass.ts     # Thin compatibility facade re-exporting AtmosphereLayer & computeDuskFactor
    CritterSystem.ts      # Zero-collision pooled wildlife (scatter birds, pollinators, trout, bakery cat)
    worldPropBuilder.ts   # Static building/prop/canopy/shadow sprite builder for any WorldMapConfig
    regularNpcManager.ts  # Pass-through scheduled Village Regulars runtime with frustum culling (zero AABB blocking)
    audioSynth.ts         # Audio tone/filter helpers
    audioEngine.ts        # Procedural Web Audio API SFX, rain ambience & visibilitychange suspend hygiene
    WorldStage.ts         # Generic multi-location PixiJS v8 stage, 250ms fade warps, frustum culling & input wiring
    FarmStage.ts          # Thin compatibility re-export of WorldStage
  audio/
    ambientAudio.ts       # Spatial stream hum, highland breeze/chirps & surface-aware footsteps
  state/
    gameStore.ts          # Zustand store adapter bridging multi-location simulation actions to HUD & WorldStage
    saveManager.ts        # Versioned plain-JSON v4 save serialization, v1/v2/v3->v4 migration & localStorage I/O
  components/             # Thin presentation-only React + Tailwind HUD, Market/Supply/Dialogue modals & SVG icons
  App.tsx                 # Mounts WorldStage into a ref with strict unmount cleanup + renders FarmHUD
```

---

## Non-Negotiable Safeguards

### 1. Headless Simulation, Domain Boundaries & Asset Catalog
- Keep core game logic (collision, pathfinding, economy, time progression, crafting, roasting math, character appearance schema, scale/CTM contracts, state transitions) in pure TypeScript modules under `src/engine/` (`simulation.ts`, `roastLogic.ts`, `worldConfig.ts`, `coords.ts`, `prng.ts`, `input.ts`, `art/scaleBudget.ts`) and `src/data/` (`items.ts`, `characterAppearance.ts`, `assetCatalog.ts`, `maps/hillsideFarm.ts`).
- Segregate runtime simulation state and studio asset metadata into **5 canonical gameplay domains** (`machines`, `crops`, `environment`, `structures`, `characters`) via `SimulationDomains` (`src/engine/simulation.ts`) and `ASSET_CATALOG` (`src/data/assetCatalog.ts`), with dedicated pure day-cycle processors (`advanceEnvironmentDay`, `advanceCropsDay`, `advanceMachinesDay`, `recoverCharacterDay`). Keep `scaleBudget.ts` visual sizing categories strictly separate from gameplay domains.
- **Zero** imports of `pixi.js`, `react`, or DOM globals (`window`, `document`, `localStorage`) inside simulation, scale-budget, or data modules.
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
- Compile procedural assets through category compilers under `src/engine/art/categories/` orchestrated by `src/engine/spriteRegistry.ts` into cached 2× HiDPI textures (`renderer.generateTexture(...)`, displayed at `WORLD_SPRITE_SCALE = 0.5`), and destroy temporary `Graphics` and mask wrappers immediately after baking.
- Bake static ground geometry inside `backLayer` (`src/engine/terrainRenderer.ts`) with `cacheAsTexture(true)` and reuse pooled `Sprite` instances for particles, autumn leaves, and floating labels.
- Cache connected dynamic ground surfaces (seam-free dry tilled soil with world-space continuous loam wash, 4-bit connected organic watered moisture overlays with `2–4 du` damp bleed halos, stone paths, and exposed edge-transition skirts) inside a dedicated `groundSurfaceLayer` (`cacheAsTexture(true)`) inside `terrainLayer` beneath dynamic shadows, rain ripples, and hover cursor, and call `updateCacheTexture()` after hoeing soil, watering a tile, or placing/removing a stone path so cached ground art never freezes stale.
- `renderer.generateTexture(...)` produces standalone textures; Pixi v8 batches up to 16 textures per draw call—keep assets packable into shared texture atlases and monitor draw calls once distinct baked sprites grow past a few dozen.
- Explicitly destroy discarded textures and render targets—both on teardown (`destroySpriteRegistry(this.registry)`) and on live appearance customization (`rebakeCharacterAppearance(...)`, which destroys every replaced modular socket texture AND full-body `farmer_water` / `farmer_hoe` tool-pose texture via `.destroy(true)`)—to prevent VRAM leaks.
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
- **Category-Driven Compiler Architecture (`src/engine/art/`)**:
  - Segregate boot-time procedural art compilers by asset domain under `src/engine/art/categories/` (`terrain.ts`, `foliage.ts`, `props.ts`, `structures.ts`, `characters.ts`, `fx.ts`), sharing craft helpers in `src/engine/art/primitives.ts` and headless scale/CTM contracts in `src/engine/art/scaleBudget.ts`.
  - Keep `src/engine/spriteRegistry.ts` as a thin orchestrator that provisions shared washes, invokes category compilers, logs non-fatal dev warnings on scale-budget drift, and recursively disposes every baked texture on teardown.
- **Character-Anchored World Scale Baseline (`src/engine/art/scaleBudget.ts`)**:
  - Anchor every asset's visual height and width to the player character (`25 du` tall × `13 du` wide; within the `24–28 du` × `12–14 du` character baseline) on our `16×16` sub-tile design grid (`1` tile = `16 du` = `64` world units; `1 du` = `4` world units):
    - **Characters (Baseline):** `24–28 du` H × `12–14 du` W (Farmer: `25×13 du`).
    - **Terrain & Ground:** `0 du` visual elevation (`16×16 du` per tile), strictly flat beneath feet.
    - **Ground Clutter & Crops:** `4–12 du` H × `6–14 du` W — capped below waist height (`<= 12 du`) so coffee rows and debris never obscure character silhouettes.
    - **Shrubs & Bushes:** `14–18 du` H × `14–18 du` W — shoulder-height landscaping accents.
    - **Props & Workstations:** `14–24 du` H × `14–32 du` W — waist-to-head-height interactive fixtures.
    - **Trees & Tall Foliage:** `44–64 du` H (`>= 2×` character height), `16 du` base trunk footprint in `entityLayer`, and `36–48 du` overhead canopy split into `frontLayer`.
    - **Structures & Buildings:** `56–96 du` H with `>= 30 du` doorway/eave clearance (`> 25 du` Farmer) and overhead roofs/eaves split into `frontLayer`.
  - Register every new asset in `ASSET_SCALE_SPECS` (`src/engine/art/scaleBudget.ts`). Scale violations **fail headless unit tests** (`assertScaleBudgetValid()` in `simulation.test.ts`) and emit a non-fatal dev warning at boot.
- **16×16 Sub-Tile Logical Design Grid (`src/engine/worldConfig.ts`)**:
  - Standardize procedural vector proportions on a `16×16` sub-tile design grid mapped onto `TILE_SIZE = 64`: `DESIGN_GRID_SUBDIVISIONS = 16`, `DESIGN_UNIT = TILE_SIZE / 16` (`4` world units per cell), and `du(cells)` returning `cells * DESIGN_UNIT`.
  - Keep baking resolution and curve smoothness strictly decoupled from the design grid: bake into **2× HiDPI** textures (`128×128` actual pixels per `64×64` tile, displayed at `WORLD_SPRITE_SCALE = 0.5`), keeping curves, rounded corners, and seeded quadratic/bezier jitter smooth between grid points rather than pixel-snapped or stair-stepped.
  - Anchor key prop, furniture, crop, wall, and character edges, joints, rims, and foot offsets on `du(...)` design units, and merge or drop standalone details smaller than `MIN_FEATURE_SIZE = du(1)` (`4` world units).
- **Connected Textures (4-Bit Cardinal & 8-Bit Inner-Corner CTM), Continuous Soil & Organic Moisture**:
  - Pre-bake all 16 cardinal neighbor bitmask states (`0..15`, where `N=1, E=2, S=4, W=8` via `computeCardinalMask` in `src/engine/art/scaleBudget.ts`) at boot time for contiguous tiled surfaces: **Tilled Soil**, **Organic Wet Moisture Overlays**, **Stone Paths**, and **Fences** (plus 4×4 E/W-connected **Retaining Terrace Walls**). Draw outer perimeter ink strokes, rounded outer corners, and top-left rim highlights / bottom-right shadow bands strictly on exposed edges (`isEdgeExposed(mask, bit)`).
  - Lock all connected dry tilled soil tiles to a uniform base tone with zero per-tile brightness jitter, projecting the mottled loam wash (`soil_surface_wash` + multi-tile `fbm2D`) continuously in world-space coordinates `(wx, wy)` inside one clipped plot silhouette so tile grid seams vanish completely.
  - Render watered soil via 4-bit cardinal connected `soil_wet_overlay_masks[wetMask]` (`24×24 du` padded overlays) so adjacent watered cells merge seamlessly while borders against dry tilled dirt show seeded irregular organic contours plus a soft `2–4 du` damp darkening halo.
  - Extend **Cobblestone Paths** with 8-bit diagonal inner-corner joins (`computeInnerCornerMask` / `CORNER_NE`, `CORNER_SE`, `CORNER_SW`, `CORNER_NW`): whenever both adjacent cardinal neighbors are paths and their diagonal is open, composite seeded curved inner-corner stone clusters & mortar bridges (`stone_path_inner_corner`) so 90° L-turns and T-junctions lose sharp square notches.
  - Perturb exposed cobblestone & static dirt footpath borders and dead-end caps by `±du(1.5..2.5)` via deterministic seeds, and layer 4-variant grass-overlap fringes (`edge_skirt_path_variants` / `edge_skirt_grass_variants`: curved blades, specks, and `1.5–3 du` sage wash tendrils) over exposed boundaries.
  - Drive large meadow and dirt-path tonal/moisture shifts in `src/engine/terrainRenderer.ts` from deterministic continuous world-space 2D smooth value noise (`valueNoise2D` / `fbm2D` in `src/engine/prng.ts`) and build asymmetric staggered granite boulders along the waterfall banks anchored to `sampleRiverSpan`.
- **Modular Socket-Based Character Rig & Mathematical Shading (`src/data/characterAppearance.ts`, `characters.ts`, `farmerRig.ts`)**:
  - Separate the `25×13 du` Farmer into independent modular sockets (`backHair`, `frontHair`, `farBoot`, `nearBoot`, `farArm`, `nearArm`, `torso/outfit`, `head`, `hat`, `pack`) driven by a plain-JSON `CharacterAppearance` descriptor (`skinTone`, `hairStyle`, `hairColor`, `hatStyle`, `hatColor`, `outfitStyle`, `outfitColor`, `packStyle`, `packColor`).
  - Derive every highlight, cool shadow, and darker inner ink stroke mathematically from each part's base hex via `derivePartPalette(baseHex)` rather than hardcoding palette blocks.
  - Enforce direction-aware Z-ordering inside `FarmerRig`: `down` (`backHair -> pack -> arms -> torso -> head -> frontHair -> hat`), `side` (`pack -> backHair -> farArm -> torso -> head -> frontHair -> hat -> nearArm`, with staggered far/near boots and clean rimless profile silhouette), and `up` (`arms -> torso -> head -> backHair -> pack -> frontHair -> hat`).
- **Two-Tier Stroke Hierarchy, Variable-Width Ink & Broken Bottom Silhouettes**:
  - Tie stroke weights directly to `DESIGN_UNIT`: **`STROKE_OUTER = du(0.5)`** (`2` world units, baking to `4` px at 2× HiDPI) for dark espresso outer silhouettes (`#2B1B17`), and **`STROKE_INNER = du(0.25)`** (`1` world unit, baking to `2` px at 2× HiDPI) for interior detail lines tinted as a darker shade of their own fill.
  - Replace uniform machine-like outer strokes with smooth, **variable-width ink contours** (`drawVariableOutline` / `drawVariableEdgeStroke` in `src/engine/art/primitives.ts`) that gently swell and taper around silhouettes.
  - Avoid "erected sticker" bases on grounded props, trunks, boulders, walls, fences, and bushes: use `bottomTaperY` to taper/open `STROKE_OUTER` along the bottom `1–2 du` ground seam and nest bases into terrain with darkened root/soil collars plus overlapping grass/pebble tufts (`drawGroundNestingTufts`).
- **Clipped Seeded Surface Washes, Multi-Lobe Foliage & Consistent Top-Left Lighting**:
  - Break up large solid fills (roofs, stone walls, crates, planters, soil, pathways) at bake time by clipping silhouettes over seamless procedural surface washes generated from `src/engine/prng.ts` and layering interior architectural details (plank seams, corner wear notches, pegs/rivets, staggered masonry courses).
  - Author **Trees & Bushes** in a painterly storybook multi-lobe style: 5–9 overlapping ruffled sub-lobes (`ruffledFoliageLobePoints`) across 3 tonal depth tiers (cool dark under-canopy with peeking wood branches, mid-tone body, sunlit top-left clusters with open tapering interior creases via `drawTaperingCreaseArc`), sweeping pine boughs finished with soft rounded needle cushions, and flared `2–3 du` tree roots with vertical bark grooves.
  - Establish a **single global top-left light source** across props and structures: clip a thin warm highlight rim along top-left edges and a soft cool-tinted shadow band along bottom-right edges with delicate pen-hatch strokes on rough materials.
- **Two-Part Directional Ground Shadows, Terrain Elevation Cues & World-Anchored Paper Grain**:
  - Replace flat centered ovals with **two-part directional ground shadows** in `terrainLayer` (`shadowContainer`): a tight dark cool-umber/olive **AO Core** (`shadow_ao_core`, `alpha ~0.35`) tucked directly under the base footprint plus a wider, softer **Cast Shadow Lobe** (`shadow_cast_lobe`, `alpha ~0.18`) shifted `2–4 du` down-and-right proportional to height. For the moving Farmer (`FarmerRig`), pin both shadow layers directly to ground `(x, y)` outside `bodyGroup` with zero per-frame allocations.
  - Reinforce vertical elevation with **South shadow skirts** (`3–5 du` cool-umber drop bands beneath stone terrace walls, cabin foundation/porch, drying shed, fences, and bridge abutments) and **recessed inner drop-shadow lips** along exposed North/West edges of tilled garden beds and the highland stream embankment.
  - Bake **4 deterministic structural seed variants** (`0..3`) for repeated natural/masonry/prop assets (trees trunks & canopies, bushes, boulders, weeds, logs, stone walls, fences, storage chests, drying racks), selected purely via `tileHash(tx, ty)` with zero save bloat.
  - In `src/engine/atmospherePass.ts`, lean ambient dusk/overcast washes slightly cool so warm additive hearth glows pop naturally, layer a subtle non-interactive top-to-bottom **vertical atmospheric depth gradient** (`depth_gradient`, `eventMode = 'none'`, cool top ~5.8% -> warm bottom ~3.8%), and lock the viewport-sized `paper_grain` `TilingSprite` (`alpha = 0.055`, `addressMode = 'repeat'`, `eventMode = 'none'`) to exact world camera coordinates `(camX, camY, zoom)` using positive Euclidean modulo wrap after `applyCameraTransform()` so paper texture never swims across the screen while panning or zooming.

### 8. Deterministic Seeded Randomness
- **`Math.random()` is banned across `src/`.**
- Route all procedural art variation, terrain jitter, weather rolls, particle bursts, weather droplets, and audio noise/jitter through `src/engine/prng.ts` (`createSeededRng`, `mulberry32`, `hashSeed`).
- Gameplay RNG (e.g., `advanceDayState`, `rollWeatherForSeason`) must accept an explicit `rng: () => number` parameter defaulting to a deterministic seed derived from game state (never wall-clock or `Math.random()`).

### 9. Centralized Coordinates & Input Abstraction
- All conversions between Tile Space, World Space (`TILE_SIZE = 64`), and Screen Space live exclusively in `src/engine/coords.ts` (`tileToWorld`, `tileCenterToWorld`, `worldToTile`, `worldToScreen`, `screenToWorld`, `computeSortZIndex`). Never duplicate rounding or zoom math elsewhere.
- Map raw keyboard codes (`KeyboardEvent.code`) to semantic `InputAction` values (`MOVE_UP`, `MOVE_DOWN`, `MOVE_LEFT`, `MOVE_RIGHT`, `INTERACT`, `CONFIRM`, `CANCEL`, `TOGGLE_PAUSE`, `TOGGLE_BACKPACK`, `CYCLE_HOTBAR_ROW`, `CYCLE_SEED`, `TOGGLE_MUTE`, `SELECT_HOTBAR_1..10`, `ZOOM_IN`, `ZOOM_OUT`) exclusively in `src/engine/input.ts`. Do not scatter raw key-code string checks inside gameplay modules or components.

### 10. Versioned Plain-JSON Saves (Schema v3 Domain-Grouped)
- All persistent state in `src/state/saveManager.ts` must be plain, JSON-serializable data with a top-level `schemaVersion: number` field (`SAVE_SCHEMA_VERSION = 3`) grouping persisted records into the 5 canonical gameplay domains (`machines`, `crops`, `environment`, `structures`, `characters` including `appearance`).
- Never store PixiJS objects, class instances, functions, DOM nodes, or circular references in Zustand simulation slices or save payloads.
- Validate and sanitize every field in `parseFarmSave` on load; reject corrupt or incompatible schemas cleanly instead of crashing.
- When incrementing `SAVE_SCHEMA_VERSION` or migrating legacy fields (pre-`schemaVersion` `version`, `v1 -> v3` unified 10-slot hotbar + domain grouping, and `v2 -> v3` flat-to-domain grouping with default `CharacterAppearance`), handle the migration explicitly inside `parseFarmSave`.
