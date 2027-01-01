import React, { useMemo, useState } from 'react';
import {
  ITEM_REGISTRY,
  ItemId,
  ROASTED_ITEM_IDS,
  getSlotItemCount,
} from '../data/items';
import { getRequiredGrowthDays } from '../engine/simulation';
import {
  BREW_ENERGY_RESTORE,
  DAYS_PER_SEASON,
  WeatherType,
  formatSeasonName,
  getNextSeason,
} from '../engine/worldConfig';
import { useGameStore } from '../state/gameStore';
import { CoffeeCupIcon, WeatherIcon } from './ToolIcons';

const WEATHER_COPY: Record<
  WeatherType,
  { forecastTitle: string; hint: string; badgeBg: string }
> = {
  sunny: {
    forecastTitle: 'SUNNY FORECAST',
    hint: 'Crisp highland sun · Normal watering and 2-day sun-drying.',
    badgeBg: 'bg-[#F8E2A8]',
  },
  misty: {
    forecastTitle: 'MISTY FORECAST',
    hint: 'Cozy highland morning mist · Normal watering and sun-drying.',
    badgeBg: 'bg-[#E5E2D8]',
  },
  rainy: {
    forecastTitle: 'RAINY FORECAST',
    hint: 'ALL SOIL AUTO-WATERED AT 08:00 AM · Uncovered drying pauses in rain!',
    badgeBg: 'bg-[#C7DFEE]',
  },
};

export function CabinModal() {
  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const weather = useGameStore((s) => s.weather);
  const tomorrowWeather = useGameStore((s) => s.tomorrowWeather);
  const energy = useGameStore((s) => s.energy);
  const maxEnergy = useGameStore((s) => s.maxEnergy);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const inventory = useGameStore((s) => s.inventory);
  const dryingRack = useGameStore((s) => s.dryingRack);
  const extraDryingRacks = useGameStore((s) => s.extraDryingRacks);
  const tiles = useGameStore((s) => s.tiles);

  const brewCup = useGameStore((s) => s.brewCup);
  const sleepNextDay = useGameStore((s) => s.sleepNextDay);
  const setSleepModalOpen = useGameStore((s) => s.setSleepModalOpen);

  const availableRoasted = useMemo(() => {
    return ROASTED_ITEM_IDS.map((id) => ({
      id,
      qty: getSlotItemCount(backpackSlots, id),
      def: ITEM_REGISTRY[id],
    })).filter((entry) => entry.qty > 0);
  }, [backpackSlots]);

  const [selectedRoast, setSelectedRoast] = useState<ItemId | null>(
    availableRoasted[0]?.id ?? null
  );
  const activeRoastId =
    selectedRoast && availableRoasted.some((r) => r.id === selectedRoast)
      ? selectedRoast
      : availableRoasted[0]?.id ?? null;

  const totalRoastedKg = availableRoasted.reduce((sum, r) => sum + r.qty, 0);

  let wateredAdvancingCount = 0;
  let wateredGrowingCount = 0;
  let ripeBushesCount = 0;
  for (const row of tiles) {
    for (const tile of row) {
      if (tile.cropStage !== null) {
        if (tile.cropStage === 3) {
          ripeBushesCount++;
        } else if (tile.soil === 'wet') {
          wateredGrowingCount++;
          if ((tile.growthDays ?? 0) + 1 >= getRequiredGrowthDays(tile)) {
            wateredAdvancingCount++;
          }
        }
      }
    }
  }

  const allRacks = [dryingRack, ...Object.values(extraDryingRacks)];
  const activeDryingRacks = allRacks.filter((r) => r.status === 'drying');
  const dryingPausedToday =
    activeDryingRacks.length > 0 &&
    weather === 'rainy' &&
    !inventory.upgrades.coveredDryingShed;
  const totalDryingKg = activeDryingRacks.reduce((sum, r) => sum + r.batchKg, 0);
  const finishingTomorrowKg = activeDryingRacks
    .filter((r) => r.daysRemaining <= 1)
    .reduce((sum, r) => sum + r.batchKg, 0);

  const nextSeason = seasonDay >= DAYS_PER_SEASON ? getNextSeason(season) : season;
  const nextSeasonDay = seasonDay >= DAYS_PER_SEASON ? 1 : seasonDay + 1;
  const tomorrowInfo = WEATHER_COPY[tomorrowWeather];
  const tomorrowHint =
    tomorrowWeather === 'sunny' && nextSeason === 'summer'
      ? 'Bright Summer sun · Outdoor Drying Racks cure in just 1 Sunny day!'
      : tomorrowInfo.hint;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cabin-modal-title"
      data-testid="cabin-modal"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setSleepModalOpen(false);
        }
      }}
    >
      <div className="journal-sheet w-full max-w-md rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CoffeeCupIcon className="h-7 w-7 shrink-0" />
            <div>
              <h2 id="cabin-modal-title" className="font-display text-2xl font-extrabold">
                FARM CABIN
              </h2>
              <p className="font-mono-num text-xs font-bold text-[#5C4234]">
                {formatSeasonName(season)} · Day {seasonDay} · Energy {Math.round(energy)}/
                {maxEnergy}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Cabin Menu"
            onClick={() => setSleepModalOpen(false)}
            className="journal-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
          >
            ✕
          </button>
        </div>

        {/* OPTION 1: BREW A CUP (Mid-day Energy & +25% Speed Buff) */}
        <div className="mt-4 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
          <button
            type="button"
            disabled={!activeRoastId}
            data-testid="cabin-brew-btn"
            onClick={() => {
              if (activeRoastId) brewCup(activeRoastId);
            }}
            className="terracotta-btn flex w-full cursor-pointer flex-col items-center justify-center rounded-xl px-4 py-3 text-center disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span className="font-display text-base font-extrabold">☕ Brew a Cup</span>
            <span className="mt-0.5 text-xs font-bold text-[#FBF1DE]/95">
              Uses 1 kg Roasted → +{BREW_ENERGY_RESTORE} Energy &amp; +25% Speed Buff (2h)
            </span>
          </button>

          {availableRoasted.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold text-[#5B4136]">
              <span>Using:</span>
              <div className="flex flex-wrap gap-1">
                {availableRoasted.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setSelectedRoast(r.id)}
                    className={`cursor-pointer rounded-md border border-[#2B1B17] px-2 py-0.5 text-[10px] font-extrabold ${
                      activeRoastId === r.id
                        ? 'bg-[#C4512D] text-[#FBF1DE]'
                        : 'bg-[#FBF1DE] text-[#2B1B17]'
                    }`}
                  >
                    {r.def.shortName} ({r.qty} kg)
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-2 text-center text-[11px] font-bold text-[#8B3A22]">
              No roasted coffee in Backpack ({totalRoastedKg} kg). Roast green beans at the Drum
              Roaster first!
            </p>
          )}
        </div>

        {/* OPTION 2: SLEEP & ADVANCE DAY + TOMORROW'S FORECAST */}
        <div className="mt-3.5 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
          <div
            data-testid="sleep-tomorrow-forecast"
            className={`rounded-xl border-2 border-[#2B1B17] p-3 ${tomorrowInfo.badgeBg}`}
          >
            <div className="text-[10px] font-extrabold tracking-widest text-[#5B4136] uppercase">
              Tomorrow&apos;s Forecast · {formatSeasonName(nextSeason)} Day {nextSeasonDay}
            </div>
            <div className="mt-1 flex items-center gap-2.5">
              <WeatherIcon weather={tomorrowWeather} className="h-8 w-8 shrink-0" />
              <div>
                <div className="font-display text-sm font-extrabold text-[#2B1B17]">
                  {tomorrowInfo.forecastTitle}
                </div>
                <p className="text-[11px] font-bold text-[#3E2C24]">{tomorrowHint}</p>
              </div>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-lg border border-[#2B1B17] bg-[#FBF1DE] p-1.5">
              <div className="text-[10px] font-bold text-[#5B4136]">Watered</div>
              <div className="text-xs font-extrabold tabular-nums text-[#1C5D49]">
                {wateredAdvancingCount > 0
                  ? `+${wateredAdvancingCount} stage`
                  : `${wateredGrowingCount} +1d`}
              </div>
            </div>
            <div className="rounded-lg border border-[#2B1B17] bg-[#FBF1DE] p-1.5">
              <div className="text-[10px] font-bold text-[#5B4136]">Energy</div>
              <div className="text-xs font-extrabold tabular-nums text-[#C4512D]">
                {maxEnergy}/{maxEnergy}
              </div>
            </div>
            <div className="rounded-lg border border-[#2B1B17] bg-[#FBF1DE] p-1.5">
              <div className="text-[10px] font-bold text-[#5B4136]">Save</div>
              <div className="text-xs font-extrabold text-[#1C5D49]">Auto-Save</div>
            </div>
          </div>

          {activeDryingRacks.length > 0 && (
            <div
              className={`mt-2.5 rounded-lg border border-[#2B1B17] px-2.5 py-1.5 text-[11px] font-extrabold ${
                dryingPausedToday
                  ? 'bg-[#FCEAD5] text-[#8E3B1F]'
                  : 'bg-[#EBF5E5] text-[#1C5D49]'
              }`}
            >
              {dryingPausedToday
                ? `Drying paused in rain (${totalDryingKg} kg) — buy Covered Drying Shed!`
                : finishingTomorrowKg > 0
                  ? `${finishingTomorrowKg} kg finishes curing into Green Beans tomorrow!`
                  : `${totalDryingKg} kg curing across ${activeDryingRacks.length} rack${
                      activeDryingRacks.length === 1 ? '' : 's'
                    }.`}
            </div>
          )}

          {ripeBushesCount > 0 && (
            <p className="mt-2 text-[11px] font-bold text-[#6E4730]">
              Tip: {ripeBushesCount} coffee bush{ripeBushesCount === 1 ? '' : 'es'} ready to harvest.
            </p>
          )}

          <button
            type="button"
            data-testid="sleep-confirm-btn"
            onClick={() => sleepNextDay()}
            className="journal-btn mt-3 flex w-full cursor-pointer flex-col items-center justify-center rounded-xl px-4 py-2.5 text-center"
          >
            <span className="font-display text-base font-extrabold">
              zz Sleep &amp; Advance Day
            </span>
            <span className="text-[11px] font-bold text-[#5B4136]">
              Restores {maxEnergy} Energy · Auto-Saves Farm · Fresh Café Orders
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setSleepModalOpen(false)}
          className="mt-3 w-full cursor-pointer py-1 text-center text-xs font-extrabold text-[#5B4136] hover:text-[#2B1B17]"
        >
          [ Close ]
        </button>
      </div>
    </div>
  );
}
