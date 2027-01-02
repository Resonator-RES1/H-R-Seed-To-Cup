/**
 * Pure Headless Global Storage Pull, Quick-Stack & Split Transfer Engine (Phase 8A-3).
 * Zero PixiJS, React, or DOM imports.
 *
 * Confirmed Decision #2:
 *   Reads and consumes materials & coffee lots across:
 *     Backpack -> Green Storage / Roasted Pantry -> Placed Farm Chests (sorted by ID)
 *   while keeping **Oak Casks strictly protected** so aging specialty lots are never
 *   accidentally pulled into roasts, recipes, or commissions.
 */

import {
  ITEM_REGISTRY,
  InventorySlot,
  ItemId,
  ItemStackMeta,
  addItemToSlots,
  getSlotItemCount,
  isToolItem,
  removeItemFromSlots,
} from '../data/items';
import { CoffeeGrade, resolveCoffeeGrade } from './freshness';
import type { ProcessingMethod } from '../engine/worldConfig';

export type TransferSplitMode = 'one' | 'half' | 'all';

export interface StoragePoolsSnapshot {
  backpackSlots: readonly InventorySlot[];
  chests: Readonly<Record<string, readonly InventorySlot[]>>;
  storageContainers?: {
    greenStorage: readonly InventorySlot[];
    oakCask: readonly InventorySlot[];
    roastedPantry: readonly InventorySlot[];
  };
}

export interface StoragePullBreakdown {
  backpack: number;
  storage: number;
  total: number;
}

export interface GlobalConsumeResult {
  ok: boolean;
  nextBackpackSlots: InventorySlot[];
  nextChests: Record<string, InventorySlot[]>;
  nextStorageContainers: {
    greenStorage: InventorySlot[];
    oakCask: InventorySlot[];
    roastedPantry: InventorySlot[];
  };
  consumedFromBackpack: number;
  consumedFromStorage: number;
}

export interface GlobalCoffeeMetaPeek {
  grade: CoffeeGrade;
  processMethod: ProcessingMethod;
  evenlyDried: boolean;
  barrelAged: boolean;
  exoticMicroLot: boolean;
  overFermented: boolean;
}

const GRADE_RANK: Record<CoffeeGrade, number> = {
  specialty: 3,
  fine: 2,
  standard: 1,
  stale: 0,
};

function cloneSlots(slots: readonly InventorySlot[] | undefined): InventorySlot[] {
  return (slots ?? []).map((s) => (s ? { ...s } : null));
}

function getSortedChestIds(chests: Readonly<Record<string, readonly InventorySlot[]>>): string[] {
  return Object.keys(chests).sort();
}

/**
 * Counts an item across Backpack + eligible Storage (Green Sacks, Roasted Pantry, Placed Chests).
 * Strictly excludes `oakCask` per Confirmed Decision #2.
 */
export function getGlobalItemBreakdown(
  pools: StoragePoolsSnapshot,
  itemId: ItemId,
  metaFilter?: ItemStackMeta
): StoragePullBreakdown {
  const backpack = getSlotItemCount(pools.backpackSlots, itemId, metaFilter);
  let storage = 0;

  if (pools.storageContainers) {
    storage += getSlotItemCount(pools.storageContainers.greenStorage, itemId, metaFilter);
    storage += getSlotItemCount(pools.storageContainers.roastedPantry, itemId, metaFilter);
    // oakCask is intentionally excluded so 7-day Barrel-Aging lots stay protected!
  }

  for (const chestId of getSortedChestIds(pools.chests)) {
    storage += getSlotItemCount(pools.chests[chestId], itemId, metaFilter);
  }

  return {
    backpack,
    storage,
    total: backpack + storage,
  };
}

export function getGlobalItemCount(
  pools: StoragePoolsSnapshot,
  itemId: ItemId,
  metaFilter?: ItemStackMeta
): number {
  return getGlobalItemBreakdown(pools, itemId, metaFilter).total;
}

/**
 * Peeks best coffee lot metadata across Backpack + eligible Storage (excluding Oak Casks).
 * Matches the same priority order as `consumeGlobalItem` (Backpack first, then storage).
 */
export function peekBestGlobalCoffeeMeta(
  pools: StoragePoolsSnapshot,
  itemId: ItemId,
  metaFilter?: ItemStackMeta
): GlobalCoffeeMetaPeek {
  const allPools: Array<readonly InventorySlot[]> = [pools.backpackSlots];
  if (pools.storageContainers) {
    allPools.push(pools.storageContainers.greenStorage);
    allPools.push(pools.storageContainers.roastedPantry);
  }
  for (const chestId of getSortedChestIds(pools.chests)) {
    allPools.push(pools.chests[chestId]);
  }

  let bestGrade: CoffeeGrade = 'standard';
  let bestRank = -1;
  let bestProcess: ProcessingMethod = metaFilter?.processMethod ?? 'natural';
  let evenlyDried = false;
  let barrelAged = false;
  let exoticMicroLot = false;
  let overFermented = false;

  for (const slotArr of allPools) {
    for (const s of slotArr) {
      if (!s || s.itemId !== itemId || s.qty <= 0) continue;
      if (metaFilter?.processMethod && (s.processMethod ?? 'natural') !== metaFilter.processMethod) {
        continue;
      }
      const g = resolveCoffeeGrade(s.grade, s.quality);
      const r = GRADE_RANK[g];
      if (r > bestRank) {
        bestRank = r;
        bestGrade = g;
        bestProcess = s.processMethod ?? 'natural';
        evenlyDried = Boolean(s.evenlyDried);
        barrelAged = Boolean(s.barrelAged);
        exoticMicroLot = Boolean(s.exoticMicroLot);
        overFermented = Boolean(s.overFermented);
      }
    }
  }

  return {
    grade: bestGrade,
    processMethod: bestProcess,
    evenlyDried,
    barrelAged,
    exoticMicroLot,
    overFermented,
  };
}

/**
 * Atomically deducts `qty` of `itemId` across:
 *   1. Backpack
 *   2. Green Storage Sacks / Roasted Pantry
 *   3. Placed Farm Chests (deterministic sorted ID order)
 * Strictly protects `oakCask`. If combined stock < `qty`, returns `ok: false` with zero mutations.
 */
export function consumeGlobalItem(
  pools: StoragePoolsSnapshot,
  itemId: ItemId,
  qty: number,
  metaFilter?: ItemStackMeta
): GlobalConsumeResult {
  const nextBackpackSlots = cloneSlots(pools.backpackSlots);
  const nextChests: Record<string, InventorySlot[]> = {};
  for (const id of getSortedChestIds(pools.chests)) {
    nextChests[id] = cloneSlots(pools.chests[id]);
  }
  const nextStorageContainers = {
    greenStorage: cloneSlots(pools.storageContainers?.greenStorage),
    oakCask: cloneSlots(pools.storageContainers?.oakCask),
    roastedPantry: cloneSlots(pools.storageContainers?.roastedPantry),
  };

  if (qty <= 0) {
    return {
      ok: true,
      nextBackpackSlots,
      nextChests,
      nextStorageContainers,
      consumedFromBackpack: 0,
      consumedFromStorage: 0,
    };
  }

  const breakdown = getGlobalItemBreakdown(pools, itemId, metaFilter);
  if (breakdown.total < qty) {
    return {
      ok: false,
      nextBackpackSlots,
      nextChests,
      nextStorageContainers,
      consumedFromBackpack: 0,
      consumedFromStorage: 0,
    };
  }

  let remaining = qty;
  let consumedFromBackpack = 0;
  let consumedFromStorage = 0;

  // 1. Backpack first
  const bpAvail = getSlotItemCount(nextBackpackSlots, itemId, metaFilter);
  if (bpAvail > 0 && remaining > 0) {
    const take = Math.min(remaining, bpAvail);
    const res = removeItemFromSlots(nextBackpackSlots, itemId, take, metaFilter);
    if (res.ok) {
      for (let i = 0; i < nextBackpackSlots.length; i++) nextBackpackSlots[i] = res.slots[i];
      remaining -= take;
      consumedFromBackpack += take;
    }
  }

  // 2. Typed Green Storage Sacks
  if (remaining > 0) {
    const greenAvail = getSlotItemCount(nextStorageContainers.greenStorage, itemId, metaFilter);
    if (greenAvail > 0) {
      const take = Math.min(remaining, greenAvail);
      const res = removeItemFromSlots(nextStorageContainers.greenStorage, itemId, take, metaFilter);
      if (res.ok) {
        nextStorageContainers.greenStorage = res.slots;
        remaining -= take;
        consumedFromStorage += take;
      }
    }
  }

  // 3. Typed Roasted Pantry
  if (remaining > 0) {
    const pantryAvail = getSlotItemCount(nextStorageContainers.roastedPantry, itemId, metaFilter);
    if (pantryAvail > 0) {
      const take = Math.min(remaining, pantryAvail);
      const res = removeItemFromSlots(nextStorageContainers.roastedPantry, itemId, take, metaFilter);
      if (res.ok) {
        nextStorageContainers.roastedPantry = res.slots;
        remaining -= take;
        consumedFromStorage += take;
      }
    }
  }

  // 4. Placed Farm Chests (sorted deterministically)
  for (const chestId of getSortedChestIds(nextChests)) {
    if (remaining <= 0) break;
    const chestAvail = getSlotItemCount(nextChests[chestId], itemId, metaFilter);
    if (chestAvail > 0) {
      const take = Math.min(remaining, chestAvail);
      const res = removeItemFromSlots(nextChests[chestId], itemId, take, metaFilter);
      if (res.ok) {
        nextChests[chestId] = res.slots;
        remaining -= take;
        consumedFromStorage += take;
      }
    }
  }

  if (remaining > 0) {
    return {
      ok: false,
      nextBackpackSlots: cloneSlots(pools.backpackSlots),
      nextChests: Object.fromEntries(
        getSortedChestIds(pools.chests).map((id) => [id, cloneSlots(pools.chests[id])])
      ),
      nextStorageContainers: {
        greenStorage: cloneSlots(pools.storageContainers?.greenStorage),
        oakCask: cloneSlots(pools.storageContainers?.oakCask),
        roastedPantry: cloneSlots(pools.storageContainers?.roastedPantry),
      },
      consumedFromBackpack: 0,
      consumedFromStorage: 0,
    };
  }

  return {
    ok: true,
    nextBackpackSlots,
    nextChests,
    nextStorageContainers,
    consumedFromBackpack,
    consumedFromStorage,
  };
}

/**
 * Atomically consumes a multi-item cost bundle across Backpack + eligible Storage (no Oak Casks).
 */
export function consumeGlobalItemBundle(
  pools: StoragePoolsSnapshot,
  requirements: ReadonlyArray<{ itemId: ItemId; qty: number; metaFilter?: ItemStackMeta }>
): GlobalConsumeResult {
  // Pre-validate every requirement before mutating
  for (const req of requirements) {
    if (req.qty <= 0) continue;
    if (getGlobalItemCount(pools, req.itemId, req.metaFilter) < req.qty) {
      return {
        ok: false,
        nextBackpackSlots: cloneSlots(pools.backpackSlots),
        nextChests: Object.fromEntries(
          getSortedChestIds(pools.chests).map((id) => [id, cloneSlots(pools.chests[id])])
        ),
        nextStorageContainers: {
          greenStorage: cloneSlots(pools.storageContainers?.greenStorage),
          oakCask: cloneSlots(pools.storageContainers?.oakCask),
          roastedPantry: cloneSlots(pools.storageContainers?.roastedPantry),
        },
        consumedFromBackpack: 0,
        consumedFromStorage: 0,
      };
    }
  }

  let curPools: StoragePoolsSnapshot = {
    backpackSlots: cloneSlots(pools.backpackSlots),
    chests: Object.fromEntries(
      getSortedChestIds(pools.chests).map((id) => [id, cloneSlots(pools.chests[id])])
    ),
    storageContainers: {
      greenStorage: cloneSlots(pools.storageContainers?.greenStorage),
      oakCask: cloneSlots(pools.storageContainers?.oakCask),
      roastedPantry: cloneSlots(pools.storageContainers?.roastedPantry),
    },
  };

  let totalFromBackpack = 0;
  let totalFromStorage = 0;

  for (const req of requirements) {
    if (req.qty <= 0) continue;
    const step = consumeGlobalItem(curPools, req.itemId, req.qty, req.metaFilter);
    if (!step.ok) {
      return {
        ok: false,
        nextBackpackSlots: cloneSlots(pools.backpackSlots),
        nextChests: Object.fromEntries(
          getSortedChestIds(pools.chests).map((id) => [id, cloneSlots(pools.chests[id])])
        ),
        nextStorageContainers: {
          greenStorage: cloneSlots(pools.storageContainers?.greenStorage),
          oakCask: cloneSlots(pools.storageContainers?.oakCask),
          roastedPantry: cloneSlots(pools.storageContainers?.roastedPantry),
        },
        consumedFromBackpack: 0,
        consumedFromStorage: 0,
      };
    }
    totalFromBackpack += step.consumedFromBackpack;
    totalFromStorage += step.consumedFromStorage;
    curPools = {
      backpackSlots: step.nextBackpackSlots,
      chests: step.nextChests,
      storageContainers: step.nextStorageContainers,
    };
  }

  return {
    ok: true,
    nextBackpackSlots: curPools.backpackSlots as InventorySlot[],
    nextChests: curPools.chests as Record<string, InventorySlot[]>,
    nextStorageContainers: curPools.storageContainers as {
      greenStorage: InventorySlot[];
      oakCask: InventorySlot[];
      roastedPantry: InventorySlot[];
    },
    consumedFromBackpack: totalFromBackpack,
    consumedFromStorage: totalFromStorage,
  };
}

/** Computes exact quantity to transfer for the `1×` / `½` / `All` split toggle pill. */
export function computeSplitTransferQty(stackQty: number, mode: TransferSplitMode): number {
  const safeQty = Math.max(0, Math.floor(stackQty));
  if (safeQty <= 0) return 0;
  if (mode === 'one') return 1;
  if (mode === 'half') return Math.max(1, Math.ceil(safeQty / 2));
  return safeQty;
}

export interface QuickStackOptions {
  /** Number of leading hotbar slots to skip (e.g. 10 when Row 1 Hotbar is locked). */
  protectedPrefixCount?: number;
  /** Optional predicate restricting which itemIds the target container accepts. */
  canAcceptItem?: (itemId: ItemId) => boolean;
  /**
   * When true (for specialized Typed Storage like Green Sacks or Roasted Pantry),
   * if the container is currently empty, quick-stack still moves accepted coffee items.
   * When false (General Chests), only moves items matching an `itemId` already inside the container.
   */
  allowEmptyTypedMatch?: boolean;
}

export interface QuickStackResult {
  nextBackpack: InventorySlot[];
  nextContainer: InventorySlot[];
  movedUnits: number;
  movedStacks: number;
}

/**
 * Transfers matching Backpack stacks into the open container in one tap,
 * respecting Smart Freshness Stacking rules and never moving core tools.
 */
export function quickStackBackpackToContainer(
  backpackSlots: readonly InventorySlot[],
  containerSlots: readonly InventorySlot[],
  options?: QuickStackOptions
): QuickStackResult {
  const nextBackpack = cloneSlots(backpackSlots);
  let nextContainer = cloneSlots(containerSlots);
  const startIdx = Math.max(0, Math.min(nextBackpack.length, Math.floor(options?.protectedPrefixCount ?? 0)));

  const existingIds = new Set<ItemId>();
  for (const s of nextContainer) {
    if (s && s.qty > 0) existingIds.add(s.itemId);
  }

  const containerIsEmpty = existingIds.size === 0;
  let movedUnits = 0;
  let movedStacks = 0;

  for (let i = startIdx; i < nextBackpack.length; i++) {
    const slot = nextBackpack[i];
    if (!slot || slot.qty <= 0) continue;
    if (isToolItem(slot.itemId)) continue;
    if (options?.canAcceptItem && !options.canAcceptItem(slot.itemId)) continue;

    const matchesExisting = existingIds.has(slot.itemId);
    const matchesEmptyTyped = Boolean(options?.allowEmptyTypedMatch && containerIsEmpty);
    if (!matchesExisting && !matchesEmptyTyped) continue;

    const meta: ItemStackMeta = {
      quality: slot.quality,
      grade: slot.grade,
      ageDays: slot.ageDays,
      caskDays: slot.caskDays,
      evenlyDried: slot.evenlyDried,
      processMethod: slot.processMethod,
      barrelAged: slot.barrelAged,
      exoticMicroLot: slot.exoticMicroLot,
      overFermented: slot.overFermented,
      hermeticSealed: slot.hermeticSealed,
      vacuumLocked: slot.vacuumLocked,
      blendId: slot.blendId,
      customBlendName: slot.customBlendName,
      sensory: slot.sensory,
      tastingNotes: slot.tastingNotes,
      blendComponents: slot.blendComponents,
    };

    const added = addItemToSlots(nextContainer, slot.itemId, slot.qty, meta);
    if (added.added > 0) {
      nextContainer = added.slots;
      movedUnits += added.added;
      movedStacks += 1;
      if (added.overflow <= 0) {
        nextBackpack[i] = null;
      } else {
        nextBackpack[i] = { ...slot, qty: added.overflow };
      }
    }
  }

  return {
    nextBackpack,
    nextContainer,
    movedUnits,
    movedStacks,
  };
}

/** Formats concise combined stock text for Shop & Machine UIs (unboxed metadata). */
export function formatCombinedStockLabel(breakdown: StoragePullBreakdown, unit = ''): string {
  const suffix = unit ? ` ${unit}` : '';
  if (breakdown.storage > 0 && breakdown.backpack > 0) {
    return `${breakdown.total}${suffix} (${breakdown.backpack} Pack + ${breakdown.storage} Storage)`;
  }
  if (breakdown.storage > 0) {
    return `${breakdown.total}${suffix} (Storage)`;
  }
  return `${breakdown.total}${suffix}`;
}

export function getItemCategoryLabel(itemId: ItemId): string {
  return ITEM_REGISTRY[itemId]?.category ?? 'material';
}
