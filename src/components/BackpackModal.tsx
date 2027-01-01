import React, { useState } from 'react';
import {
  CRAFTING_RECIPES,
  ITEM_REGISTRY,
  ItemId,
  formatItemQty,
  getSlotItemCount,
  getUsedSlotCount,
} from '../data/items';
import { BACKPACK_LARGE_CAPACITY, UPGRADE_COSTS } from '../engine/worldConfig';
import { useGameStore } from '../state/gameStore';
import { BackpackIcon, ItemIcon } from './ItemIcons';

export function BackpackModal() {
  const backpackCapacity = useGameStore((s) => s.backpackCapacity);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const backpackTab = useGameStore((s) => s.backpackTab);
  const setBackpackModalOpen = useGameStore((s) => s.setBackpackModalOpen);
  const setBackpackTab = useGameStore((s) => s.setBackpackTab);
  const sortBackpack = useGameStore((s) => s.sortBackpack);
  const craftRecipe = useGameStore((s) => s.craftRecipe);
  const enterPlacementMode = useGameStore((s) => s.enterPlacementMode);

  const [hoveredSlotIdx, setHoveredSlotIdx] = useState<number | null>(null);
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(() => {
    const first = backpackSlots.findIndex((s) => s !== null);
    return first >= 0 ? first : null;
  });

  const usedSlots = getUsedSlotCount(backpackSlots);
  const woodCount = getSlotItemCount(backpackSlots, 'wood');
  const stoneCount = getSlotItemCount(backpackSlots, 'stone');
  const fiberCount = getSlotItemCount(backpackSlots, 'fiber');

  const inspectIdx = hoveredSlotIdx ?? selectedSlotIdx;
  const inspectedSlot =
    inspectIdx !== null && inspectIdx < backpackSlots.length ? backpackSlots[inspectIdx] : null;
  const inspectedItem = inspectedSlot ? ITEM_REGISTRY[inspectedSlot.itemId] : null;

  const handleSlotClick = (idx: number) => {
    const slot = backpackSlots[idx];
    setSelectedSlotIdx(idx);
    if (!slot) return;
    const def = ITEM_REGISTRY[slot.itemId];
    if (def.placeable) {
      enterPlacementMode(slot.itemId);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backpack-modal-title"
      data-testid="backpack-modal"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setBackpackModalOpen(false);
        }
      }}
    >
      <div className="parchment-card flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BackpackIcon className="h-8 w-8 shrink-0" />
            <div>
              <h2 id="backpack-modal-title" className="font-display text-2xl font-extrabold">
                Backpack &amp; Crafting
              </h2>
              <p className="text-xs font-bold text-[#5B4136] sm:text-sm">
                <span data-testid="backpack-slot-usage" className="tabular-nums">
                  {usedSlots}/{backpackCapacity} Slots Used
                </span>{' '}
                · Click a crafted placeable to place on your farm
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {backpackTab === 'backpack' && (
              <button
                type="button"
                data-testid="backpack-sort-btn"
                onClick={() => sortBackpack()}
                className="parchment-btn cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
              >
                Auto-Sort
              </button>
            )}
            <button
              type="button"
              aria-label="Close Backpack"
              data-testid="backpack-close-btn"
              onClick={() => setBackpackModalOpen(false)}
              className="parchment-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Two-Tab Navigation */}
        <div
          role="tablist"
          aria-label="Backpack and Crafting Tabs"
          className="mt-4 grid grid-cols-2 gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#EBD9B7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={backpackTab === 'backpack'}
            data-testid="tab-backpack"
            onClick={() => setBackpackTab('backpack')}
            className={`cursor-pointer rounded-lg py-2 text-sm font-extrabold ${
              backpackTab === 'backpack'
                ? 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FBF1DE]'
                : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
            }`}
          >
            ★ BACKPACK ({usedSlots}/{backpackCapacity})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={backpackTab === 'crafting'}
            data-testid="tab-crafting"
            onClick={() => setBackpackTab('crafting')}
            className={`cursor-pointer rounded-lg py-2 text-sm font-extrabold ${
              backpackTab === 'crafting'
                ? 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FBF1DE]'
                : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
            }`}
          >
            CRAFTING ({CRAFTING_RECIPES.length})
          </button>
        </div>

        {/* Tab Body */}
        <div className="mt-4 flex-1 overflow-y-auto pr-0.5">
          {backpackTab === 'backpack' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_242px]">
              {/* Left: 4-Column Slot Grid */}
              <div>
                <div
                  data-testid="backpack-grid"
                  className="grid grid-cols-4 gap-2"
                >
                  {backpackSlots.map((slot, idx) => {
                    const def = slot ? ITEM_REGISTRY[slot.itemId] : null;
                    const isSelected = inspectIdx === idx && slot !== null;
                    const isPlaceable = Boolean(def?.placeable);

                    return (
                      <button
                        key={idx}
                        type="button"
                        data-testid={slot ? `backpack-item-${slot.itemId}` : `backpack-slot-${idx}`}
                        onMouseEnter={() => setHoveredSlotIdx(idx)}
                        onMouseLeave={() => setHoveredSlotIdx(null)}
                        onClick={() => handleSlotClick(idx)}
                        title={
                          def && slot
                            ? `${def.name} (${formatItemQty(slot.itemId, slot.qty)})${
                                isPlaceable ? ' — Click to Place on Farm' : ''
                              }`
                            : 'Empty Slot'
                        }
                        className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 p-1.5 transition-colors ${
                          slot
                            ? isSelected
                              ? 'border-[#C4512D] bg-[#FFF8EB] shadow-[0_2px_0_#C4512D]'
                              : 'border-[#2B1B17] bg-[#F5E8CE] hover:bg-[#FFF8EB]'
                            : 'border-[#2B1B17]/30 bg-[#EFE2C6]/65 hover:border-[#2B1B17]/50'
                        }`}
                      >
                        {slot && def ? (
                          <>
                            <ItemIcon itemId={slot.itemId} className="h-10 w-10 sm:h-11 sm:w-11" />
                            <span className="absolute right-1 bottom-1 rounded bg-[#2B1B17] px-1.5 py-0.5 text-[10px] leading-none font-extrabold tabular-nums text-[#FBF1DE]">
                              {def.unit === 'kg' ? `${slot.qty}kg` : slot.qty}
                            </span>
                            {(slot.quality === 'specialty' || slot.evenlyDried) && (
                              <span
                                data-testid={`backpack-star-${slot.itemId}`}
                                title={
                                  slot.quality === 'specialty'
                                    ? '★ Specialty Grade (+40% Value · +2 Rep)'
                                    : '★ Evenly Cured (+8% Roaster Sweet-Spot)'
                                }
                                className="absolute top-1 right-1 rounded border border-[#2B1B17] bg-[#E8B931] px-1 py-0.5 text-[9px] leading-none font-black text-[#2B1B17]"
                              >
                                ★
                              </span>
                            )}
                            {isPlaceable && (
                              <span className="absolute top-1 left-1 rounded bg-[#1C5D49] px-1 py-0.5 text-[8px] leading-none font-extrabold text-[#FBF1DE]">
                                PLACE
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[10px] font-bold text-[#8B7661]/55">·</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Locked Expansion Preview when still at 12 slots */}
                {backpackCapacity < BACKPACK_LARGE_CAPACITY && (
                  <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border-2 border-dashed border-[#2B1B17]/40 bg-[#EFE2C6]/75 px-3 py-2 text-xs font-bold text-[#5B4136]">
                    <span>+12 Locked Slots</span>
                    <span className="text-right font-extrabold text-[#8B3A22]">
                      Large Backpack ({UPGRADE_COSTS.largeBackpack}c) in City Supply
                    </span>
                  </div>
                )}
              </div>

              {/* Right: Hover / Selected Tooltip Card */}
              <aside
                aria-label="Item Details"
                className="flex flex-col justify-between rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5"
              >
                {inspectedSlot && inspectedItem ? (
                  <div>
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#2B1B17] bg-[#FBF1DE]">
                        <ItemIcon itemId={inspectedSlot.itemId} className="h-9 w-9" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[10px] font-extrabold tracking-wider text-[#6E4730] uppercase">
                          {inspectedItem.category}
                        </div>
                        <h3 className="font-display text-sm leading-tight font-extrabold text-[#2B1B17] sm:text-base">
                          {inspectedItem.name}
                        </h3>
                      </div>
                    </div>

                    <div className="my-2.5 h-[1.5px] w-full bg-[#D9C5A3]" />

                    <p className="text-xs leading-relaxed font-semibold text-[#4B362C]">
                      {inspectedItem.description}
                    </p>

                    <div className="mt-3 space-y-1 rounded-lg border border-[#2B1B17]/25 bg-[#FBF1DE] px-2.5 py-2 text-xs font-bold">
                      <div className="flex justify-between">
                        <span className="text-[#5B4136]">In Stack</span>
                        <span className="tabular-nums text-[#2B1B17]">
                          {formatItemQty(inspectedSlot.itemId, inspectedSlot.qty)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#5B4136]">Est. Value</span>
                        <span className="tabular-nums text-[#2B1B17]">
                          {inspectedItem.sellValue}c / {inspectedItem.unit === 'kg' ? 'kg' : 'ea'}
                        </span>
                      </div>
                      {inspectedSlot.quality === 'specialty' && (
                        <div className="flex items-start justify-between gap-2">
                          <span className="shrink-0 text-[#7D5308]">Grade</span>
                          <span className="text-right font-extrabold text-[#8E650C]">
                            ★ Specialty (+40% · +2 Rep)
                          </span>
                        </div>
                      )}
                      {inspectedSlot.evenlyDried && (
                        <div className="flex items-start justify-between gap-2">
                          <span className="shrink-0 text-[#7D5308]">Curing</span>
                          <span className="text-right font-extrabold text-[#8E650C]">
                            ★ Evenly Cured (+8%)
                          </span>
                        </div>
                      )}
                      {inspectedItem.placeable && (
                        <div className="flex justify-between">
                          <span className="text-[#5B4136]">Footprint</span>
                          <span className="tabular-nums text-[#1C5D49]">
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
                      Clear logs, boulders, and weeds to gather crafting materials.
                    </p>
                  </div>
                )}

                <div className="mt-3 border-t border-[#D9C5A3] pt-2 text-[11px] font-bold text-[#6E4730]">
                  [I] or [Tab] Toggle · [Esc] Close
                </div>
              </aside>
            </div>
          ) : (
            /* CRAFTING TAB */
            <div className="space-y-3">
              {/* Live Material Strip */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-2.5 text-xs font-extrabold">
                <div className="flex items-center justify-between rounded-lg bg-[#FBF1DE] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <ItemIcon itemId="wood" className="h-5 w-5" />
                    Wood
                  </span>
                  <span data-testid="craft-mat-wood" className="tabular-nums">
                    {woodCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FBF1DE] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <ItemIcon itemId="stone" className="h-5 w-5" />
                    Stone
                  </span>
                  <span data-testid="craft-mat-stone" className="tabular-nums">
                    {stoneCount}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-[#FBF1DE] px-2.5 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <ItemIcon itemId="fiber" className="h-5 w-5" />
                    Fiber
                  </span>
                  <span data-testid="craft-mat-fiber" className="tabular-nums">
                    {fiberCount}
                  </span>
                </div>
              </div>

              {/* Recipe List */}
              {CRAFTING_RECIPES.map((recipe) => {
                const outputDef = ITEM_REGISTRY[recipe.outputItemId];
                const ownedQty = getSlotItemCount(backpackSlots, recipe.outputItemId);
                const canAfford = recipe.ingredients.every(
                  (ing) => getSlotItemCount(backpackSlots, ing.itemId) >= ing.qty
                );

                return (
                  <article
                    key={recipe.id}
                    data-testid={`recipe-card-${recipe.id}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl border-2 border-[#2B1B17] bg-[#FBF1DE]">
                        <ItemIcon itemId={recipe.outputItemId} className="h-10 w-10" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                            {recipe.name}
                          </h3>
                          {outputDef.placeable && (
                            <span className="rounded-md border border-[#2B1B17] bg-[#FBF1DE] px-1.5 py-0.5 text-[10px] font-extrabold text-[#5B4136]">
                              {outputDef.placeable.width}×{outputDef.placeable.height}
                            </span>
                          )}
                          {ownedQty > 0 && (
                            <span className="rounded-md border border-[#2B1B17] bg-[#D6E8C8] px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums text-[#1C5D49]">
                              In Bag: {ownedQty}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-[#5B4136]">
                          {recipe.subtitle}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {recipe.ingredients.map((ing) => {
                            const have = getSlotItemCount(backpackSlots, ing.itemId);
                            const ok = have >= ing.qty;
                            const ingDef = ITEM_REGISTRY[ing.itemId];
                            return (
                              <span
                                key={ing.itemId}
                                className={`inline-flex items-center gap-1 rounded-lg border border-[#2B1B17] px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${
                                  ok
                                    ? 'bg-[#E5F2D9] text-[#1C5D49]'
                                    : 'bg-[#FBE2DC] text-[#8B3A22]'
                                }`}
                              >
                                <ItemIcon itemId={ing.itemId} className="h-3.5 w-3.5" />
                                {ingDef.shortName}: {have}/{ing.qty}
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
                          className="parchment-btn cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap"
                        >
                          Place Now
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
