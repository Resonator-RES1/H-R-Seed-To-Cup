import React from 'react';
import { ItemStack, getFreshnessCategoryForItem } from '../data/items';
import { ProcessingMethod, formatProcessingMethod } from '../engine/worldConfig';
import { resolveCoffeeGrade } from '../sim/freshness';
import { TransferSplitMode } from '../sim/globalStorage';

const PROCESS_DOT_COLORS: Record<ProcessingMethod, { bg: string; label: string }> = {
  natural: { bg: '#C4512D', label: 'Natural Process' },
  honey: { bg: '#D99124', label: 'Honey Process' },
  washed: { bg: '#2D7FA8', label: 'Washed Process' },
  anaerobic: { bg: '#7D3C7A', label: 'Anaerobic Process' },
};

interface SlotShorthandProps {
  slot: ItemStack;
  /** Skip top-right star when caller already renders its own star or tool tier badge. */
  hideStar?: boolean;
  /** Offset top-left pip slightly when a hotbar keycap sits at top-left. */
  hasTopLeftKeycap?: boolean;
}

/**
 * Compact at-a-glance coffee shorthand overlay for Backpack, Hotbar, Chest,
 * Typed Storage, and Cupping slots:
 * - Bottom-left dot: Process method (Natural terracotta, Honey amber, Washed cerulean, Anaerobic plum)
 * - Top-right gold ★: Specialty / Exotic / Barrel-Aged / Evenly-Cured highlight
 * - Top-left micro pip: Peak Rested (gold), Hermetic/Vacuum (teal), Barrel-Aged (oak), Exotic (plum), Over-Fermented (!)
 */
export function SlotShorthand({
  slot,
  hideStar = false,
  hasTopLeftKeycap = false,
}: SlotShorthandProps) {
  const freshCat = getFreshnessCategoryForItem(slot.itemId);
  if (freshCat === 'none' && !slot.processMethod) return null;

  const grade = resolveCoffeeGrade(slot.grade, slot.quality);
  const ageDays = slot.ageDays ?? 0;
  const procSpec = slot.processMethod ? PROCESS_DOT_COLORS[slot.processMethod] : null;

  const showStar =
    !hideStar &&
    (grade === 'specialty' ||
      slot.quality === 'specialty' ||
      Boolean(slot.evenlyDried) ||
      Boolean(slot.barrelAged) ||
      Boolean(slot.exoticMicroLot));

  let pipColor: string | null = null;
  let pipTitle = '';
  let pipChar = '';

  if (slot.overFermented) {
    pipColor = '#B83226';
    pipTitle = 'Over-Fermented (-1 Grade)';
    pipChar = '!';
  } else if (slot.exoticMicroLot) {
    pipColor = '#7D3C7A';
    pipTitle = '★ Exotic Micro-Lot (+35%)';
  } else if (slot.barrelAged) {
    pipColor = '#9B6024';
    pipTitle = '★ Barrel-Aged (+30%)';
  } else if (slot.vacuumLocked || slot.hermeticSealed) {
    pipColor = '#257A67';
    pipTitle = slot.vacuumLocked ? 'Vacuum Locked Freshness' : 'Hermetic Sealed Freshness';
  } else if (freshCat === 'roasted' && ageDays >= 1 && ageDays <= 4) {
    pipColor = '#E8B931';
    pipTitle = '★ Peak Rested (+15%)';
  } else if (grade === 'stale') {
    pipColor = '#8C7762';
    pipTitle = 'Stale';
  }

  return (
    <>
      {procSpec && (
        <span
          aria-label={procSpec.label}
          title={formatProcessingMethod(slot.processMethod!)}
          style={{ backgroundColor: procSpec.bg }}
          className="pointer-events-none absolute bottom-1 left-1 h-2.5 w-2.5 rounded-full border border-[#2B1B17] shadow-[0_1px_0_rgba(43,27,23,0.45)]"
        />
      )}

      {pipColor && (
        <span
          aria-label={pipTitle}
          title={pipTitle}
          style={{ backgroundColor: pipColor }}
          className={`pointer-events-none absolute flex items-center justify-center rounded-full border border-[#2B1B17] text-[7px] leading-none font-black text-[#FFF9ED] ${
            hasTopLeftKeycap ? 'top-3 left-1' : 'top-1 left-1'
          } ${pipChar ? 'h-3 w-3' : 'h-2 w-2'}`}
        >
          {pipChar}
        </span>
      )}

      {showStar && (
        <span
          aria-label="Specialty Lot"
          title={
            slot.exoticMicroLot
              ? '★ Exotic Micro-Lot'
              : slot.barrelAged
                ? '★ Barrel-Aged'
                : grade === 'specialty' || slot.quality === 'specialty'
                  ? '★ Specialty Grade'
                  : '★ Evenly Cured'
          }
          className="pointer-events-none absolute top-0.5 right-0.5 text-[10px] leading-none font-black text-[#B87712]"
        >
          ★
        </span>
      )}
    </>
  );
}

interface TransferSplitPillProps {
  mode: TransferSplitMode;
  onChange: (mode: TransferSplitMode) => void;
}

const SPLIT_MODES: ReadonlyArray<{ id: TransferSplitMode; label: string; title: string }> = [
  { id: 'one', label: '1×', title: 'Transfer 1 item per tap' },
  { id: 'half', label: '½', title: 'Transfer half of stack per tap' },
  { id: 'all', label: 'All', title: 'Transfer entire stack per tap' },
];

export function TransferSplitPill({ mode, onChange }: TransferSplitPillProps) {
  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      role="group"
      aria-label="Transfer quantity mode"
      data-testid="transfer-split-pill"
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className="inline-flex items-center rounded-xl border-2 border-[#2B1B17] bg-[#E8D7B7] p-0.5"
    >
      {SPLIT_MODES.map((opt) => {
        const active = mode === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            data-testid={`split-mode-${opt.id}`}
            aria-pressed={active}
            title={opt.title}
            onClick={() => onChange(opt.id)}
            className={`min-h-[42px] min-w-[42px] cursor-pointer rounded-lg px-2.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
              active
                ? 'bg-[#C4512D] text-[#FFF9ED]'
                : 'text-[#2B1B17] hover:bg-[#F5E8CE]'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
