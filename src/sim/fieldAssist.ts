/**
 * Pure Headless Farming Ergonomics: Smart Tap Tool Resolver & Non-Blocking Tile Inspect (Phase 8A-3).
 * Zero PixiJS, React, or DOM imports.
 *
 * Confirmed Decision #1:
 *   When Smart Tap Tool is ON, tapping open meadow grass returns `null` so the Farmer
 *   walks cleanly to that tile. Auto-equip triggers strictly on boulders, logs, weeds,
 *   dry tilled soil, and ripe coffee bushes.
 */

import {
  InventorySlot,
  ToolItemId,
} from '../data/items';
import {
  ESTATE_BUILDING_BLUEPRINTS,
  EstateBuildingsState,
  HIGHLAND_INGA_MATURE_DAYS,
  ShadeTreeRecord,
  computeShadeTreeStage,
} from '../data/estateBuildings';
import { getWorldMap, findBuildingAt } from '../data/maps/mapRegistry';
import {
  DryingRackState,
  PlacedObject,
  TileData,
  VARIETAL_CONFIG,
  WorldMapId,
} from '../engine/worldConfig';
import { OAK_CASK_AGING_DAYS } from './freshness';
import { WetMillStationsState, computeAnaerobicGaugeState } from './wetMill';

export interface SmartTapMatch {
  toolItemId: ToolItemId;
  slotIndex: number;
  reason: 'boulder' | 'log' | 'weed' | 'ripe_crop' | 'dry_soil';
}

export interface SmartTapContext {
  tiles: readonly (readonly TileData[])[];
  placedObjects: readonly PlacedObject[];
  backpackSlots: readonly InventorySlot[];
}

function findOwnedToolSlot(
  slots: readonly InventorySlot[],
  toolItemId: ToolItemId
): number {
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s && s.itemId === toolItemId && s.qty > 0) return i;
  }
  return -1;
}

/**
 * Resolves the appropriate owned hand tool for a tapped tile when `Smart Tap Tool` is enabled.
 * Returns `null` on open meadow grass, wet soil, unripe crops, or stations so walk/inspect/interact
 * behavior remains completely intact.
 */
export function resolveSmartTapTool(
  ctx: SmartTapContext,
  tx: number,
  ty: number
): SmartTapMatch | null {
  const row = ctx.tiles[ty];
  if (!row) return null;
  const tile = row[tx];
  if (!tile) return null;

  // Never override interactive building props or placed machines
  if (tile.prop !== 'none') return null;
  for (const obj of ctx.placedObjects) {
    if (tx >= obj.tx && tx < obj.tx + obj.width && ty >= obj.ty && ty < obj.ty + obj.height) {
      return null;
    }
  }

  // 1. Boulder -> Pickaxe
  if (tile.clutter === 'boulder') {
    const idx = findOwnedToolSlot(ctx.backpackSlots, 'tool_pickaxe');
    if (idx >= 0) return { toolItemId: 'tool_pickaxe', slotIndex: idx, reason: 'boulder' };
    return null;
  }

  // 2. Fallen Log -> Shears
  if (tile.clutter === 'log') {
    const idx = findOwnedToolSlot(ctx.backpackSlots, 'tool_shears');
    if (idx >= 0) return { toolItemId: 'tool_shears', slotIndex: idx, reason: 'log' };
    return null;
  }

  // 3. Weed -> Shears (fallback Hoe if shears unavailable)
  if (tile.clutter === 'weed') {
    const shearsIdx = findOwnedToolSlot(ctx.backpackSlots, 'tool_shears');
    if (shearsIdx >= 0) return { toolItemId: 'tool_shears', slotIndex: shearsIdx, reason: 'weed' };
    const hoeIdx = findOwnedToolSlot(ctx.backpackSlots, 'tool_hoe');
    if (hoeIdx >= 0) return { toolItemId: 'tool_hoe', slotIndex: hoeIdx, reason: 'weed' };
    return null;
  }

  // 4. Ripe Coffee Bush (Stage 3) -> Harvest Basket
  if (tile.cropStage === 3) {
    const idx = findOwnedToolSlot(ctx.backpackSlots, 'tool_basket');
    if (idx >= 0) return { toolItemId: 'tool_basket', slotIndex: idx, reason: 'ripe_crop' };
    return null;
  }

  // 5. Dry Tilled Soil (planted or empty) -> Watering Can
  if (tile.soil === 'dry') {
    const idx = findOwnedToolSlot(ctx.backpackSlots, 'tool_watering_can');
    if (idx >= 0) return { toolItemId: 'tool_watering_can', slotIndex: idx, reason: 'dry_soil' };
    return null;
  }

  // 6. Open meadow grass or already-watered unripe crop -> null (walk or inspect cleanly)
  return null;
}

export interface TileInspectInfo {
  title: string;
  subtitle: string;
  detail?: string;
  tone: 'sage' | 'amber' | 'gold' | 'plum' | 'coral' | 'slate';
  mapId: WorldMapId;
  tx: number;
  ty: number;
  urgent?: boolean;
}

export interface InspectWorldSnapshot {
  tiles: readonly (readonly TileData[])[];
  placedObjects: readonly PlacedObject[];
  shadeTrees: readonly ShadeTreeRecord[];
  dryingRack: DryingRackState;
  extraDryingRacks: Readonly<Record<string, DryingRackState>>;
  wetMillStations?: WetMillStationsState;
  buildingsState?: EstateBuildingsState;
  storageContainers?: {
    oakCask: readonly InventorySlot[];
    greenStorage: readonly InventorySlot[];
    roastedPantry: readonly InventorySlot[];
  };
}

function formatProcessTitle(p?: string): string {
  if (p === 'honey') return 'Honey';
  if (p === 'washed') return 'Washed';
  if (p === 'anaerobic') return 'Anaerobic';
  return 'Natural';
}

function isTileShadedLocal(
  trees: readonly ShadeTreeRecord[],
  mapId: WorldMapId,
  tx: number,
  ty: number
): boolean {
  for (let i = 0; i < trees.length; i++) {
    const tree = trees[i];
    if (tree.mapId !== mapId) continue;
    const stage = tree.stage ?? computeShadeTreeStage(tree.daysGrown);
    if (stage !== 'mature') continue;
    if (Math.max(Math.abs(tx - tree.tx), Math.abs(ty - tree.ty)) === 1) {
      return true;
    }
  }
  return false;
}

function inspectDryingRack(
  rack: DryingRackState,
  mapId: WorldMapId,
  tx: number,
  ty: number
): TileInspectInfo | null {
  if (rack.status === 'empty') return null;
  const varietal = VARIETAL_CONFIG[rack.varietal].shortName;
  const proc = formatProcessTitle(rack.processMethod);
  if (rack.status === 'ready') {
    return {
      title: `Drying Bed · ${varietal}`,
      subtitle: `${proc} · ${rack.batchKg} kg · Ready to Collect!`,
      detail: rack.evenlyDried ? 'Evenly Dried (+Sweet-Spot)' : undefined,
      tone: 'gold',
      mapId,
      tx,
      ty,
      urgent: true,
    };
  }
  return {
    title: `Drying Bed · ${varietal}`,
    subtitle: `${proc} · ${rack.daysRemaining}d left`,
    detail: rack.rakedToday ? 'Raked today' : 'Needs raking for even cure',
    tone: 'amber',
    mapId,
    tx,
    ty,
  };
}

/**
 * Pure non-blocking tile & station inspector for desktop hover and touch tap.
 * Returns `null` for plain empty ground or idle props so hover stays quiet and unobtrusive.
 */
export function buildTileInspectInfo(
  snap: InspectWorldSnapshot,
  mapId: WorldMapId,
  tx: number,
  ty: number
): TileInspectInfo | null {
  const row = snap.tiles[ty];
  if (!row) return null;
  const tile = row[tx];
  if (!tile) return null;

  // 1. Growing or Ripe Coffee Bush
  if (tile.cropStage !== null && tile.varietal) {
    const cfg = VARIETAL_CONFIG[tile.varietal];
    const shaded = isTileShadedLocal(snap.shadeTrees, mapId, tx, ty);
    const stageLabels = ['Seedling', 'Stage 1', 'Stage 2', 'Ripe!'];
    const stageText = stageLabels[tile.cropStage] ?? `Stage ${tile.cropStage}`;
    const waterNote = tile.soil === 'wet' ? 'Watered' : 'Needs Water';
    const shadeNote = shaded ? 'Shaded' : 'Full Sun';

    if (tile.cropStage === 3) {
      return {
        title: `${cfg.shortName} · Ripe Cherries`,
        subtitle: `${shadeNote} · Ready to Harvest`,
        detail: tile.pruneBonusActive ? 'Pruned (+1 Yield)' : undefined,
        tone: 'gold',
        mapId,
        tx,
        ty,
        urgent: true,
      };
    }

    const totalNeeded = tile.isRegrowing ? cfg.regrowDays : cfg.daysPerStage * 3;
    const daysLeft = Math.max(1, totalNeeded - tile.growthDays);
    return {
      title: `${cfg.shortName} · ${stageText}`,
      subtitle: `${shadeNote} · ${daysLeft}d left`,
      detail: waterNote,
      tone: shaded ? 'sage' : 'amber',
      mapId,
      tx,
      ty,
    };
  }

  // 2. Highland Inga Shade Tree
  const tree = snap.shadeTrees.find((t) => t.mapId === mapId && t.tx === tx && t.ty === ty);
  if (tree) {
    const stage = computeShadeTreeStage(tree.daysGrown);
    if (stage === 'mature') {
      return {
        title: 'Highland Inga Tree',
        subtitle: 'Mature Canopy · 3×3 Shade Active',
        detail: '+20% Specialty Quality under canopy',
        tone: 'sage',
        mapId,
        tx,
        ty,
      };
    }
    const left = Math.max(1, HIGHLAND_INGA_MATURE_DAYS - tree.daysGrown);
    return {
      title: 'Highland Inga Tree',
      subtitle: `${stage === 'sapling' ? 'Sapling' : 'Young Tree'} · ${left}d to Shade`,
      tone: 'sage',
      mapId,
      tx,
      ty,
    };
  }

  // 3. Main Drying Rack (Hillside Farm)
  if (tile.prop === 'drying_rack') {
    return inspectDryingRack(snap.dryingRack, mapId, tx, ty);
  }

  // 4. Placed Extra Drying Rack
  const placed = snap.placedObjects.find(
    (o) => tx >= o.tx && tx < o.tx + o.width && ty >= o.ty && ty < o.ty + o.height
  );
  if (placed && placed.kind === 'extra_drying_rack') {
    const extra = snap.extraDryingRacks[placed.id];
    if (extra) return inspectDryingRack(extra, mapId, placed.tx, placed.ty);
  }

  // 5. Processing Terrace Construction Lot Timers
  if (mapId === 'processing_terrace' && snap.buildingsState) {
    const map = getWorldMap(mapId);
    const lot = findBuildingAt(map, tx, ty);
    if (lot?.buildingLotId) {
      const bState = snap.buildingsState[lot.buildingLotId];
      const spec = ESTATE_BUILDING_BLUEPRINTS[lot.buildingLotId];
      if (bState?.status === 'constructing') {
        return {
          title: spec.name,
          subtitle: `Under Construction · ${bState.daysRemaining}d left`,
          tone: 'amber',
          mapId,
          tx: lot.anchor.tx,
          ty: lot.anchor.ty,
        };
      }
    }
  }

  // 6. Wet Mill Interior Active Station Pads
  if (mapId === 'wet_mill_interior' && snap.wetMillStations) {
    const map = getWorldMap(mapId);
    const pad = map.stationPads?.find(
      (p) => tx >= p.tx && tx < p.tx + p.width && ty >= p.ty && ty < p.ty + p.height
    );
    if (pad) {
      if (pad.kind === 'fermenter') {
        const f = snap.wetMillStations.fermenter;
        if (f.status !== 'idle' && f.batchKg > 0) {
          if (f.mode === 'anaerobic') {
            const gauge = computeAnaerobicGaugeState(f);
            if (gauge.zone === 'target') {
              return {
                title: 'Anaerobic Tank',
                subtitle: `Day ${f.daysActive}/${f.targetMaxDays} · Pull Now!`,
                detail: 'Exotic Micro-Lot (+35%) window active',
                tone: 'gold',
                mapId,
                tx: pad.tx,
                ty: pad.ty,
                urgent: true,
              };
            }
            if (gauge.zone === 'overferment') {
              return {
                title: 'Anaerobic Tank',
                subtitle: `Day ${f.daysActive} · Over-Fermented`,
                detail: 'Collect batch to clear tank',
                tone: 'coral',
                mapId,
                tx: pad.tx,
                ty: pad.ty,
                urgent: true,
              };
            }
            return {
              title: 'Anaerobic Tank',
              subtitle: `Day ${f.daysActive}/${f.targetMinDays} · Building Pressure`,
              detail: `${f.batchKg} kg ${VARIETAL_CONFIG[f.varietal].shortName}`,
              tone: 'plum',
              mapId,
              tx: pad.tx,
              ty: pad.ty,
            };
          }
          return {
            title: 'Wash Tank',
            subtitle: f.status === 'ready' ? 'Washed Parchment Ready!' : `Fermenting · Day ${f.daysActive}/1`,
            detail: `${f.batchKg} kg ${VARIETAL_CONFIG[f.varietal].shortName}`,
            tone: f.status === 'ready' ? 'gold' : 'sage',
            mapId,
            tx: pad.tx,
            ty: pad.ty,
            urgent: f.status === 'ready',
          };
        }
      } else if (pad.kind === 'depulper') {
        const d = snap.wetMillStations.depulper;
        if (d.status === 'ready' && d.batchKg > 0) {
          return {
            title: 'Cherry Depulper',
            subtitle: `${d.batchKg} kg Pulped · Ready!`,
            tone: 'gold',
            mapId,
            tx: pad.tx,
            ty: pad.ty,
            urgent: true,
          };
        }
      } else if (pad.kind === 'huller') {
        const h = snap.wetMillStations.huller;
        if (h.status === 'ready' && h.batchKg > 0) {
          return {
            title: 'Parchment Huller',
            subtitle: `${h.batchKg} kg Green Beans · Ready!`,
            tone: 'gold',
            mapId,
            tx: pad.tx,
            ty: pad.ty,
            urgent: true,
          };
        }
      }
    }
  }

  // 7. Roastery Oak Cask Pad
  if (mapId === 'roastery_interior' && tile.prop === 'station_pad_casks' && snap.storageContainers) {
    const casks = snap.storageContainers.oakCask.filter((s) => s && s.qty > 0);
    if (casks.length > 0) {
      const readyCount = casks.filter((s) => s && (s.barrelAged || (s.caskDays ?? 0) >= OAK_CASK_AGING_DAYS)).length;
      const maxDays = Math.max(...casks.map((s) => s?.caskDays ?? 0));
      return {
        title: 'Oak Cask Rack',
        subtitle:
          readyCount > 0
            ? `${readyCount} Barrel-Aged Lot${readyCount > 1 ? 's' : ''} Ready!`
            : `Aging ${casks.length} lot${casks.length > 1 ? 's' : ''} · Day ${maxDays}/${OAK_CASK_AGING_DAYS}`,
        tone: readyCount > 0 ? 'gold' : 'amber',
        mapId,
        tx,
        ty,
        urgent: readyCount > 0,
      };
    }
  }

  return null;
}
