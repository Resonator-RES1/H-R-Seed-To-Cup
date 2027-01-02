import React from 'react';
import {
  ITEM_REGISTRY,
  ItemStack,
  getFreshnessCategoryForItem,
  isGreenBeanItem,
  isRoastedCoffeeItem,
} from '../data/items';
import { formatProcessingMethod } from '../engine/worldConfig';
import { OAK_CASK_AGING_DAYS, describeFreshnessBadge } from '../sim/freshness';
import { computeSplitTransferQty } from '../sim/globalStorage';
import { useGameStore } from '../state/gameStore';
import { ItemIcon } from './ItemIcons';
import { ModalFrame } from './ModalFrame';
import { SlotShorthand, TransferSplitPill } from './SlotShorthand';

export function TypedStorageModal() {
  const activeKey = useGameStore((s) => s.activeTypedStorage);
  const setActiveKey = useGameStore((s) => s.setActiveTypedStorage);
  const storageTiers = useGameStore((s) => s.storageTiers);
  const storageContainers = useGameStore((s) => s.storageContainers);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const transferSplitMode = useGameStore((s) => s.transferSplitMode);
  const transferTypedStorage = useGameStore((s) => s.transferTypedStorage);
  const quickStackTypedStorage = useGameStore((s) => s.quickStackTypedStorage);
  const sortTypedStorage = useGameStore((s) => s.sortTypedStorage);
  const setTransferSplitMode = useGameStore((s) => s.setTransferSplitMode);

  if (!activeKey) return null;

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const containerSlots = storageContainers[activeKey] ?? [];
  const meta =
    activeKey === 'greenStorage'
      ? {
          title: storageTiers.greenStorage >= 2 ? 'Hermetic GrainPro Drums' : 'Burlap Green Sacks',
          subtitle:
            storageTiers.greenStorage >= 2
              ? 'Airtight seal locks Green Bean freshness indefinitely (zero seasonal drift).'
              : 'Stores Green Beans cleanly (14-day stability before slow seasonal drift).',
          filterHint: 'Green Beans only',
          accepts: (slot: ItemStack) => isGreenBeanItem(slot.itemId),
          medium:
            storageTiers.greenStorage >= 2
              ? ('hermetic_drum' as const)
              : ('burlap_sack' as const),
        }
      : activeKey === 'oakCask'
        ? {
            title: 'Oak Aging Cask Rack',
            subtitle: `Ages Green Beans for ${OAK_CASK_AGING_DAYS} days for ★ Barrel-Aged (+30%) · Protected from Global Auto-Pull.`,
            filterHint: 'Green Beans only',
            accepts: (slot: ItemStack) => isGreenBeanItem(slot.itemId),
            medium: 'oak_cask' as const,
          }
        : {
            title:
              storageTiers.roastedPantry >= 3
                ? 'Vacuum Canister Pantry'
                : storageTiers.roastedPantry === 2
                  ? 'Valve Tin Pantry'
                  : 'Kraft Bag Pantry',
            subtitle:
              storageTiers.roastedPantry >= 3
                ? 'Locks Peak Rested roasted coffee indefinitely — zero aroma fade.'
                : storageTiers.roastedPantry === 2
                  ? 'Extends Peak Rested roasted window to 14 days via one-way degas valves.'
                  : 'Standard Kraft pantry shelf (Peak Rested Days 1–4, then fades every 4 days).',
            filterHint: 'Roasted Coffee & House Blends only',
            accepts: (slot: ItemStack) => isRoastedCoffeeItem(slot.itemId),
            medium:
              storageTiers.roastedPantry >= 3
                ? ('vacuum_canister' as const)
                : storageTiers.roastedPantry === 2
                  ? ('valve_tin' as const)
                  : ('kraft_bag' as const),
          };

  const renderSlotRow = (
    slot: ItemStack,
    idx: number,
    direction: 'toContainer' | 'toBackpack',
    medium: typeof meta.medium | 'backpack'
  ) => {
    const def = ITEM_REGISTRY[slot.itemId];
    const cat = getFreshnessCategoryForItem(slot.itemId);
    const badge =
      cat !== 'none'
        ? describeFreshnessBadge(
            cat,
            {
              grade: slot.grade ?? (slot.quality === 'specialty' ? 'specialty' : 'standard'),
              ageDays: slot.ageDays ?? 0,
              barrelAged: slot.barrelAged,
              caskDays: slot.caskDays,
              exoticMicroLot: slot.exoticMicroLot,
              overFermented: slot.overFermented,
              hermeticSealed: slot.hermeticSealed,
              vacuumLocked: slot.vacuumLocked,
            },
            medium
          )
        : null;

    const caskPct =
      activeKey === 'oakCask' && direction === 'toBackpack'
        ? Math.min(100, Math.round(((slot.caskDays ?? 0) / OAK_CASK_AGING_DAYS) * 100))
        : null;

    return (
      <button
        key={`${direction}-${idx}`}
        type="button"
        data-testid={`typed-storage-${direction}-${idx}`}
        onClick={(e) => {
          const qty = computeSplitTransferQty(slot.qty, e.shiftKey ? 'one' : transferSplitMode);
          transferTypedStorage(
            activeKey,
            direction === 'toContainer' ? 'deposit' : 'withdraw',
            idx,
            qty
          );
        }}
        className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] px-3 py-2 text-left transition-colors hover:bg-[#FFF9ED]"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#2B1B17]/35 bg-[#F1E3C6]">
            <ItemIcon itemId={slot.itemId} className="h-8 w-8" />
            <SlotShorthand slot={slot} />
          </div>
          <div className="min-w-0">
            <div className="truncate text-xs font-extrabold text-[#2B1B17]">
              {slot.customBlendName ? `★ ${slot.customBlendName}` : def.name}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold text-[#5C4234]">
              {slot.processMethod && <span>{formatProcessingMethod(slot.processMethod)}</span>}
              {slot.processMethod && badge && <span aria-hidden="true">·</span>}
              {badge && (
                <span
                  className={`font-mono-num font-extrabold ${
                    badge.tone === 'gold' || badge.tone === 'oak'
                      ? 'text-[#7D5308]'
                      : badge.tone === 'sage' || badge.tone === 'teal'
                        ? 'text-[#1C5D49]'
                        : badge.tone === 'coral' || badge.tone === 'plum'
                          ? 'text-[#9A281A]'
                          : 'text-[#5C4234]'
                  }`}
                >
                  {badge.label}
                </span>
              )}
            </div>
            {caskPct !== null && !slot.barrelAged && (
              <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full border border-[#2B1B17] bg-[#E5D5B5]">
                <div className="h-full bg-[#B7722B]" style={{ width: `${caskPct}%` }} />
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className="font-mono-num rounded bg-[#2B1B17] px-1.5 py-0.5 text-[11px] font-extrabold text-[#FBF3E2]">
            {slot.qty} kg
          </span>
          <span className="text-xs font-extrabold text-[#C4512D]">
            {direction === 'toContainer' ? '→' : '←'}
          </span>
        </div>
      </button>
    );
  };

  const eligiblePackEntries = backpackSlots
    .map((slot, idx) => ({ slot, idx }))
    .filter((entry): entry is { slot: ItemStack; idx: number } =>
      entry.slot !== null && meta.accepts(entry.slot)
    );

  const storedEntries = containerSlots
    .map((slot, idx) => ({ slot, idx }))
    .filter((entry): entry is { slot: ItemStack; idx: number } => entry.slot !== null);

  return (
    <ModalFrame
      titleId="typed-storage-title"
      title={meta.title}
      subtitle={meta.subtitle}
      dialogTestId="typed-storage-modal"
      maxWidthClass="max-w-3xl"
      closeLabel="Close Storage"
      closeTestId="typed-storage-close-btn"
      onClose={() => setActiveKey(null)}
      headerRight={
        <span className="font-mono-num rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] px-2.5 py-1 text-xs font-extrabold text-[#2B1B17]">
          {storedEntries.length}/{containerSlots.length} Slots
        </span>
      }
    >
      {/* Split Transfer & Quick-Stack / Auto-Sort Toolbar */}
      <div
        onPointerDown={stopProp}
        onTouchStart={stopProp}
        className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#D7C2A0] pb-2.5"
      >
        <TransferSplitPill mode={transferSplitMode} onChange={setTransferSplitMode} />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="typed-storage-quick-stack-btn"
            onClick={() => quickStackTypedStorage(activeKey)}
            className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
          >
            Quick-Stack
          </button>
          <button
            type="button"
            data-testid="typed-storage-sort-btn"
            onClick={() => sortTypedStorage(activeKey)}
            className="journal-btn min-h-[42px] cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
          >
            Auto-Sort
          </button>
        </div>
      </div>

      <div
        onPointerDown={stopProp}
        onTouchStart={stopProp}
        className="grid flex-1 grid-cols-1 gap-3.5 overflow-y-auto md:grid-cols-2"
      >
        {/* Left: Backpack eligible coffee lots */}
        <section className="flex flex-col rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-[#5C4234]">
            <span>Field Pack ({meta.filterHint})</span>
            <span className="text-[10px]">Tap to Store →</span>
          </div>
          <div className="space-y-2">
            {eligiblePackEntries.length === 0 ? (
              <p className="py-6 text-center text-xs font-bold text-[#7A5E49]">
                No eligible coffee lots in your Field Pack.
              </p>
            ) : (
              eligiblePackEntries.map(({ slot, idx }) =>
                renderSlotRow(slot, idx, 'toContainer', 'backpack')
              )
            )}
          </div>
        </section>

        {/* Right: Container slots */}
        <section className="flex flex-col rounded-xl border-2 border-[#2B1B17] bg-[#EFE2C6] p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-[#5C4234]">
            <span>Stored Inside ({storedEntries.length}/{containerSlots.length})</span>
            <span className="text-[10px]">← Tap to Retrieve</span>
          </div>
          <div className="space-y-2">
            {storedEntries.length === 0 ? (
              <p className="py-6 text-center text-xs font-bold text-[#7A5E49]">
                Empty — tap a coffee lot on the left to store it here.
              </p>
            ) : (
              storedEntries.map(({ slot, idx }) =>
                renderSlotRow(slot, idx, 'toBackpack', meta.medium)
              )
            )}
          </div>
        </section>
      </div>
    </ModalFrame>
  );
}
