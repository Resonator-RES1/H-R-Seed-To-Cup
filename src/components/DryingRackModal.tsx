import React, { useEffect, useState } from 'react';
import {
  getCherryItemId,
  getFermentedItemId,
  getPulpedItemId,
  getWashedItemId,
} from '../data/items';
import { getDryingDurationDays } from '../engine/simulation';
import {
  DRYING_RACK_CAPACITY,
  DryingInputKind,
  LARGE_DRYING_RACK_CAPACITY,
  RAKE_ENERGY_COST,
  REPUTATION_TIER_2_MIN,
  VARIETAL_CONFIG,
  VarietalId,
  formatProcessingMethod,
} from '../engine/worldConfig';
import { getGlobalItemBreakdown } from '../sim/globalStorage';
import { canDismissActiveModal, useGameStore } from '../state/gameStore';
import { ItemIcon } from './ItemIcons';
import { WeatherIcon } from './ToolIcons';

function DryingTrayIllustration({
  mode,
  varietal,
  evenlyDried,
}: {
  mode: 'drying' | 'ready';
  varietal: VarietalId;
  evenlyDried: boolean;
}) {
  const cherryFill =
    varietal === 'geisha' ? '#F2C9D0' : varietal === 'bourbon' ? '#E8B931' : '#D63C2B';
  const cherryHi =
    varietal === 'geisha' ? '#FFF7F9' : varietal === 'bourbon' ? '#FFF1A6' : '#F48A78';
  const beanFill =
    varietal === 'geisha' ? '#C7D2B3' : varietal === 'bourbon' ? '#D6C472' : '#B5BE86';

  const dots: Array<[number, number]> = [
    [54, 48], [72, 46], [90, 48], [108, 46], [126, 48], [144, 46], [162, 48], [180, 47], [198, 48],
    [48, 60], [66, 58], [84, 60], [102, 59], [120, 60], [138, 59], [156, 60], [174, 58], [192, 60], [206, 58],
    [56, 72], [74, 71], [92, 72], [110, 71], [128, 72], [146, 71], [164, 72], [182, 71], [200, 72],
  ];

  return (
    <svg
      viewBox="0 0 260 112"
      className="mx-auto h-28 w-full max-w-[260px]"
      aria-hidden="true"
    >
      {/* Legs */}
      <rect x="34" y="76" width="10" height="28" rx="3" fill="#8C5934" stroke="#2B1B17" strokeWidth="2.5" />
      <rect x="216" y="76" width="10" height="28" rx="3" fill="#8C5934" stroke="#2B1B17" strokeWidth="2.5" />
      <rect x="52" y="84" width="156" height="7" rx="2" fill="#744828" stroke="#2B1B17" strokeWidth="2" />

      {/* Cedar Frame */}
      <rect
        x="22"
        y="28"
        width="216"
        height="58"
        rx="8"
        fill="#B67E4C"
        stroke="#2B1B17"
        strokeWidth="3"
      />
      {/* Woven Mesh Bed */}
      <rect
        x="34"
        y="36"
        width="192"
        height="42"
        rx="4"
        fill="#DFD1B5"
        stroke="#2B1B17"
        strokeWidth="2.2"
      />
      {/* Mesh lines */}
      <path
        d="M58 36 V78 M82 36 V78 M106 36 V78 M130 36 V78 M154 36 V78 M178 36 V78 M202 36 V78 M34 50 H226 M34 64 H226"
        stroke="#A49276"
        strokeWidth="1.2"
        opacity="0.7"
      />

      {/* Cherries or Cured Green Beans */}
      {dots.map(([cx, cy], idx) =>
        mode === 'drying' ? (
          <g key={idx}>
            <circle cx={cx} cy={cy} r="6.2" fill={cherryFill} stroke="#2B1B17" strokeWidth="1.6" />
            <circle cx={cx - 1.8} cy={cy - 1.8} r="1.6" fill={cherryHi} />
          </g>
        ) : (
          <g key={idx} transform={`rotate(${(idx % 3) * 18 - 18} ${cx} ${cy})`}>
            <ellipse cx={cx} cy={cy} rx="6.4" ry="4.4" fill={beanFill} stroke="#2B1B17" strokeWidth="1.5" />
            <path d={`M${cx - 3.5} ${cy} Q${cx} ${cy + 1.4} ${cx + 3.5} ${cy}`} stroke="#495334" strokeWidth="1" fill="none" />
          </g>
        )
      )}

      {/* Golden shimmer stars if evenly cured / ready */}
      {(evenlyDried || mode === 'ready') && (
        <g>
          <path
            d="M44 16 L46.5 21 L52 22.5 L46.5 24.5 L44 29.5 L41.5 24.5 L36 22.5 L41.5 21 Z"
            fill="#E8B931"
            stroke="#2B1B17"
            strokeWidth="1.3"
          />
          <path
            d="M214 14 L216 18 L220.5 19.2 L216 20.8 L214 25 L212 20.8 L207.5 19.2 L212 18 Z"
            fill="#E8B931"
            stroke="#2B1B17"
            strokeWidth="1.3"
          />
        </g>
      )}
    </svg>
  );
}

const VARIETAL_CARDS: ReadonlyArray<{
  id: VarietalId;
  title: string;
  subtitle: string;
  accentBg: string;
  badgeText: string;
}> = [
  {
    id: 'arabica',
    title: 'Arabica Cherries',
    subtitle: 'Standard 1.0× value',
    accentBg: 'bg-[#F8E7D2]',
    badgeText: 'Red',
  },
  {
    id: 'bourbon',
    title: 'Yellow Bourbon',
    subtitle: 'Specialty 1.6× value',
    accentBg: 'bg-[#FAF0D1]',
    badgeText: '★ 1.6×',
  },
  {
    id: 'geisha',
    title: 'Geisha Cherries',
    subtitle: 'Ultra-Premium 2.2×',
    accentBg: 'bg-[#F9E7EC]',
    badgeText: '✦ 2.2×',
  },
];

export function DryingRackModal() {
  const activeDryingRackId = useGameStore((s) => s.activeDryingRackId);
  const mainRack = useGameStore((s) => s.dryingRack);
  const extraRacks = useGameStore((s) => s.extraDryingRacks);
  const inventory = useGameStore((s) => s.inventory);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const chests = useGameStore((s) => s.chests);
  const storageContainers = useGameStore((s) => s.storageContainers);
  const machineTiers = useGameStore((s) => s.machineTiers);
  const toolTiers = useGameStore((s) => s.toolTiers);
  const weather = useGameStore((s) => s.weather);
  const season = useGameStore((s) => s.season);
  const energy = useGameStore((s) => s.energy);
  const reputation = useGameStore((s) => s.reputation);

  const setActiveDryingRackId = useGameStore((s) => s.setActiveDryingRackId);
  const loadDryingRack = useGameStore((s) => s.loadDryingRack);
  const rakeDryingRack = useGameStore((s) => s.rakeDryingRack);
  const collectDryingRack = useGameStore((s) => s.collectDryingRack);

  const rackId = activeDryingRackId ?? 'main';
  const rack = rackId === 'main' ? mainRack : extraRacks[rackId] ?? null;

  const isMain = rackId === 'main';
  const capacity = inventory.upgrades.largeDryingRack
    ? LARGE_DRYING_RACK_CAPACITY
    : DRYING_RACK_CAPACITY;

  const [inputKind, setInputKind] = useState<DryingInputKind>('cherries');

  const itemGetterForInput = (v: VarietalId) =>
    inputKind === 'pulped'
      ? getPulpedItemId(v)
      : inputKind === 'washed'
        ? getWashedItemId(v)
        : inputKind === 'fermented'
          ? getFermentedItemId(v)
          : getCherryItemId(v);

  const pools = { backpackSlots, chests, storageContainers };
  const breakdownByVarietal = {
    arabica: getGlobalItemBreakdown(pools, itemGetterForInput('arabica')),
    bourbon: getGlobalItemBreakdown(pools, itemGetterForInput('bourbon')),
    geisha: getGlobalItemBreakdown(pools, itemGetterForInput('geisha')),
  };
  const stockByVarietal: Record<VarietalId, number> = {
    arabica: breakdownByVarietal.arabica.total,
    bourbon: breakdownByVarietal.bourbon.total,
    geisha: breakdownByVarietal.geisha.total,
  };

  const [selectedVarietal, setSelectedVarietal] = useState<VarietalId>(() => {
    if (inventory.geishaCherriesKg > 0) return 'geisha';
    if (inventory.bourbonCherriesKg > 0) return 'bourbon';
    return 'arabica';
  });

  const hasStoredForSelected = breakdownByVarietal[selectedVarietal]?.storage > 0;
  const availableForSelected = stockByVarietal[selectedVarietal];
  const maxLoadable = Math.min(capacity, availableForSelected);
  const [selectedBatch, setSelectedBatch] = useState<number>(() => Math.max(1, maxLoadable));

  // Keep selectedBatch clamped when switching varietal, inputKind, or stock changes
  useEffect(() => {
    setSelectedBatch(maxLoadable > 0 ? maxLoadable : 0);
  }, [selectedVarietal, inputKind, maxLoadable]);

  if (!activeDryingRackId || !rack) return null;

  const isSheltered = inventory.upgrades.coveredDryingShed || machineTiers.dryingBed >= 2;
  const rainPaused = weather === 'rainy' && !isSheltered;
  const expectedDays = getDryingDurationDays(season, weather);
  const isSummerFast = season === 'summer' && weather === 'sunny';
  const rakeBonusPct = toolTiers.rake >= 2 ? 12 : 8;

  const isReadyToCollect = rack.status === 'ready';
  const weatherStatus = isReadyToCollect
    ? { label: 'Ready to Collect', classes: 'bg-[#D6E8C8] text-[#1C5D49]' }
    : rainPaused
      ? { label: 'Paused · Rainy', classes: 'bg-[#C7DFEE] text-[#1D4E72]' }
      : machineTiers.dryingBed >= 3
        ? { label: 'T3 Solar Tunnel · -25% Cure', classes: 'bg-[#F8DC88] text-[#2B1B17]' }
        : isSheltered && weather === 'rainy'
          ? { label: 'Sheltered · Rain-Proof', classes: 'bg-[#D6E8C8] text-[#1C5D49]' }
          : isSummerFast
            ? { label: 'Summer Sun · 1-Day Cure!', classes: 'bg-[#F8DC88] text-[#2B1B17]' }
            : { label: 'Sun-Drying Active', classes: 'bg-[#EBF5E5] text-[#1C5D49]' };

  const rackTitle = isMain
    ? machineTiers.dryingBed >= 3
      ? 'Parabolic Solar Dryer'
      : isSheltered
        ? 'Covered Drying Shed'
        : inventory.upgrades.largeDryingRack
          ? 'Twin Drying Rack'
          : 'Cherry Drying Rack'
    : 'Extra Drying Rack';

  const batchOptions = Array.from(
    new Set([2, 4, capacity, maxLoadable].filter((n) => n > 0 && n <= maxLoadable))
  ).sort((a, b) => a - b);

  const totalDays = Math.max(1, rack.totalDays || 2);
  const curedDays = Math.max(0, totalDays - rack.daysRemaining);
  const progressPct =
    rack.status === 'ready'
      ? 100
      : Math.max(12, Math.min(92, Math.round(((curedDays + 0.35) / totalDays) * 100)));

  const activeVarSpec = VARIETAL_CONFIG[rack.varietal];

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="drying-rack-modal-title"
      data-testid="drying-rack-modal"
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          canDismissActiveModal(useGameStore.getState().modalOpenedAtMs)
        ) {
          setActiveDryingRackId(null);
        }
      }}
    >
      <div className="journal-sheet flex max-h-[90vh] w-full max-w-lg flex-col overflow-y-auto rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 id="drying-rack-modal-title" className="font-display text-2xl font-extrabold">
                {rackTitle}
              </h2>
              <span className="font-mono-num text-xs font-bold text-[#5C4234]">
                Max {capacity} kg
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                data-testid="drying-weather-badge"
                className={`inline-flex items-center gap-1 rounded-md border border-[#2B1B17] px-2 py-0.5 text-[11px] font-extrabold ${weatherStatus.classes}`}
              >
                {isReadyToCollect ? (
                  <span aria-hidden="true">✓</span>
                ) : (
                  <WeatherIcon weather={weather} className="h-3.5 w-3.5" />
                )}
                {weatherStatus.label}
              </span>
              {rack.status === 'empty' && (
                <span className="text-xs font-bold text-[#5C4234]">
                  Cures in {expectedDays} {expectedDays === 1 ? 'Sunny day' : 'non-rainy days'}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Drying Rack"
            data-testid="drying-close-btn"
            onClick={() => setActiveDryingRackId(null)}
            className="journal-btn flex min-h-[42px] min-w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
          >
            ✕
          </button>
        </div>

        {/* STATE A: EMPTY — Choose Process Input, Varietal & Batch */}
        {rack.status === 'empty' && (
          <div className="mt-4 space-y-4" data-testid="drying-state-empty">
            <div>
              <div className="mb-1.5 text-xs font-extrabold tracking-wide text-[#5B4136] uppercase">
                1. Process Batch Type
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {(
                  [
                    { id: 'cherries', label: 'Natural', sub: 'Whole Cherries' },
                    { id: 'pulped', label: 'Honey', sub: 'Pulped · Faster' },
                    { id: 'washed', label: 'Washed', sub: 'Clean · Crisp' },
                    { id: 'fermented', label: 'Anaerobic', sub: 'Exotic Lot' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`drying-input-${opt.id}`}
                    onClick={() => setInputKind(opt.id)}
                    className={`min-h-[42px] cursor-pointer rounded-xl border-2 px-2 py-1.5 text-center transition-colors ${
                      inputKind === opt.id
                        ? 'border-[#C4512D] bg-[#C4512D] text-[#FFF9ED]'
                        : 'border-[#2B1B17] bg-[#F5E8CE] text-[#2B1B17] hover:bg-[#FFF8EB]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.label}</div>
                    <div className="text-[10px] font-bold opacity-85">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs font-extrabold tracking-wide text-[#5B4136] uppercase">
                2. Choose Varietal Stock
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {VARIETAL_CARDS.map((card) => {
                  const have = stockByVarietal[card.id];
                  const selected = selectedVarietal === card.id;
                  const lockedGeisha =
                    card.id === 'geisha' && have === 0 && reputation < REPUTATION_TIER_2_MIN;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      data-testid={`drying-select-${card.id}`}
                      onClick={() => setSelectedVarietal(card.id)}
                      className={`flex cursor-pointer flex-col items-center rounded-xl border-2 p-2.5 text-center transition-colors ${
                        selected
                          ? 'border-[#C4512D] bg-[#FFF8EB] shadow-[0_2px_0_#C4512D]'
                          : `border-[#2B1B17] ${card.accentBg} hover:bg-[#FFF8EB]`
                      } ${have === 0 ? 'opacity-70' : ''}`}
                    >
                      <ItemIcon itemId={itemGetterForInput(card.id)} className="h-9 w-9" />
                      <span className="mt-1 text-xs font-extrabold text-[#2B1B17]">
                        {VARIETAL_CONFIG[card.id].shortName}
                      </span>
                      <span className="mt-0.5 text-[10px] font-bold text-[#5B4136]">
                        {lockedGeisha ? 'Tier 2 (15 Rep)' : card.badgeText}
                      </span>
                      <span
                        data-testid={`drying-stock-${card.id}`}
                        className={`mt-1 rounded px-1.5 py-0.5 text-[11px] font-extrabold tabular-nums ${
                          have > 0
                            ? 'bg-[#2B1B17] text-[#FBF1DE]'
                            : 'bg-[#E5D3B3] text-[#6E4730]'
                        }`}
                      >
                        {have} kg
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Batch Size Picker */}
            <div className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold tracking-wide text-[#5B4136] uppercase">
                  3. Batch Size
                </span>
                {batchOptions.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {batchOptions.map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        data-testid={`drying-batch-${qty}`}
                        onClick={() => setSelectedBatch(qty)}
                        className={`cursor-pointer rounded-lg border-2 border-[#2B1B17] px-3 py-1 text-xs font-extrabold tabular-nums ${
                          selectedBatch === qty
                            ? 'bg-[#C4512D] text-[#FBF1DE]'
                            : 'bg-[#FBF1DE] text-[#2B1B17] hover:bg-[#FFF8EB]'
                        }`}
                      >
                        {qty} kg{qty === maxLoadable && maxLoadable > 2 ? ' (Max)' : ''}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="text-xs font-bold text-[#8B3A22]">
                    No {VARIETAL_CONFIG[selectedVarietal].shortName} stock for this process in Pack or Storage
                  </span>
                )}
              </div>
              {hasStoredForSelected && (
                <p className="mt-1 text-[11px] font-extrabold text-[#255C46]">
                  Pulling from Pack + Farm Storage ({breakdownByVarietal[selectedVarietal].backpack} Pack + {breakdownByVarietal[selectedVarietal].storage} Storage)
                </p>
              )}
              <p className="mt-2 text-[11px] font-bold text-[#5B4136]">
                Tip: Rake drying beds daily ({toolTiers.rake >= 2 ? 'T2 Brass Aerator' : 'T1 Wooden'}{' '}
                Rake) for <strong className="text-[#8E650C]">★ Evenly-Cured</strong> beans (+
                {rakeBonusPct}% Roaster Sweet-Spot{toolTiers.rake >= 2 ? ' & faster cure' : ''})!
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setActiveDryingRackId(null)}
                className="journal-btn cursor-pointer rounded-xl px-4 py-2.5 text-sm font-extrabold"
              >
                Close
              </button>
              <button
                type="button"
                disabled={selectedBatch <= 0 || availableForSelected <= 0}
                data-testid="drying-load-btn"
                onClick={() => loadDryingRack(rackId, selectedVarietal, selectedBatch, inputKind)}
                className="terracotta-btn cursor-pointer rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
              >
                {selectedBatch > 0
                  ? `Load ${selectedBatch} kg ${VARIETAL_CONFIG[selectedVarietal].shortName}`
                  : 'Need Stock'}
              </button>
            </div>
          </div>
        )}

        {/* STATE B: DRYING — Progress + Rake Cherries Action */}
        {rack.status === 'drying' && (
          <div className="mt-4 space-y-4" data-testid="drying-state-drying">
            <div className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
              <DryingTrayIllustration
                mode="drying"
                varietal={rack.varietal}
                evenlyDried={rack.evenlyDried}
              />

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
                <span>
                  {rack.batchKg} kg {activeVarSpec.name} Cherries
                </span>
                <span className="tabular-nums text-[#5B4136]" data-testid="drying-days-left">
                  {rack.daysRemaining} {rack.daysRemaining === 1 ? 'day' : 'days'} left ·{' '}
                  {progressPct}%
                </span>
              </div>

              {/* Curing Progress Bar */}
              <div className="mt-1.5 h-3.5 w-full overflow-hidden rounded-full border-2 border-[#2B1B17] bg-[#E8D7BC]">
                <div
                  className="h-full bg-[#D99B26] transition-[width] duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {rainPaused && (
                <div className="mt-2.5 rounded-lg border border-[#2B1B17] bg-[#FCEAD5] px-3 py-1.5 text-xs font-extrabold text-[#8E3B1F]">
                  Rain paused sun-drying today! Buy Covered Drying Shed in City Supply to cure
                  through rain.
                </div>
              )}

              {rack.evenlyDried && (
                <div
                  data-testid="drying-evenly-cured-badge"
                  className="mt-2.5 flex items-center justify-between rounded-lg border border-[#2B1B17] bg-[#FAF0D1] px-3 py-1.5 text-xs font-extrabold text-[#7D5308]"
                >
                  <span>★ Evenly Cured Batch Active</span>
                  <span>+8% Roaster Sweet-Spot</span>
                </div>
              )}
            </div>

            {/* Rake Cherries Mastery Action */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#FBF1DE] p-3.5">
              <div className="min-w-0 flex-1">
                <div className="font-display text-sm font-extrabold text-[#2B1B17]">
                  Hand-Rake Drying Bed
                </div>
                <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                  Turns cherries for even moisture, widening the Roaster golden Sweet-Spot by +8%.
                </p>
              </div>
              {rack.rakedToday ? (
                <span
                  data-testid="drying-raked-badge"
                  className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold whitespace-nowrap text-[#1C5D49]"
                >
                  Raked Today ✓
                </span>
              ) : (
                <button
                  type="button"
                  disabled={energy < RAKE_ENERGY_COST}
                  data-testid="drying-rake-btn"
                  onClick={() => rakeDryingRack(rackId)}
                  className="cursor-pointer rounded-xl border-2 border-[#2B1B17] bg-[#E8B931] px-4 py-2 text-xs font-extrabold whitespace-nowrap text-[#2B1B17] shadow-[0_3px_0_#2B1B17] transition-transform hover:bg-[#F3C94C] active:translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Rake Cherries (−{RAKE_ENERGY_COST} Energy)
                </button>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveDryingRackId(null)}
                className="journal-btn cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* STATE C: READY — Collect Cured Green Beans */}
        {rack.status === 'ready' && (
          <div className="mt-4 space-y-4" data-testid="drying-state-ready">
            <div className="rounded-xl border-2 border-[#2B1B17] bg-[#EBF5E5] p-3.5">
              <DryingTrayIllustration
                mode="ready"
                varietal={rack.varietal}
                evenlyDried={rack.evenlyDried}
              />

              <div className="mt-2 text-center">
                <div className="font-display text-lg font-extrabold text-[#1C5D49]">
                  +{rack.batchKg} kg {activeVarSpec.name}{' '}
                  {rack.processMethod && rack.processMethod !== 'natural'
                    ? `${formatProcessingMethod(rack.processMethod)} Dried Parchment Ready!`
                    : 'Green Beans Ready!'}
                </div>
                {rack.evenlyDried ? (
                  <div
                    data-testid="drying-ready-evenly-badge"
                    className="mt-1.5 inline-flex items-center gap-1 rounded-lg border-2 border-[#2B1B17] bg-[#E8B931] px-3 py-1 text-xs font-extrabold text-[#2B1B17]"
                  >
                    <span>★ Evenly Cured</span>
                    <span>· +{rakeBonusPct}% Roaster Sweet-Spot</span>
                  </div>
                ) : (
                  <p className="mt-1 text-xs font-bold text-[#4B5A3C]">
                    {rack.processMethod && rack.processMethod !== 'natural'
                      ? 'Take Dried Parchment to the Wet Mill Huller to strip into Green Beans.'
                      : 'Sun-cured green beans ready for the Drum Roaster.'}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setActiveDryingRackId(null)}
                className="journal-btn cursor-pointer rounded-xl px-4 py-2.5 text-sm font-extrabold"
              >
                Later
              </button>
              <button
                type="button"
                data-testid="drying-collect-btn"
                onClick={() => collectDryingRack(rackId)}
                className="terracotta-btn cursor-pointer rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap"
              >
                {rack.processMethod && rack.processMethod !== 'natural'
                  ? `Collect ${rack.batchKg} kg Parchment`
                  : `Collect ${rack.batchKg} kg Green Beans`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
