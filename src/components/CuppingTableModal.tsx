import React, { useMemo, useState } from 'react';
import {
  ITEM_REGISTRY,
  ItemStack,
  getFreshnessCategoryForItem,
  isRoastedCoffeeItem,
} from '../data/items';
import { formatProcessingMethod } from '../engine/worldConfig';
import { evaluateCuppingBlend } from '../sim/cupping';
import { describeFreshnessBadge } from '../sim/freshness';
import { useGameStore } from '../state/gameStore';
import { ItemIcon } from './ItemIcons';
import { ModalFrame } from './ModalFrame';
import { SlotShorthand } from './SlotShorthand';

export function CuppingTableModal() {
  const open = useGameStore((s) => s.cuppingModalOpen);
  const setOpen = useGameStore((s) => s.setCuppingModalOpen);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const machineTiers = useGameStore((s) => s.machineTiers);
  const craftCustomHouseBlend = useGameStore((s) => s.craftCustomHouseBlend);

  const [selectedKgBySlot, setSelectedKgBySlot] = useState<Record<number, number>>({});
  const [blendName, setBlendName] = useState('Highland Morning Blend');
  const [cuppedSample, setCuppedSample] = useState(false);

  const roastedEntries = useMemo(
    () =>
      backpackSlots
        .map((slot, idx) => ({ slot, idx }))
        .filter(
          (entry): entry is { slot: ItemStack; idx: number } =>
            entry.slot !== null &&
            entry.slot.itemId !== 'house_blend' &&
            isRoastedCoffeeItem(entry.slot.itemId)
        ),
    [backpackSlots]
  );

  const components = useMemo(() => {
    const out: Array<{ slotIndex: number; kg: number; slot: ItemStack }> = [];
    for (const { slot, idx } of roastedEntries) {
      const kg = Math.min(slot.qty, Math.max(0, selectedKgBySlot[idx] ?? 0));
      if (kg > 0) out.push({ slotIndex: idx, kg, slot });
    }
    return out;
  }, [roastedEntries, selectedKgBySlot]);

  const preview = useMemo(
    () =>
      evaluateCuppingBlend(
        backpackSlots,
        components.map((c) => ({ slotIndex: c.slotIndex, kg: c.kg }))
      ),
    [backpackSlots, components]
  );

  const hasTaintedInput = components.some(
    (c) => c.slot.grade === 'stale' || Boolean(c.slot.overFermented)
  );

  if (!open) return null;

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const adjustSlotKg = (slotIdx: number, maxQty: number, nextKg: number) => {
    const clamped = Math.max(0, Math.min(maxQty, Math.round(nextKg)));
    setCuppedSample(false);
    setSelectedKgBySlot((prev) => {
      const activeCount = Object.values(prev).filter((v) => v > 0).length;
      const wasActive = (prev[slotIdx] ?? 0) > 0;
      if (!wasActive && clamped > 0 && activeCount >= 3) {
        return prev;
      }
      return { ...prev, [slotIdx]: clamped };
    });
  };

  const canCraft =
    machineTiers.cuppingTable >= 1 &&
    components.length >= 2 &&
    components.length <= 3 &&
    preview.totalKg >= 2 &&
    blendName.trim().length > 0;

  const handleSealBlend = () => {
    if (!canCraft) return;
    const ok = craftCustomHouseBlend(
      components.map((c) => ({ slotIndex: c.slotIndex, kg: c.kg })),
      blendName.trim()
    );
    if (ok) {
      setSelectedKgBySlot({});
      setCuppedSample(false);
    }
  };

  return (
    <ModalFrame
      titleId="cupping-table-title"
      title="Cupping & Blending Table"
      subtitle="Evaluate roasted sensory notes and marry 2–3 lots into a named House Blend"
      dialogTestId="cupping-table-modal"
      maxWidthClass="max-w-3xl"
      closeLabel="Close Cupping Table"
      closeTestId="cupping-close-btn"
      onClose={() => setOpen(false)}
    >
      <div
        onPointerDown={stopProp}
        onTouchStart={stopProp}
        className="flex flex-1 flex-col gap-3.5 overflow-y-auto"
      >
        {machineTiers.cuppingTable === 0 ? (
          <div className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-6 text-center">
            <h3 className="font-display text-lg font-extrabold">Cupping Table Not Installed</h3>
            <p className="mt-1 text-xs font-bold text-[#5C4234]">
              Purchase the Cupping &amp; Blending Table in Rowan&apos;s Farm Supply (Tools &amp;
              Hardware tab) to unlock custom sensory House Blends.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[1.15fr_1fr]">
            {/* Left: Single-Origin Roasted Lot Pickers (Touch-isolated >= 44px controls) */}
            <section className="space-y-2 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-[#5C4234]">
                <span>1. Select 2–3 Roasted Lots</span>
                <span className="font-mono-num">{components.length}/3 Lots</span>
              </div>

              {roastedEntries.length === 0 ? (
                <p className="py-6 text-center text-xs font-bold text-[#7A5E49]">
                  Roast at least 2 batches of coffee first to cup and blend them here.
                </p>
              ) : (
                <div className="space-y-2">
                  {roastedEntries.map(({ slot, idx }) => {
                    const def = ITEM_REGISTRY[slot.itemId];
                    const chosenKg = selectedKgBySlot[idx] ?? 0;
                    const cat = getFreshnessCategoryForItem(slot.itemId);
                    const badge =
                      cat !== 'none'
                        ? describeFreshnessBadge(
                            cat,
                            {
                              grade: slot.grade ?? (slot.quality === 'specialty' ? 'specialty' : 'standard'),
                              ageDays: slot.ageDays ?? 0,
                              barrelAged: slot.barrelAged,
                              exoticMicroLot: slot.exoticMicroLot,
                              overFermented: slot.overFermented,
                              vacuumLocked: slot.vacuumLocked,
                            },
                            'backpack'
                          )
                        : null;

                    return (
                      <div
                        key={idx}
                        className={`rounded-xl border-2 p-2.5 ${
                          chosenKg > 0
                            ? 'border-[#C4512D] bg-[#FFF9ED]'
                            : 'border-[#2B1B17] bg-[#FBF3E2]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#2B1B17]/35 bg-[#F1E3C6]">
                              <ItemIcon itemId={slot.itemId} className="h-8 w-8" />
                              <SlotShorthand slot={slot} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-extrabold">{def.name}</div>
                              <div className="flex flex-wrap gap-1 text-[10px] font-bold text-[#5C4234]">
                                {slot.processMethod && (
                                  <span>{formatProcessingMethod(slot.processMethod)}</span>
                                )}
                                {badge && <span>· {badge.label}</span>}
                              </div>
                            </div>
                          </div>
                          <span className="font-mono-num shrink-0 text-xs font-extrabold">
                            {chosenKg}/{slot.qty} kg
                          </span>
                        </div>

                        {/* Guardrail #3: Touch-isolated >= 44px controls */}
                        <div
                          onPointerDown={stopProp}
                          onTouchStart={stopProp}
                          className="mt-2 flex items-center gap-2"
                        >
                          <button
                            type="button"
                            aria-label={`Decrease ${def.name} kg`}
                            data-testid={`cupping-dec-${idx}`}
                            onClick={() => adjustSlotKg(idx, slot.qty, chosenKg - 1)}
                            className="journal-btn flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
                          >
                            −
                          </button>
                          <input
                            type="range"
                            min={0}
                            max={slot.qty}
                            step={1}
                            value={chosenKg}
                            aria-label={`${def.name} kilograms`}
                            onPointerDown={stopProp}
                            onTouchStart={stopProp}
                            onChange={(e) => adjustSlotKg(idx, slot.qty, Number(e.target.value))}
                            className="min-h-[44px] flex-1 cursor-pointer accent-[#C4512D]"
                          />
                          <button
                            type="button"
                            aria-label={`Increase ${def.name} kg`}
                            data-testid={`cupping-inc-${idx}`}
                            onClick={() => adjustSlotKg(idx, slot.qty, chosenKg + 1)}
                            className="journal-btn flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Right: Live Sensory Evaluation & Seal Blend */}
            <section className="flex flex-col justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] p-3.5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold tracking-wide text-[#5C4234] uppercase">
                    2. Sensory Cup Profile
                  </span>
                  <span
                    data-testid="cupping-grade-badge"
                    className={`rounded-md border border-[#2B1B17] px-2 py-0.5 text-[11px] font-extrabold ${
                      preview.grade === 'specialty'
                        ? 'bg-[#F5D67B] text-[#6B4304]'
                        : preview.grade === 'fine'
                          ? 'bg-[#D6E8C8] text-[#1C5D49]'
                          : preview.grade === 'stale'
                            ? 'bg-[#F8CEC6] text-[#9A281A]'
                            : 'bg-[#E8D7B7] text-[#5C4234]'
                    }`}
                  >
                    {preview.grade === 'specialty'
                      ? '★ Specialty'
                      : preview.grade[0].toUpperCase() + preview.grade.slice(1)}
                  </span>
                </div>

                {/* 4 Sensory Bars */}
                <div className="space-y-2">
                  {(
                    [
                      ['Body', preview.sensory.body, 'bg-[#7A4A2E]'],
                      ['Acidity', preview.sensory.acidity, 'bg-[#D99B26]'],
                      ['Sweetness', preview.sensory.sweetness, 'bg-[#C4512D]'],
                      ['Aroma', preview.sensory.aroma, 'bg-[#3E8E52]'],
                    ] as const
                  ).map(([label, val, barBg]) => (
                    <div key={label} className="space-y-0.5">
                      <div className="flex justify-between text-[11px] font-extrabold">
                        <span>{label}</span>
                        <span className="font-mono-num">{val.toFixed(1)}/10</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full border border-[#2B1B17] bg-[#E8D7B7]">
                        <div
                          className={`h-full ${barBg}`}
                          style={{ width: `${Math.min(100, Math.round(val * 10))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Tasting Notes */}
                <div className="flex flex-wrap gap-1.5">
                  {preview.tastingNotes.map((note) => (
                    <span
                      key={note}
                      className="rounded-md border border-[#2B1B17]/60 bg-[#F1E3C6] px-2 py-0.5 text-[10px] font-extrabold text-[#4B362C]"
                    >
                      {note}
                    </span>
                  ))}
                </div>

                {hasTaintedInput && (
                  <div
                    data-testid="cupping-integrity-warning"
                    className="rounded-lg border border-[#A43322] bg-[#F8CEC6] px-2.5 py-1.5 text-[11px] font-extrabold text-[#8B2418]"
                  >
                    Stale or Over-Fermented lot detected — blend grade capped below ★ Specialty.
                  </div>
                )}

                {preview.hasSynergyBonus && (
                  <div className="rounded-lg border border-[#1C5D49] bg-[#D6E8C8] px-2.5 py-1.5 text-[11px] font-extrabold text-[#1C5D49]">
                    ★ Multi-Origin/Process Synergy (Elevated Aroma &amp; Sweetness)
                  </div>
                )}

                {cuppedSample && (
                  <div className="rounded-lg border border-[#2B1B17] bg-[#FAF0D1] px-2.5 py-1.5 text-[11px] font-bold text-[#5C4234]">
                    Cupping Note: {preview.totalKg} kg balanced at{' '}
                    <span className="font-mono-num font-extrabold">
                      {preview.weightedGradeScore.toFixed(2)}
                    </span>{' '}
                    grade index ({preview.tastingNotes.join(', ')}).
                  </div>
                )}

                {/* Blend Name Input */}
                <div>
                  <label
                    htmlFor="cupping-blend-name"
                    className="mb-1 block text-[11px] font-extrabold text-[#5C4234]"
                  >
                    Custom Blend Name
                  </label>
                  <input
                    id="cupping-blend-name"
                    data-testid="cupping-blend-name"
                    type="text"
                    maxLength={32}
                    value={blendName}
                    onPointerDown={stopProp}
                    onTouchStart={stopProp}
                    onChange={(e) => setBlendName(e.target.value)}
                    placeholder="e.g. Summit Reserve"
                    className="min-h-[44px] w-full rounded-xl border-2 border-[#2B1B17] bg-[#FFFDF7] px-3 py-2 text-xs font-extrabold text-[#2B1B17]"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={components.length < 2}
                  onClick={() => setCuppedSample(true)}
                  className="journal-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Cup Sample Tasting
                </button>
                <button
                  type="button"
                  disabled={!canCraft}
                  data-testid="cupping-seal-btn"
                  onClick={handleSealBlend}
                  className="terracotta-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {canCraft
                    ? `Seal ${preview.totalKg} kg Blend`
                    : 'Pick 2–3 Lots (≥2 kg) to Blend'}
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
    </ModalFrame>
  );
}
