import React from 'react';
import {
  ITEM_REGISTRY,
  formatItemQty,
  getToolKindForItem,
  getUsedSlotCount,
  isToolItem,
} from '../data/items';
import { HOTBAR_SLOTS } from '../engine/worldConfig';
import { useGameStore } from '../state/gameStore';
import { BackpackIcon, ItemIcon } from './ItemIcons';

export function ChestModal() {
  const activeChestId = useGameStore((s) => s.activeChestId);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const backpackCapacity = useGameStore((s) => s.backpackCapacity);
  const inventory = useGameStore((s) => s.inventory);
  const chests = useGameStore((s) => s.chests);

  const setActiveChestId = useGameStore((s) => s.setActiveChestId);
  const transferBackpackToChest = useGameStore((s) => s.transferBackpackToChest);
  const transferChestToBackpack = useGameStore((s) => s.transferChestToBackpack);
  const sortBackpack = useGameStore((s) => s.sortBackpack);

  if (!activeChestId) return null;
  const chestSlots = chests[activeChestId] ?? [];
  const bagUsed = getUsedSlotCount(backpackSlots);
  const chestUsed = getUsedSlotCount(chestSlots);
  const isCopperCan = inventory.upgrades.copperWateringCan;

  const row1Slots = backpackSlots.slice(0, HOTBAR_SLOTS);
  const row2Slots = backpackSlots.slice(HOTBAR_SLOTS, HOTBAR_SLOTS * 2);

  const renderBagSlot = (slot: (typeof backpackSlots)[number], idx: number) => {
    const def = slot ? ITEM_REGISTRY[slot.itemId] : null;
    const isTool = slot !== null && isToolItem(slot.itemId);
    const toolKind = getToolKindForItem(slot?.itemId);
    const displayName =
      def && toolKind === 'watering_can' && isCopperCan ? 'Copper Watering Can' : def?.name;

    return (
      <button
        key={idx}
        type="button"
        disabled={!slot}
        data-testid={slot ? `chest-bag-item-${slot.itemId}` : `chest-bag-slot-${idx}`}
        onClick={(e) => {
          if (!slot) return;
          transferBackpackToChest(activeChestId, idx, e.shiftKey ? 1 : undefined);
        }}
        title={
          slot && def
            ? isTool
              ? `${displayName} — Core tools stay in your Field Pack`
              : `Move ${displayName} (${formatItemQty(slot.itemId, slot.qty)}) to Chest`
            : 'Empty'
        }
        className={`relative flex aspect-square items-center justify-center rounded-xl border-2 p-1 ${
          slot
            ? isTool
              ? 'cursor-not-allowed border-[#2B1B17]/45 bg-[#E7D8BA] opacity-75'
              : 'cursor-pointer border-[#2B1B17] bg-[#FBF3E2] hover:border-[#C4512D] hover:bg-[#FFF9ED]'
            : 'cursor-default border-[#2B1B17]/25 bg-[#EFE2C6]/65'
        }`}
      >
        {slot && def ? (
          <>
            <ItemIcon itemId={slot.itemId} copperCan={isCopperCan} className="h-8 w-8" />
            {isTool && (
              <span
                aria-label="Protected Core Tool"
                className="absolute top-0.5 right-0.5 rounded bg-[#5B3A29] px-1 text-[7px] leading-tight font-extrabold text-[#FBF3E2]"
              >
                TOOL
              </span>
            )}
            {(slot.quality === 'specialty' || slot.evenlyDried) && (
              <span className="absolute top-0.5 right-0.5 text-[9px] leading-none font-black text-[#B87712]">
                ★
              </span>
            )}
            {!isTool && (
              <span className="font-mono-num absolute right-0.5 bottom-0.5 rounded bg-[#2B1B17] px-1 py-0.5 text-[9px] leading-none font-bold text-[#FBF3E2]">
                {def.unit === 'kg' ? `${slot.qty}kg` : slot.qty}
              </span>
            )}
          </>
        ) : (
          <span className="text-[10px] text-[#8B7661]/45">·</span>
        )}
      </button>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="chest-modal-title"
      data-testid="chest-modal"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setActiveChestId(null);
        }
      }}
    >
      <div className="journal-sheet flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ItemIcon itemId="storage_chest" className="h-9 w-9 shrink-0" />
            <div>
              <h2 id="chest-modal-title" className="font-display text-2xl font-extrabold">
                Storage Chest
              </h2>
              <p className="text-xs font-bold text-[#5C4234] sm:text-sm">
                Click any item to transfer stack · Shift + Click moves 1 · Core tools stay in pack
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => sortBackpack()}
              className="journal-btn cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
            >
              Sort Pack
            </button>
            <button
              type="button"
              aria-label="Close Storage Chest"
              data-testid="chest-close-btn"
              onClick={() => setActiveChestId(null)}
              className="journal-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Side-by-Side Grids */}
        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
          {/* Left: Field Pack */}
          <section className="rounded-xl border-2 border-[#2B1B17] bg-[#F1E3C6] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-display flex items-center gap-1.5 text-sm font-extrabold">
                <BackpackIcon className="h-5 w-5" />
                Field Pack
              </span>
              <span className="font-mono-num text-xs font-bold text-[#5C4234]">
                {bagUsed}/{backpackCapacity}
              </span>
            </div>

            <div className="space-y-2.5">
              <div>
                <div className="mb-1 text-[10px] font-extrabold tracking-wide text-[#5C4234] uppercase">
                  Row I · Hotbar
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {row1Slots.map((slot, idx) => renderBagSlot(slot, idx))}
                </div>
              </div>

              {row2Slots.length > 0 && (
                <div>
                  <div className="mb-1 text-[10px] font-extrabold tracking-wide text-[#5C4234] uppercase">
                    Row II · Pack Extension
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {row2Slots.map((slot, idx) => renderBagSlot(slot, HOTBAR_SLOTS + idx))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right: Storage Chest (16 Slots) */}
          <section className="rounded-xl border-2 border-[#2B1B17] bg-[#EAE0C6] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="font-display flex items-center gap-1.5 text-sm font-extrabold">
                <ItemIcon itemId="storage_chest" className="h-5 w-5" />
                Storage Chest
              </span>
              <span
                data-testid="chest-slot-usage"
                className="font-mono-num text-xs font-bold text-[#5C4234]"
              >
                {chestUsed}/{chestSlots.length}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {chestSlots.map((slot, idx) => {
                const def = slot ? ITEM_REGISTRY[slot.itemId] : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!slot}
                    data-testid={slot ? `chest-stored-item-${slot.itemId}` : `chest-slot-${idx}`}
                    onClick={(e) => {
                      if (!slot) return;
                      transferChestToBackpack(activeChestId, idx, e.shiftKey ? 1 : undefined);
                    }}
                    title={
                      slot && def
                        ? `Return ${def.name} (${formatItemQty(slot.itemId, slot.qty)}) to Field Pack`
                        : 'Empty Chest Slot'
                    }
                    className={`relative flex aspect-square items-center justify-center rounded-xl border-2 p-1.5 ${
                      slot
                        ? 'cursor-pointer border-[#2B1B17] bg-[#FBF3E2] hover:border-[#255C46] hover:bg-[#FFF9ED]'
                        : 'cursor-default border-[#2B1B17]/25 bg-[#DFD1B1]/65'
                    }`}
                  >
                    {slot && def ? (
                      <>
                        <ItemIcon itemId={slot.itemId} className="h-9 w-9" />
                        {(slot.quality === 'specialty' || slot.evenlyDried) && (
                          <span className="absolute top-0.5 right-0.5 text-[9px] leading-none font-black text-[#B87712]">
                            ★
                          </span>
                        )}
                        <span className="font-mono-num absolute right-1 bottom-1 rounded bg-[#2B1B17] px-1.5 py-0.5 text-[10px] leading-none font-bold text-[#FBF3E2]">
                          {def.unit === 'kg' ? `${slot.qty}kg` : slot.qty}
                        </span>
                      </>
                    ) : (
                      <span className="text-[10px] text-[#8B7661]/45">·</span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
