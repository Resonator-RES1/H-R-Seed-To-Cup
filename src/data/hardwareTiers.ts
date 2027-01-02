/**
 * Declarative Hardware Progression Catalog (Phase 8A-2) — Pure TypeScript.
 * Zero PixiJS, React, or DOM imports.
 *
 * Covers:
 *  - 5 Hand Tool Tiers (Hoe, Watering Can, Harvest Basket, Pruning Shears, Drying Rake)
 *  - 6 Processing & Roasting Machine Tiers (Drying Bed, Depulper, Fermenter, Huller, Roaster, Cupping Table)
 *  - 4 Storage Medium Tiers (General Chest, Green Bean Storage, Oak Aging Cask, Roasted Pantry)
 *  - Highland Ore economy constants
 */

import type { EstateBuildingId } from './estateBuildings';
import type { StorageMediumKind } from '../sim/freshness';

export type HandToolKey = 'hoe' | 'wateringCan' | 'basket' | 'shears' | 'rake';
export type MachineStationKey =
  | 'dryingBed'
  | 'depulper'
  | 'fermenter'
  | 'huller'
  | 'roaster'
  | 'cuppingTable';
export type StorageUpgradeKey = 'general' | 'greenStorage' | 'oakCask' | 'roastedPantry';

export interface ToolTiersState {
  hoe: 1 | 2 | 3;
  wateringCan: 1 | 2 | 3;
  basket: 1 | 2 | 3;
  shears: 1 | 2 | 3;
  rake: 1 | 2;
}

export interface MachineTiersState {
  dryingBed: 1 | 2 | 3;
  depulper: 0 | 1 | 2;
  fermenter: 0 | 1 | 2 | 3;
  huller: 0 | 1 | 2;
  roaster: 1 | 2 | 3;
  cuppingTable: 0 | 1;
}

export interface StorageTiersState {
  general: 1 | 2;
  greenStorage: 1 | 2;
  oakCask: 0 | 1;
  roastedPantry: 1 | 2 | 3;
}

export interface TierUpgradeSpec {
  tier: number;
  name: string;
  shortName: string;
  summary: string;
  costCoins: number;
  costWood: number;
  costStone: number;
  costOre: number;
  requiredBuilding?: EstateBuildingId;
  requiredRep?: number;
}

export const HIGHLAND_ORE_SHOP_COST = 45;
export const HIGHLAND_ORE_PACK_QTY = 4;

// ── 1. Hand Tool Tier Catalog ────────────────────────────────────────────────

export const HAND_TOOL_SPECS: Record<HandToolKey, readonly TierUpgradeSpec[]> = {
  hoe: [
    {
      tier: 1,
      name: 'Iron Hoe',
      shortName: 'T1 Iron',
      summary: 'Tills 1 tile at a time',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Broad Hoe',
      shortName: 'T2 Broad',
      summary: 'Tills a 1×2 strip along your facing',
      costCoins: 240,
      costWood: 12,
      costStone: 8,
      costOre: 4,
    },
    {
      tier: 3,
      name: 'Highland Terracer',
      shortName: 'T3 Terracer',
      summary: '1×3 strip + 25% chance soil stays watered overnight on sunny days',
      costCoins: 560,
      costWood: 20,
      costStone: 14,
      costOre: 10,
      requiredRep: 15,
    },
  ],
  wateringCan: [
    {
      tier: 1,
      name: 'Tin Watering Can',
      shortName: 'T1 Tin',
      summary: '8 pours (1 tile per pour)',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Copper Rose Can',
      shortName: 'T2 Copper Rose',
      summary: '16 pours · waters a 1×2 strip',
      costCoins: 260,
      costWood: 8,
      costStone: 8,
      costOre: 5,
    },
    {
      tier: 3,
      name: 'Brass Highland Can',
      shortName: 'T3 Brass',
      summary: '24 pours · waters a 1×3 row',
      costCoins: 600,
      costWood: 12,
      costStone: 12,
      costOre: 10,
      requiredRep: 15,
    },
  ],
  basket: [
    {
      tier: 1,
      name: 'Wicker Basket',
      shortName: 'T1 Wicker',
      summary: 'Standard coffee cherry harvest',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Selective Pick Basket',
      shortName: 'T2 Selective',
      summary: '+15% Specialty cherry harvest odds',
      costCoins: 280,
      costWood: 16,
      costStone: 4,
      costOre: 3,
    },
    {
      tier: 3,
      name: 'Artisan Waist Basket',
      shortName: 'T3 Artisan',
      summary: '+25% Specialty odds + sweeps adjacent ripe bushes',
      costCoins: 640,
      costWood: 24,
      costStone: 8,
      costOre: 8,
      requiredRep: 15,
    },
  ],
  shears: [
    {
      tier: 1,
      name: 'Rusty Shears',
      shortName: 'T1 Rusty',
      summary: 'Clears weeds & fallen logs',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Orchard Shears',
      shortName: 'T2 Orchard',
      summary: 'Prune mature bushes 1×/season for +1 cherry yield on next harvest',
      costCoins: 300,
      costWood: 10,
      costStone: 8,
      costOre: 5,
    },
    {
      tier: 3,
      name: 'Grafting Shears',
      shortName: 'T3 Grafting',
      summary: 'Clip 1×/season propagation cutting (plants directly as Stage 1 sapling)',
      costCoins: 680,
      costWood: 14,
      costStone: 10,
      costOre: 12,
      requiredRep: 20,
    },
  ],
  rake: [
    {
      tier: 1,
      name: 'Wooden Drying Rake',
      shortName: 'T1 Wooden',
      summary: '+8% Roaster sweet-spot when raking drying beds',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Brass Aerator Rake',
      shortName: 'T2 Brass',
      summary: '+12% Roaster sweet-spot & -15% cure time on drying beds',
      costCoins: 380,
      costWood: 14,
      costStone: 6,
      costOre: 8,
    },
  ],
};

// ── 2. Processing & Roasting Station Catalog ─────────────────────────────────

export const MACHINE_STATION_SPECS: Record<MachineStationKey, readonly TierUpgradeSpec[]> = {
  dryingBed: [
    {
      tier: 1,
      name: 'Open Raised Rack',
      shortName: 'T1 Open Rack',
      summary: '4 kg capacity · stalls during outdoor rain',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Covered Canopy Rack',
      shortName: 'T2 Canopy',
      summary: '6 kg capacity · rain-proof curing',
      costCoins: 320,
      costWood: 24,
      costStone: 10,
      costOre: 4,
    },
    {
      tier: 3,
      name: 'Parabolic Solar Bed',
      shortName: 'T3 Solar Bed',
      summary: '8 kg capacity · rain-proof + 25% faster curing',
      costCoins: 720,
      costWood: 30,
      costStone: 16,
      costOre: 10,
      requiredRep: 15,
    },
  ],
  depulper: [
    {
      tier: 1,
      name: 'Hand-Crank Depulper',
      shortName: 'T1 Hand-Crank',
      summary: '4 kg/batch · unlocks Honey & Washed pulping in Wet Mill',
      costCoins: 340,
      costWood: 16,
      costStone: 10,
      costOre: 6,
      requiredBuilding: 'wet_mill',
    },
    {
      tier: 2,
      name: 'Cast-Iron Disc Depulper',
      shortName: 'T2 Cast-Iron Disc',
      summary: '12 kg/batch · rapid Honey & Washed prep',
      costCoins: 740,
      costWood: 18,
      costStone: 18,
      costOre: 14,
      requiredBuilding: 'wet_mill',
    },
  ],
  fermenter: [
    {
      tier: 1,
      name: 'Cedar Wash Tank',
      shortName: 'T1 Wash Tank',
      summary: '1d Washed fermentation (crisp floral/citrus clarity)',
      costCoins: 360,
      costWood: 24,
      costStone: 14,
      costOre: 4,
      requiredBuilding: 'wet_mill',
    },
    {
      tier: 2,
      name: 'Glazed Ceramic Vat',
      shortName: 'T2 Ceramic Vat',
      summary: 'Washed fermentation + automatic +1 clarity grade boost',
      costCoins: 680,
      costWood: 14,
      costStone: 24,
      costOre: 8,
      requiredBuilding: 'wet_mill',
    },
    {
      tier: 3,
      name: 'Sealed Anaerobic Tank',
      shortName: 'T3 Anaerobic Tank',
      summary: 'Unlocks Anaerobic process (Day 2-3 Exotic Micro-Lot +35%) & pressure gauge',
      costCoins: 1150,
      costWood: 16,
      costStone: 20,
      costOre: 18,
      requiredBuilding: 'wet_mill',
      requiredRep: 15,
    },
  ],
  huller: [
    {
      tier: 1,
      name: 'Wooden Hand Huller',
      shortName: 'T1 Hand Huller',
      summary: 'Hulls Honey/Washed/Anaerobic dried parchment into Green Beans',
      costCoins: 320,
      costWood: 22,
      costStone: 12,
      costOre: 4,
      requiredBuilding: 'wet_mill',
    },
    {
      tier: 2,
      name: 'Brass Huller Mill',
      shortName: 'T2 Brass Mill',
      summary: 'Zero-defect brass hulling (preserves Specialty grade cleanly)',
      costCoins: 760,
      costWood: 16,
      costStone: 18,
      costOre: 14,
      requiredBuilding: 'wet_mill',
    },
  ],
  roaster: [
    {
      tier: 1,
      name: 'Cast-Iron Drum Roaster',
      shortName: 'T1 Cast-Iron',
      summary: '4 kg max batch · classic Light/Medium/Dark roasting',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Copper Double-Wall Roaster',
      shortName: 'T2 Copper Drum',
      summary: '6 kg batch + live Airflow Damper steering Acidity vs. Body',
      costCoins: 680,
      costWood: 16,
      costStone: 18,
      costOre: 14,
      requiredBuilding: 'roastery',
    },
    {
      tier: 3,
      name: 'Artisan Micro-Lot Roaster',
      shortName: 'T3 Micro-Lot',
      summary: '8 kg batch + live First-Crack Curve Gauge & Instant Cooling Tray',
      costCoins: 1350,
      costWood: 20,
      costStone: 24,
      costOre: 22,
      requiredBuilding: 'roastery',
      requiredRep: 20,
    },
  ],
  cuppingTable: [
    {
      tier: 1,
      name: 'Cupping & Blending Table',
      shortName: 'Cupping Table',
      summary: 'Combine 2-3 roasted lots into named custom House Blends with live tasting scores',
      costCoins: 540,
      costWood: 26,
      costStone: 10,
      costOre: 6,
      requiredBuilding: 'roastery',
    },
  ],
};

// ── 3. Storage Medium Tier Catalog ───────────────────────────────────────────

export const STORAGE_MEDIUM_SPECS: Record<StorageUpgradeKey, readonly TierUpgradeSpec[]> = {
  general: [
    {
      tier: 1,
      name: 'Pine Farm Chest',
      shortName: 'T1 Pine Chest',
      summary: '18 slots for tools, seeds, wood, stone & saplings',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Highland Supply Trunk',
      shortName: 'T2 Supply Trunk',
      summary: 'Expands all general farm chests to 36 reinforced slots',
      costCoins: 420,
      costWood: 32,
      costStone: 12,
      costOre: 8,
    },
  ],
  greenStorage: [
    {
      tier: 1,
      name: 'Burlap Green Sacks',
      shortName: 'T1 Burlap',
      summary: '18-slot Wet Mill green storage · normal 14d drift',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'Hermetic GrainPro Drums',
      shortName: 'T2 Hermetic Drum',
      summary: '24 slots · freezes green bean freshness indefinitely',
      costCoins: 480,
      costWood: 12,
      costStone: 14,
      costOre: 12,
      requiredBuilding: 'wet_mill',
    },
  ],
  oakCask: [
    {
      tier: 1,
      name: 'Oak Aging Cask Rack',
      shortName: 'T3 Oak Cask',
      summary: '12 slots in Roastery · 7d green aging imbues Barrel-Aged (+30%, Gideon favorite)',
      costCoins: 620,
      costWood: 36,
      costStone: 12,
      costOre: 8,
      requiredBuilding: 'roastery',
    },
  ],
  roastedPantry: [
    {
      tier: 1,
      name: 'Kraft Paper Bag Shelf',
      shortName: 'T1 Kraft Bag',
      summary: '18-slot Cabin Pantry · standard 4d Peak Rested window',
      costCoins: 0,
      costWood: 0,
      costStone: 0,
      costOre: 0,
    },
    {
      tier: 2,
      name: 'One-Way Valve Tins',
      shortName: 'T2 Valve Tin',
      summary: '24 slots · extends Peak Rested window from 4d to 14d',
      costCoins: 440,
      costWood: 10,
      costStone: 10,
      costOre: 10,
    },
    {
      tier: 3,
      name: 'Vacuum Reserve Canisters',
      shortName: 'T3 Vacuum Canister',
      summary: '30 slots · locks Peak Rested indefinitely for VIP & Festival lots',
      costCoins: 880,
      costWood: 12,
      costStone: 16,
      costOre: 18,
      requiredRep: 15,
    },
  ],
};

// ── Derived Spec Queries ─────────────────────────────────────────────────────

export function getDryingBedCapacityForTier(tier: 1 | 2 | 3): number {
  if (tier >= 3) return 8;
  if (tier === 2) return 6;
  return 4;
}

export function getDepulperCapacityForTier(tier: 0 | 1 | 2): number {
  if (tier >= 2) return 12;
  if (tier === 1) return 4;
  return 0;
}

export function getRoasterMaxBatchForTier(tier: 1 | 2 | 3): 4 | 6 | 8 {
  if (tier >= 3) return 8;
  if (tier === 2) return 6;
  return 4;
}

export function getWateringCanMaxWaterForTier(tier: 1 | 2 | 3): number {
  // 10 water per pour -> T1 = 8 pours (80), T2 = 16 pours (160), T3 = 24 pours (240)
  if (tier >= 3) return 240;
  if (tier === 2) return 160;
  return 80;
}

export function getSelectivePickSpecialtyChance(tier: 1 | 2 | 3): number {
  if (tier >= 3) return 0.25;
  if (tier === 2) return 0.15;
  return 0;
}

export function getRakeSweetSpotBonus(tier: 1 | 2): number {
  return tier >= 2 ? 0.12 : 0.08;
}

export function getGreenStorageMediumForTier(tier: 1 | 2): StorageMediumKind {
  return tier >= 2 ? 'hermetic_drum' : 'burlap_sack';
}

export function getGreenStorageCapacityForTier(tier: 1 | 2): number {
  return tier >= 2 ? 24 : 18;
}

export function getRoastedPantryMediumForTier(tier: 1 | 2 | 3): StorageMediumKind {
  if (tier >= 3) return 'vacuum_canister';
  if (tier === 2) return 'valve_tin';
  return 'kraft_bag';
}

export function getRoastedPantryCapacityForTier(tier: 1 | 2 | 3): number {
  if (tier >= 3) return 30;
  if (tier === 2) return 24;
  return 18;
}

export function getGeneralChestCapacityForTier(tier: 1 | 2): number {
  return tier >= 2 ? 36 : 18;
}

export const OAK_CASK_CAPACITY = 12;

export function getNextToolUpgradeSpec(
  tool: HandToolKey,
  currentTier: number
): TierUpgradeSpec | null {
  const specs = HAND_TOOL_SPECS[tool];
  return specs.find((s) => s.tier === currentTier + 1) ?? null;
}

export function getNextMachineUpgradeSpec(
  machine: MachineStationKey,
  currentTier: number
): TierUpgradeSpec | null {
  const specs = MACHINE_STATION_SPECS[machine];
  return specs.find((s) => s.tier === currentTier + 1) ?? null;
}

export function getNextStorageUpgradeSpec(
  storage: StorageUpgradeKey,
  currentTier: number
): TierUpgradeSpec | null {
  const specs = STORAGE_MEDIUM_SPECS[storage];
  return specs.find((s) => s.tier === currentTier + 1) ?? null;
}

// ── State Factories & Sanitizers ─────────────────────────────────────────────

export function createInitialToolTiers(): ToolTiersState {
  return {
    hoe: 1,
    wateringCan: 1,
    basket: 1,
    shears: 1,
    rake: 1,
  };
}

export function createInitialMachineTiers(): MachineTiersState {
  return {
    dryingBed: 1,
    depulper: 0,
    fermenter: 0,
    huller: 0,
    roaster: 1,
    cuppingTable: 0,
  };
}

export function createInitialStorageTiers(): StorageTiersState {
  return {
    general: 1,
    greenStorage: 1,
    oakCask: 0,
    roastedPantry: 1,
  };
}

export function createMaxToolTiers(): ToolTiersState {
  return { hoe: 3, wateringCan: 3, basket: 3, shears: 3, rake: 2 };
}

export function createMaxMachineTiers(): MachineTiersState {
  return {
    dryingBed: 3,
    depulper: 2,
    fermenter: 3,
    huller: 2,
    roaster: 3,
    cuppingTable: 1,
  };
}

export function createMaxStorageTiers(): StorageTiersState {
  return {
    general: 2,
    greenStorage: 2,
    oakCask: 1,
    roastedPantry: 3,
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function sanitizeToolTiers(raw: unknown): ToolTiersState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    hoe: clampInt(obj.hoe, 1, 3, 1) as 1 | 2 | 3,
    wateringCan: clampInt(obj.wateringCan, 1, 3, 1) as 1 | 2 | 3,
    basket: clampInt(obj.basket, 1, 3, 1) as 1 | 2 | 3,
    shears: clampInt(obj.shears, 1, 3, 1) as 1 | 2 | 3,
    rake: clampInt(obj.rake, 1, 2, 1) as 1 | 2,
  };
}

export function sanitizeMachineTiers(raw: unknown): MachineTiersState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    dryingBed: clampInt(obj.dryingBed, 1, 3, 1) as 1 | 2 | 3,
    depulper: clampInt(obj.depulper, 0, 2, 0) as 0 | 1 | 2,
    fermenter: clampInt(obj.fermenter, 0, 3, 0) as 0 | 1 | 2 | 3,
    huller: clampInt(obj.huller, 0, 2, 0) as 0 | 1 | 2,
    roaster: clampInt(obj.roaster, 1, 3, 1) as 1 | 2 | 3,
    cuppingTable: clampInt(obj.cuppingTable, 0, 1, 0) as 0 | 1,
  };
}

export function sanitizeStorageTiers(raw: unknown): StorageTiersState {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    general: clampInt(obj.general, 1, 2, 1) as 1 | 2,
    greenStorage: clampInt(obj.greenStorage, 1, 2, 1) as 1 | 2,
    oakCask: clampInt(obj.oakCask, 0, 1, 0) as 0 | 1,
    roastedPantry: clampInt(obj.roastedPantry, 1, 3, 1) as 1 | 2 | 3,
  };
}
