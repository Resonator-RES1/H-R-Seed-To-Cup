import React, { useState } from 'react';
import {
  CRAFTING_RECIPES,
  ITEM_REGISTRY,
  formatItemQty,
  getFreshnessCategoryForItem,
  getSlotItemCount,
  getToolKindForItem,
  getUsedSlotCount,
  isRoastedCoffeeItem,
  isToolItem,
} from '../data/items';
import { HAND_TOOL_SPECS } from '../data/hardwareTiers';
import {
  BACKPACK_BASE_CAPACITY,
  BACKPACK_LARGE_CAPACITY,
  HOTBAR_SLOTS,
  UPGRADE_COSTS,
  formatProcessingMethod,
} from '../engine/worldConfig';
import {
  describeFreshnessBadge,
  formatCoffeeGrade,
  resolveCoffeeGrade,
} from '../sim/freshness';
import { getGlobalItemBreakdown } from '../sim/globalStorage';
import { canDismissActiveModal, useGameStore } from '../state/gameStore';
import { BackpackIcon, ItemIcon } from './ItemIcons';
import { SlotShorthand } from './SlotShorthand';

const HOTBAR_KEYCAPS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export function BackpackModal() {
  const backpackCapacity = useGameStore((s) => s.backpackCapacity);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const backpackTab = useGameStore((s) => s.backpackTab);
  const activeHotbarRow = useGameStore((s) => s.activeHotbarRow);
  const activeHotbarCol = useGameStore((s) => s.activeHotbarCol);
  const lockHotbarOnSort = useGameStore((s) => s.lockHotbarOnSort);
  const inventory = useGameStore((s) => s.inventory);
  const toolTiers = useGameStore((s) => s.toolTiers);
  const chests = useGameStore((s) => s.chests);
  const storageContainers = useGameStore((s) => s.storageContainers);

  const setBackpackModalOpen = useGameStore((s) => s.setBackpackModalOpen);
  const setBackpackTab = useGameStore((s) => s.setBackpackTab);
  const sortBackpack = useGameStore((s) => s.sortBackpack);
  const toggleLockHotbarOnSort = useGameStore((s) => s.toggleLockHotbarOnSort);
  const swapBackpackSlots = useGameStore((s) => s.swapBackpackSlots);
  const splitBackpackSlot = useGameStore((s) => s.splitBackpackSlot);
  const craftRecipe = useGameStore((s) => s.craftRecipe);
  const craftHouseBlend = useGameStore((s) => s.craftHouseBlend);
  const enterPlacementMode = useGameStore((s) => s.enterPlacementMode);

  const [hoveredSlotIdx, setHoveredSlotIdx] = useState<number | null>(null);
  const [heldSlotIdx, setHeldSlotIdx] = useState<number | null>(null);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(() => {
    const first = backpackSlots.findIndex((s) => s !== null);
    return first >= 0 ? first : null;
  });

  const pools = { backpackSlots, chests, storageContainers };
  const isCopperCan = toolTiers.wateringCan >= 2 || inventory.upgrades.copperWateringCan;
  const usedSlots = getUsedSlotCount(backpackSlots);
  const woodStock = getGlobalItemBreakdown(pools, 'wood');
  const stoneStock = getGlobalItemBreakdown(pools, 'stone');
  const fiberStock = getGlobalItemBreakdown(pools, 'fiber');
  const oreStock = getGlobalItemBreakdown(pools, 'highland_ore');
  const woodCount = woodStock.total;
  const stoneCount = stoneStock.total;
  const fiberCount = fiberStock.total;
  const oreCount = oreStock.total;
  const singleOriginRoastedKg = backpackSlots.reduce((sum, s) => {
    if (!s || s.itemId === 'house_blend' || !isRoastedCoffeeItem(s.itemId)) return sum;
    return sum + s.qty;
  }, 0);
  const houseBlendCount = getSlotItemCount(backpackSlots, 'house_blend');

  const getToolTierInfo = (toolKind: ReturnType<typeof getToolKindForItem>) => {
    if (!toolKind || toolKind === 'pickaxe') return null;
    const key =
      toolKind === 'watering_can'
        ? 'wateringCan'
        : toolKind === 'harvest_basket'
          ? 'basket'
          : toolKind;
    const tier = toolTiers[key];
    const spec = HAND_TOOL_SPECS[key].find((s) => s.tier === tier);
    return { tier, spec };
  };

  const inspectIdx = heldSlotIdx ?? hoveredSlotIdx ?? selectedSlotIdx;
  const inspectedSlot =
    inspectIdx !== null && inspectIdx < backpackSlots.length ? backpackSlots[inspectIdx] : null;
  const inspectedItem = inspectedSlot ? ITEM_REGISTRY[inspectedSlot.itemId] : null;
  const inspectedToolKind = getToolKindForItem(inspectedSlot?.itemId);

  const row1Slots = backpackSlots.slice(0, HOTBAR_SLOTS);
  const row2Slots = backpackSlots.slice(HOTBAR_SLOTS, HOTBAR_SLOTS * 2);
  const activeGlobalIdx = activeHotbarRow * HOTBAR_SLOTS + activeHotbarCol;

  const handleSlotClick = (idx: number) => {
    setSelectedSlotIdx(idx);
    if (heldSlotIdx === null) {
      if (backpackSlots[idx] !== null) {
        setHeldSlotIdx(idx);
      }
      return;
    }
    if (heldSlotIdx === idx) {
      setHeldSlotIdx(null);
      return;
    }
    swapBackpackSlots(heldSlotIdx, idx);
    setHeldSlotIdx(null);
    setSelectedSlotIdx(idx);
  };

  const handleSlotDoubleClick = (idx: number) => {
    const slot = backpackSlots[idx];
    if (!slot) return;
    const def = ITEM_REGISTRY[slot.itemId];
    if (def.placeable) {
      setHeldSlotIdx(null);
      enterPlacementMode(slot.itemId);
    }
  };

  const handleSlotRightClick = (e: React.MouseEvent, idx: number) => {
    e.preventDefault();
    const slot = backpackSlots[idx];
    if (!slot || isToolItem(slot.itemId) || slot.qty < 2) return;
    setHeldSlotIdx(null);
    splitBackpackSlot(idx);
    setSelectedSlotIdx(idx);
  };

  const renderSlotButton = (slot: (typeof backpackSlots)[number], idx: number, rowIndex: number) => {
    const def = slot ? ITEM_REGISTRY[slot.itemId] : null;
    const toolKind = getToolKindForItem(slot?.itemId);
    const isHeld = heldSlotIdx === idx;
    const isSelected = inspectIdx === idx && slot !== null;
    const isEquipped = activeGlobalIdx === idx;
    const isPlaceable = Boolean(def?.placeable);
    const keycap = rowIndex === 0 ? HOTBAR_KEYCAPS[idx] : null;

    const toolTierInfo = getToolTierInfo(toolKind);
    const displayName =
      slot?.customBlendName ?? toolTierInfo?.spec?.name ?? def?.name;

    return (
      <button
        key={idx}
        type="button"
        data-testid={slot ? `backpack-item-${slot.itemId}` : `backpack-slot-${idx}`}
        onMouseEnter={() => setHoveredSlotIdx(idx)}
        onMouseLeave={() => setHoveredSlotIdx(null)}
        onClick={() => handleSlotClick(idx)}
        onDoubleClick={() => handleSlotDoubleClick(idx)}
        onContextMenu={(e) => handleSlotRightClick(e, idx)}
        title={
          def && slot
            ? `${displayName}${!toolKind ? ` (${formatItemQty(slot.itemId, slot.qty)})` : ''} — Click Pick/Swap${
                !toolKind && slot.qty >= 2 ? ' · Right-Click Split' : ''
              }${isPlaceable ? ' · Double-Click Place' : ''}`
            : heldSlotIdx !== null
              ? 'Click to move held item here'
              : 'Empty Slot'
        }
        className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 p-1 transition-colors ${
          isHeld
            ? 'border-dashed border-[#C4512D] bg-[#FFF2DC] ring-2 ring-[#D9A441]'
            : slot
              ? isSelected
                ? 'border-[#C4512D] bg-[#FFF9ED] shadow-[0_2px_0_#C4512D]'
                : isEquipped
                  ? 'border-[#D9A441] bg-[#FFF9ED] ring-1 ring-[#2B1B17]'
                  : 'border-[#2B1B17] bg-[#F1E3C6] hover:bg-[#FFF9ED]'
              : heldSlotIdx !== null
                ? 'border-dashed border-[#8E5B3A] bg-[#EFE0C1]/85 hover:bg-[#F8ECDA]'
                : 'border-[#2B1B17]/30 bg-[#E8D8B9]/65 hover:border-[#2B1B17]/55'
        }`}
      >
        {keycap && (
          <span
            className={`font-mono-num absolute top-0.5 left-1 text-[8px] leading-none font-bold ${
              isEquipped ? 'text-[#C4512D]' : 'text-[#6A4E3B]'
            }`}
          >
            {keycap}
          </span>
        )}

        {isEquipped && !keycap && (
          <span
            title="Active Hotbar Slot"
            className="absolute top-1 left-1 h-1.5 w-1.5 rounded-full bg-[#C4512D]"
          />
        )}

        {slot && def ? (
          <>
            <ItemIcon
              itemId={slot.itemId}
              copperCan={isCopperCan}
              className="h-8 w-8 sm:h-9 sm:w-9"
            />
            {!toolKind && (
              <span className="font-mono-num absolute right-0.5 bottom-0.5 rounded bg-[#2B1B17] px-1 py-0.5 text-[9px] leading-none font-bold text-[#FBF3E2]">
                {def.unit === 'kg' ? `${slot.qty}kg` : slot.qty}
              </span>
            )}
            {toolTierInfo && toolTierInfo.tier >= 2 && (
              <span className="font-mono-num absolute top-0.5 right-0.5 rounded bg-[#2B1B17] px-0.5 text-[7px] leading-tight font-bold text-[#F5C16C]">
                T{toolTierInfo.tier}
              </span>
            )}
            <SlotShorthand
              slot={slot}
              hideStar={true}
              hasTopLeftKeycap={Boolean(keycap)}
            />
            {(slot.quality === 'specialty' ||
              slot.grade === 'specialty' ||
              slot.evenlyDried ||
              slot.barrelAged ||
              slot.exoticMicroLot) && (
              <span
                data-testid={`backpack-star-${slot.itemId}`}
                title={
                  slot.exoticMicroLot
                    ? '★ Exotic Micro-Lot (+35%)'
                    : slot.barrelAged
                      ? '★ Barrel-Aged (+30%)'
                      : slot.grade === 'specialty' || slot.quality === 'specialty'
                        ? '★ Specialty Grade (+40% Value · +2 Rep)'
                        : '★ Evenly Cured (+8% Roaster Sweet-Spot)'
                }
                className="absolute top-0.5 right-0.5 text-[10px] leading-none font-black text-[#B87712]"
              >
                ★
              </span>
            )}
            {isPlaceable && (
              <span className="absolute bottom-0.5 left-0.5 rounded bg-[#255C46] px-1 text-[7px] leading-tight font-extrabold text-[#FBF3E2]">
                PL
              </span>
            )}
          </>
        ) : (
          <span className="text-[10px] font-bold text-[#8B7661]/55">·</span>
        )}
      </button>
    );
  };

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backpack-modal-title"
      data-testid="backpack-modal"
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          canDismissActiveModal(useGameStore.getState().modalOpenedAtMs)
        ) {
          setBackpackModalOpen(false);
        }
      }}
    >
      <div
        onPointerDown={stopProp}
        onTouchStart={stopProp}
        className="journal-sheet flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl p-5 text-[#2B1B17] sm:p-6"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BackpackIcon className="h-8 w-8 shrink-0" />
            <div>
              <h2 id="backpack-modal-title" className="font-display text-2xl font-extrabold">
                Field Journal &amp; Satchel
              </h2>
              <p className="text-xs font-bold text-[#5C4234] sm:text-sm">
                <span data-testid="backpack-slot-usage" className="font-mono-num">
                  {usedSlots}/{backpackCapacity} Slots Used
                </span>{' '}
                · Click to pick &amp; swap · Right-click to split stack
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {backpackTab === 'backpack' && (
              <>
                <button
                  type="button"
                  data-testid="backpack-lock-hotbar-btn"
                  aria-pressed={lockHotbarOnSort}
                  onClick={() => toggleLockHotbarOnSort()}
                  title="Keep Row I (Hotbar) tools and layout untouched when using Auto-Sort"
                  className={`cursor-pointer rounded-xl border-2 border-[#2B1B17] px-2.5 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                    lockHotbarOnSort
                      ? 'bg-[#255C46] text-[#FBF3E2]'
                      : 'bg-[#F1E3C6] text-[#5C4234] hover:bg-[#FFF9ED]'
                  }`}
                >
                  {lockHotbarOnSort ? 'Row I Protected' : 'Sort All Rows'}
                </button>
                <button
                  type="button"
                  data-testid="backpack-sort-btn"
                  onClick={() => {
                    setHeldSlotIdx(null);
                    sortBackpack();
                  }}
                  className="journal-btn cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
                >
                  Auto-Sort
                </button>
              </>
            )}
            <button
              type="button"
              aria-label="Close Field Journal"
              data-testid="backpack-close-btn"
              onClick={() => setBackpackModalOpen(false)}
              className="journal-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Two-Tab Navigation */}
        <div
          role="tablist"
          aria-label="Field Pack and Crafting Tabs"
          className="mt-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#E8D7B7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={backpackTab === 'backpack'}
            data-testid="tab-backpack"
            onClick={() => {
              setHeldSlotIdx(null);
              setBackpackTab('backpack');
            }}
            className={`cursor-pointer rounded-lg py-2 text-sm font-extrabold ${
              backpackTab === 'backpack'
                ? 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FBF3E2]'
                : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
            }`}
          >
            FIELD PACK ({usedSlots}/{backpackCapacity})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={backpackTab === 'crafting'}
            data-testid="tab-crafting"
            onClick={() => {
              setHeldSlotIdx(null);
              setBackpackTab('crafting');
            }}
            className={`cursor-pointer rounded-lg py-2 text-sm font-extrabold ${
              backpackTab === 'crafting'
                ? 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FBF3E2]'
                : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
            }`}
          >
            WORKBENCH CRAFTING ({CRAFTING_RECIPES.length + 1})
          </button>
        </div>

        {/* Tab Body */}
        <div className="mt-4 flex-1 overflow-y-auto pr-0.5">
          {backpackTab === 'backpack' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_248px]">
              {/* Left: Unified 10-Column Row Grid */}
              <div data-testid="backpack-grid" className="space-y-3">
                {/* Row I — Primary Hotbar */}
                <section className="rounded-xl border-2 border-[#2B1B17] bg-[#E8D5B3]/60 p-2.5">
                  <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold">
                    <span className="font-display flex items-center gap-1.5 text-sm text-[#2B1B17]">
                      Row I · Active Hotbar
                      {activeHotbarRow === 0 && (
                        <span className="text-[10px] font-bold text-[#255C46]">· Equipped Row</span>
                      )}
                    </span>
                    <span className="font-mono-num text-[10px] font-bold text-[#5C4234]">
                      Keys 1–9, 0
                    </span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                    {row1Slots.map((slot, col) => renderSlotButton(slot, col, 0))}
                  </div>
                </section>

                {/* Row II — Pack Extension */}
                {backpackCapacity >= BACKPACK_LARGE_CAPACITY ? (
                  <section className="rounded-xl border-2 border-[#2B1B17] bg-[#EFE2C6]/80 p-2.5">
                    <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold">
                      <span className="font-display flex items-center gap-1.5 text-sm text-[#2B1B17]">
                        Row II · Pack Extension
                        {activeHotbarRow === 1 && (
                          <span className="text-[10px] font-bold text-[#255C46]">
                            · Equipped Row
                          </span>
                        )}
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-[#5C4234]">
                        Press Tab to Swap Row
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                      {row2Slots.map((slot, col) =>
                        renderSlotButton(slot, HOTBAR_SLOTS + col, 1)
                      )}
                    </div>
                  </section>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-dashed border-[#2B1B17]/40 bg-[#EFE2C6]/75 px-3.5 py-2.5 text-xs font-bold text-[#5C4234]">
                    <span>
                      +{BACKPACK_LARGE_CAPACITY - BACKPACK_BASE_CAPACITY} Locked Slots (Row II · Tab
                      Row-Cycling)
                    </span>
                    <span className="font-mono-num text-right font-extrabold text-[#8B3A22]">
                      Large Backpack ({UPGRADE_COSTS.largeBackpack}c) in City Supply
                    </span>
                  </div>
                )}

                {heldSlotIdx !== null && (
                  <div className="flex items-center justify-between rounded-xl border-2 border-[#C4512D] bg-[#FFF4E0] px-3 py-1.5 text-xs font-extrabold text-[#8B3A22]">
                    <span>
                      Moving slot #{heldSlotIdx + 1} — click any target slot to swap or stack.
                    </span>
                    <button
                      type="button"
                      onClick={() => setHeldSlotIdx(null)}
                      className="cursor-pointer underline hover:text-[#2B1B17]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Right: Hover / Selected Field Notes Card */}
              <aside
                aria-label="Item Details"
                className="flex flex-col justify-between rounded-xl border-2 border-[#2B1B17] bg-[#F1E3C6] p-3.5"
              >
                {inspectedSlot && inspectedItem ? (
                  <div>
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2]">
                        <ItemIcon
                          itemId={inspectedSlot.itemId}
                          copperCan={isCopperCan}
                          className="h-9 w-9"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold tracking-wider text-[#6E4730] uppercase">
                          {inspectedItem.category}
                        </div>
                        <h3 className="font-display text-sm leading-tight font-extrabold text-[#2B1B17] sm:text-base">
                          {inspectedSlot.customBlendName ??
                            getToolTierInfo(inspectedToolKind)?.spec?.name ??
                            inspectedItem.name}
                        </h3>
                      </div>
                    </div>

                    <div className="journal-divider my-2.5" />

                    <p className="text-xs leading-relaxed font-semibold text-[#4B362C]">
                      {getToolTierInfo(inspectedToolKind)?.spec?.summary ?? inspectedItem.description}
                    </p>

                    <div className="mt-3 space-y-1 rounded-lg border border-[#2B1B17]/25 bg-[#FBF3E2] px-2.5 py-2 text-xs font-bold">
                      {!inspectedToolKind && (
                        <>
                          <div className="flex justify-between">
                            <span className="text-[#5C4234]">In Stack</span>
                            <span className="font-mono-num text-[#2B1B17]">
                              {formatItemQty(inspectedSlot.itemId, inspectedSlot.qty)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[#5C4234]">Est. Value</span>
                            <span className="font-mono-num text-[#2B1B17]">
                              {inspectedItem.sellValue}c /{' '}
                              {inspectedItem.unit === 'kg' ? 'kg' : 'ea'}
                            </span>
                          </div>
                        </>
                      )}
                      {inspectedToolKind && (
                        <div className="flex justify-between">
                          <span className="text-[#5C4234]">Gear Tier</span>
                          <span className="text-[#255C46]">
                            {getToolTierInfo(inspectedToolKind)?.spec?.shortName ?? 'Core Farm Tool'}
                          </span>
                        </div>
                      )}
                      {(() => {
                        const freshCat = getFreshnessCategoryForItem(inspectedSlot.itemId);
                        if (freshCat === 'none') return null;
                        const grade = resolveCoffeeGrade(inspectedSlot.grade, inspectedSlot.quality);
                        const freshBadge = describeFreshnessBadge(
                          freshCat,
                          {
                            grade,
                            ageDays: inspectedSlot.ageDays ?? 0,
                            caskDays: inspectedSlot.caskDays ?? 0,
                            barrelAged: inspectedSlot.barrelAged,
                            exoticMicroLot: inspectedSlot.exoticMicroLot,
                            overFermented: inspectedSlot.overFermented,
                            hermeticSealed: inspectedSlot.hermeticSealed,
                            vacuumLocked: inspectedSlot.vacuumLocked,
                          },
                          'backpack'
                        );
                        return (
                          <>
                            <div className="flex items-start justify-between gap-2">
                              <span className="shrink-0 text-[#5C4234]">Grade</span>
                              <span
                                data-testid="backpack-inspect-grade"
                                className={`text-right font-extrabold ${
                                  grade === 'specialty'
                                    ? 'text-[#8E650C]'
                                    : grade === 'stale'
                                      ? 'text-[#8B3A22]'
                                      : 'text-[#255C46]'
                                }`}
                              >
                                {formatCoffeeGrade(grade)}
                              </span>
                            </div>
                            {freshBadge && (
                              <div className="flex items-start justify-between gap-2">
                                <span className="shrink-0 text-[#5C4234]">Freshness</span>
                                <span
                                  data-testid="backpack-inspect-freshness"
                                  className="font-mono-num text-right font-extrabold text-[#2B1B17]"
                                >
                                  {freshBadge.label}
                                </span>
                              </div>
                            )}
                          </>
                        );
                      })()}
                      {inspectedSlot.processMethod && (
                        <div className="flex justify-between">
                          <span className="text-[#5C4234]">Process</span>
                          <span className="font-extrabold text-[#255C46]">
                            {formatProcessingMethod(inspectedSlot.processMethod)}
                          </span>
                        </div>
                      )}
                      {inspectedSlot.barrelAged && (
                        <div className="flex justify-between">
                          <span className="text-[#7D5308]">Cask Tag</span>
                          <span className="font-extrabold text-[#8E650C]">
                            ★ Barrel-Aged (+30%)
                          </span>
                        </div>
                      )}
                      {inspectedSlot.exoticMicroLot && (
                        <div className="flex justify-between">
                          <span className="text-[#6E345A]">Ferment</span>
                          <span className="font-extrabold text-[#6E345A]">
                            ★ Exotic Micro-Lot (+35%)
                          </span>
                        </div>
                      )}
                      {inspectedSlot.overFermented && (
                        <div className="flex justify-between">
                          <span className="text-[#8B3A22]">Warning</span>
                          <span className="font-extrabold text-[#8B3A22]">Over-Fermented</span>
                        </div>
                      )}
                      {inspectedSlot.evenlyDried && (
                        <div className="flex items-start justify-between gap-2">
                          <span className="shrink-0 text-[#7D5308]">Curing</span>
                          <span className="text-right font-extrabold text-[#8E650C]">
                            ★ Evenly Cured (+{toolTiers.rake >= 2 ? 12 : 8}%)
                          </span>
                        </div>
                      )}
                      {inspectedItem.placeable && (
                        <div className="flex justify-between">
                          <span className="text-[#5C4234]">Footprint</span>
                          <span className="font-mono-num text-[#255C46]">
                            {inspectedItem.placeable.width}×{inspectedItem.placeable.height}{' '}
                            {inspectedItem.placeable.walkable ? 'Walkable' : 'Solid'}
                          </span>
                        </div>
                      )}
                    </div>

                    {inspectedItem.placeable && (
                      <button
                        type="button"
                        data-testid={`place-btn-${inspectedSlot.itemId}`}
                        onClick={() => enterPlacementMode(inspectedSlot.itemId)}
                        className="terracotta-btn mt-3 w-full cursor-pointer rounded-xl py-2 text-xs font-extrabold"
                      >
                        Place on Farm
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center py-6 text-center text-xs font-bold text-[#6E4730]">
                    <p>Hover or click any slot to inspect details.</p>
                    <p className="mt-1.5 text-[11px] font-semibold">
                      Move tools or seeds anywhere in Row I or Row II.
                    </p>
                  </div>
                )}

                <div className="mt-3 border-t border-[#D9C5A3] pt-2 text-[11px] font-bold text-[#6E4730]">
                  Click Pick/Swap · Right-Click Split · [I]/[B] Close
                </div>
              </aside>
            </div>
          ) : (
            /* CRAFTING TAB */
            <div className="space-y-3">
              {/* Live Material Strip */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#F1E3C6] p-2.5 text-xs font-extrabold sm:grid-cols-4">
                <div className="flex items-center justify-between rounded-lg bg-[#FBF3E2] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <ItemIcon itemId="wood" className="h-5 w-5" />
                    Wood
                  </span>
                  <span data-testid="craft-mat-wood" className="font-mono-num">
                    {woodCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FBF3E2] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <ItemIcon itemId="stone" className="h-5 w-5" />
                    Stone
                  </span>
                  <span data-testid="craft-mat-stone" className="font-mono-num">
                    {stoneCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FBF3E2] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <ItemIcon itemId="highland_ore" className="h-5 w-5" />
                    Ore
                  </span>
                  <span data-testid="craft-mat-ore" className="font-mono-num">
                    {oreCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FBF3E2] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <ItemIcon itemId="fiber" className="h-5 w-5" />
                    Fiber
                  </span>
                  <span data-testid="craft-mat-fiber" className="font-mono-num">
                    {fiberCount}
                  </span>
                </div>
              </div>

              {/* Recipe List */}
              {CRAFTING_RECIPES.map((recipe) => {
                const outputDef = ITEM_REGISTRY[recipe.outputItemId];
                const ownedQty = getSlotItemCount(backpackSlots, recipe.outputItemId);
                const canAfford = recipe.ingredients.every(
                  (ing) => getGlobalItemBreakdown(pools, ing.itemId).total >= ing.qty
                );

                return (
                  <article
                    key={recipe.id}
                    data-testid={`recipe-card-${recipe.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F1E3C6] p-3.5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2]">
                        <ItemIcon itemId={recipe.outputItemId} className="h-10 w-10" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                            {recipe.name}
                          </h3>
                          {outputDef.placeable && (
                            <span className="font-mono-num text-[11px] font-bold text-[#5C4234]">
                              {outputDef.placeable.width}×{outputDef.placeable.height}
                            </span>
                          )}
                          {ownedQty > 0 && (
                            <span className="font-mono-num text-[11px] font-extrabold text-[#255C46]">
                              · In Pack: {ownedQty}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-[#5C4234]">
                          {recipe.subtitle}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-extrabold">
                          {recipe.ingredients.map((ing) => {
                            const breakdown = getGlobalItemBreakdown(pools, ing.itemId);
                            const have = breakdown.total;
                            const ok = have >= ing.qty;
                            const ingDef = ITEM_REGISTRY[ing.itemId];
                            return (
                              <span
                                key={ing.itemId}
                                className={`font-mono-num inline-flex items-center gap-1 ${
                                  ok ? 'text-[#255C46]' : 'text-[#A03B24]'
                                }`}
                              >
                                <ItemIcon itemId={ing.itemId} className="h-4 w-4" />
                                {ingDef.shortName} {have}/{ing.qty}
                                {breakdown.storage > 0 ? ' (Pack + Chest)' : ''}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <button
                        type="button"
                        disabled={!canAfford}
                        data-testid={`craft-btn-${recipe.id}`}
                        onClick={() => craftRecipe(recipe.id)}
                        className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                      >
                        CRAFT
                      </button>
                      {ownedQty > 0 && (
                        <button
                          type="button"
                          data-testid={`craft-place-btn-${recipe.id}`}
                          onClick={() => enterPlacementMode(recipe.outputItemId)}
                          className="journal-btn cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap"
                        >
                          Place Now
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {/* Modular Artisan Coffee Blending Recipe: Highland House Blend (2 kg) */}
              <article
                data-testid="recipe-card-house_blend"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#FAF0D1] p-3.5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2]">
                    <ItemIcon itemId="house_blend" className="h-10 w-10" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                        Highland House Blend (2 kg)
                      </h3>
                      {houseBlendCount > 0 && (
                        <span className="font-mono-num text-[11px] font-extrabold text-[#255C46]">
                          · In Pack: {houseBlendCount} kg
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-semibold text-[#5C4234]">
                      Marry any 2 kg of roasted coffee into a balanced house blend loved by Gideon
                      and Tamsin in Highland Village.
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-extrabold">
                      <span
                        className={`font-mono-num inline-flex items-center gap-1 ${
                          singleOriginRoastedKg >= 2 ? 'text-[#255C46]' : 'text-[#A03B24]'
                        }`}
                      >
                        <ItemIcon itemId="roast_medium" className="h-4 w-4" />
                        Any Roasted Coffee {singleOriginRoastedKg}/2 kg
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={singleOriginRoastedKg < 2}
                  data-testid="craft-btn-house_blend"
                  onClick={() => craftHouseBlend()}
                  className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                >
                  BLEND
                </button>
              </article>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
