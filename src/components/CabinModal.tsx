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
import { CabinIcon, MoonRestIcon } from './MenuIcons';
import { ModalFrame } from './ModalFrame';
import { CoffeeCupIcon, WeatherIcon } from './ToolIcons';

const WEATHER_COPY: Record<
  WeatherType,
  { forecastTitle: string; hint: string; surfaceBg: string }
> = {
  sunny: {
    forecastTitle: 'Sunny Forecast',
    hint: 'Crisp highland sun · Normal watering and 2-day sun-drying.',
    surfaceBg: 'bg-[#F8E7BA]',
  },
  misty: {
    forecastTitle: 'Misty Forecast',
    hint: 'Cozy morning mist across the ridge · Normal watering and drying.',
    surfaceBg: 'bg-[#E7E3D7]',
  },
  rainy: {
    forecastTitle: 'Rainy Forecast',
    hint: 'All soil auto-watered at 08:00 AM · Uncovered drying pauses.',
    surfaceBg: 'bg-[#CDE3F1]',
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
      ? 'Bright Summer sun · Outdoor Drying Racks cure in 1 Sunny day.'
      : tomorrowInfo.hint;

  return (
    <ModalFrame
      titleId="cabin-modal-title"
      title="Farm Cabin"
      subtitle={`${formatSeasonName(season)} · Day ${seasonDay} · Energy ${Math.round(energy)}/${maxEnergy}`}
      icon={<CabinIcon className="h-6 w-6" />}
      dialogTestId="cabin-modal"
      maxWidthClass="max-w-md"
      closeLabel="Close Cabin Menu"
      onClose={() => setSleepModalOpen(false)}
    >
      {/* Brew a Cup section */}
      <section aria-label="Brew a Cup" className="flex flex-col gap-2.5">
        <button
          type="button"
          disabled={!activeRoastId}
          data-testid="cabin-brew-btn"
          onClick={() => {
            if (activeRoastId) brewCup(activeRoastId);
          }}
          className="terracotta-btn flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl px-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-45"
        >
          <CoffeeCupIcon className="h-6 w-6 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-base font-bold leading-tight">Brew a Cup</div>
            <div className="mt-0.5 text-xs font-semibold text-[#FBF1DE]/95">
              1 kg roasted · +{BREW_ENERGY_RESTORE} Energy &amp; +25% Speed (2h)
            </div>
          </div>
        </button>

        {availableRoasted.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold text-[#5C4234]">
            <span>Choose roast:</span>
            <div className="flex flex-wrap gap-1.5">
              {availableRoasted.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRoast(r.id)}
                  className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                    activeRoastId === r.id
                      ? 'border-[#2B1B17] bg-[#C4512D] text-[#FBF1DE]'
                      : 'border-[#2B1B17]/35 bg-[#FFF9ED] text-[#2B1B17] hover:bg-white'
                  }`}
                >
                  {r.def.shortName} · {r.qty} kg
                </button>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-center text-xs font-semibold text-[#8B3A22]">
            No roasted coffee in your bag ({totalRoastedKg} kg). Roast green beans at the Drum
            Roaster first.
          </p>
        )}
      </section>

      <div className="journal-divider my-4" />

      {/* Tomorrow's Forecast & Sleep */}
      <section aria-label="Sleep and Tomorrow Forecast" className="flex flex-col gap-3">
        <div
          data-testid="sleep-tomorrow-forecast"
          className={`flex items-center gap-3 rounded-xl px-3.5 py-3 ${tomorrowInfo.surfaceBg}`}
        >
          <WeatherIcon weather={tomorrowWeather} className="h-9 w-9 shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#5C4234]">
              Tomorrow · {formatSeasonName(nextSeason)} Day {nextSeasonDay}
            </div>
            <div className="font-display text-sm font-bold text-[#2B1B17]">
              {tomorrowInfo.forecastTitle}
            </div>
            <p className="text-xs font-semibold text-[#4A352A]">{tomorrowHint}</p>
          </div>
        </div>

        {/* Unboxed hairline summary strip */}
        <div className="grid grid-cols-3 divide-x divide-[#D7C2A0]/80 py-1 text-center">
          <div className="px-2">
            <div className="text-[11px] font-semibold text-[#5C4234]">Watered</div>
            <div className="font-mono-num text-sm font-bold text-[#1C5D49]">
              {wateredAdvancingCount > 0
                ? `+${wateredAdvancingCount} stage`
                : `${wateredGrowingCount} +1d`}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] font-semibold text-[#5C4234]">Restored</div>
            <div className="font-mono-num text-sm font-bold text-[#C4512D]">
              {maxEnergy}/{maxEnergy}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] font-semibold text-[#5C4234]">Save</div>
            <div className="text-sm font-bold text-[#1C5D49]">Auto-Save</div>
          </div>
        </div>

        {activeDryingRacks.length > 0 && (
          <p
            className={`rounded-lg px-3 py-2 text-xs font-bold ${
              dryingPausedToday
                ? 'bg-[#FCEAD5] text-[#8E3B1F]'
                : 'bg-[#E6F1DD] text-[#1C5D49]'
            }`}
          >
            {dryingPausedToday
              ? `Drying paused in rain (${totalDryingKg} kg) — buy the Covered Drying Shed.`
              : finishingTomorrowKg > 0
                ? `${finishingTomorrowKg} kg finishes curing into Green Beans tomorrow.`
                : `${totalDryingKg} kg curing across ${activeDryingRacks.length} rack${
                    activeDryingRacks.length === 1 ? '' : 's'
                  }.`}
          </p>
        )}

        {ripeBushesCount > 0 && (
          <p className="text-center text-xs font-semibold text-[#6E4730]">
            {ripeBushesCount} coffee bush{ripeBushesCount === 1 ? '' : 'es'} ready to harvest outside.
          </p>
        )}

        <button
          type="button"
          data-testid="sleep-confirm-btn"
          onClick={() => sleepNextDay()}
          className="journal-btn flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-4 py-2.5 text-left"
        >
          <MoonRestIcon className="h-5 w-5 shrink-0" />
          <div>
            <div className="font-display text-base font-bold leading-tight text-[#2B1B17]">
              Sleep &amp; Advance Day
            </div>
            <div className="text-[11px] font-semibold text-[#5C4234]">
              Full energy · Auto-saves farm · Fresh café orders
            </div>
          </div>
        </button>
      </section>
    </ModalFrame>
  );
}
