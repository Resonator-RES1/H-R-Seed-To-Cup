import React from 'react';
import {
  ITEM_REGISTRY,
  formatItemQty,
  getUsedSlotCount,
} from '../data/items';
import { useGameStore } from '../state/gameStore';
import { BackpackIcon, ItemIcon } from './ItemIcons';

export function ChestModal() {
  const activeChestId = useGameStore((s) => s.activeChestId);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const backpackCapacity = useGameStore((s) => s.backpackCapacity);
  const chests = useGameStore((s) => s.chests);

  const setActiveChestId = useGameStore((s) => s.setActiveChestId);
  const transferBackpackToChest = useGameStore((s) => s.transferBackpackToChest);
  const transferChestToBackpack = useGameStore((s) => s.transferChestToBackpack);
  const sortBackpack = useGameStore((s) => s.sortBackpack);

  if (!activeChestId) return null;
  const chestSlots = chests[activeChestId] ?? [];
  const bagUsed = getUsedSlotCount(backpackSlots);
  const chestUsed = getUsedSlotCount(chestSlots);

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
      <div className="parchment-card flex max-h-[88vh] w-full max-w-3xl flex-col rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ItemIcon itemId="storage_chest" className="h-9 w-9 shrink-0" />
            <div>
              <h2 id="chest-modal-title" className="font-display text-2xl font-extrabold">
                Storage Chest
              </h2>
              <p className="text-xs font-bold text-[#5B4136] sm:text-sm">
                Click any item to transfer stack · Hold Shift + Click to move 1
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => sortBackpack()}
              className="parchment-btn cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
            >
              Sort Bag
            </button>
            <button
              type="button"
              aria-label="Close Storage Chest"
              data-testid="chest-close-btn"
              onClick={() => setActiveChestId(null)}
              className="parchment-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Side-by-Side Grids */}
        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-y-auto md:grid-cols-2">
          {/* Left: Backpack */}
          <section className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-sm font-extrabold">
                <BackpackIcon className="h-5 w-5" />
                Your Backpack
              </span>
              <span className="text-xs font-extrabold tabular-nums text-[#5B4136]">
                {bagUsed}/{backpackCapacity}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {backpackSlots.map((slot, idx) => {
                const def = slot ? ITEM_REGISTRY[slot.itemId] : null;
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
                        ? `Move ${def.name} (${formatItemQty(slot.itemId, slot.qty)}) to Chest`
                        : 'Empty'
                    }
                    className={`relative flex aspect-square items-center justify-center rounded-xl border-2 p-1.5 ${
                      slot
                        ? 'cursor-pointer border-[#2B1B17] bg-[#FBF1DE] hover:border-[#C4512D] hover:bg-[#FFF8EB]'
                        : 'cursor-default border-[#2B1B17]/25 bg-[#EFE2C6]/65'
                    }`}
                  >
                    {slot && def ? (
                      <>
                        <ItemIcon itemId={slot.itemId} className="h-9 w-9" />
                        {(slot.quality === 'specialty' || slot.evenlyDried) && (
                          <span className="absolute top-1 right-1 rounded border border-[#2B1B17] bg-[#E8B931] px-1 py-0.5 text-[8px] leading-none font-black text-[#2B1B17]">
                            ★
                          </span>
                        )}
                        <span className="absolute right-1 bottom-1 rounded bg-[#2B1B17] px-1.5 py-0.5 text-[10px] leading-none font-extrabold tabular-nums text-[#FBF1DE]">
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

          {/* Right: Storage Chest (16 Slots) */}
          <section className="rounded-xl border-2 border-[#2B1B17] bg-[#EFE0C1] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-sm font-extrabold">
                <ItemIcon itemId="storage_chest" className="h-5 w-5" />
                Storage Chest
              </span>
              <span
                data-testid="chest-slot-usage"
                className="text-xs font-extrabold tabular-nums text-[#5B4136]"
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
                        ? `Return ${def.name} (${formatItemQty(slot.itemId, slot.qty)}) to Backpack`
                        : 'Empty Chest Slot'
                    }
                    className={`relative flex aspect-square items-center justify-center rounded-xl border-2 p-1.5 ${
                      slot
                        ? 'cursor-pointer border-[#2B1B17] bg-[#FBF1DE] hover:border-[#1C5D49] hover:bg-[#FFF8EB]'
                        : 'cursor-default border-[#2B1B17]/25 bg-[#E4D3B2]/65'
                    }`}
                  >
                    {slot && def ? (
                      <>
                        <ItemIcon itemId={slot.itemId} className="h-9 w-9" />
                        {(slot.quality === 'specialty' || slot.evenlyDried) && (
                          <span className="absolute top-1 right-1 rounded border border-[#2B1B17] bg-[#E8B931] px-1 py-0.5 text-[8px] leading-none font-black text-[#2B1B17]">
                            ★
                          </span>
                        )}
                        <span className="absolute right-1 bottom-1 rounded bg-[#2B1B17] px-1.5 py-0.5 text-[10px] leading-none font-extrabold tabular-nums text-[#FBF1DE]">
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
