import React from 'react';
import {
  BACKPACK_BASE_CAPACITY,
  BACKPACK_LARGE_CAPACITY,
  BOURBON_SEED_PACK_COST,
  BOURBON_SEED_PACK_QTY,
  COPPER_MAX_WATER,
  GEISHA_SEED_PACK_COST,
  GEISHA_SEED_PACK_QTY,
  LARGE_DRYING_RACK_CAPACITY,
  REPUTATION_TIER_2_MIN,
  REPUTATION_TIER_3_MIN,
  SEED_PACK_COST,
  SEED_PACK_QTY,
  UPGRADE_COSTS,
} from '../engine/worldConfig';
import { useGameStore } from '../state/gameStore';
import { SupplyCrateIcon } from './MenuIcons';
import { ModalFrame } from './ModalFrame';
import { CoinIcon } from './ToolIcons';

export function FarmSupplyModal() {
  const coins = useGameStore((s) => s.coins);
  const reputation = useGameStore((s) => s.reputation);
  const inventory = useGameStore((s) => s.inventory);

  const buySeeds = useGameStore((s) => s.buySeeds);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const setSupplyModalOpen = useGameStore((s) => s.setSupplyModalOpen);

  const tier2Unlocked = reputation >= REPUTATION_TIER_2_MIN;
  const tier3Unlocked = reputation >= REPUTATION_TIER_3_MIN;

  return (
    <ModalFrame
      titleId="farm-supply-title"
      title="Farm Supply Stall"
      subtitle={`Tamsin’s Highland Seeds & Roastery Upgrades · ${reputation} Rep`}
      icon={<SupplyCrateIcon className="h-6 w-6" />}
      dialogTestId="farm-supply-modal"
      maxWidthClass="max-w-xl"
      closeLabel="Close Farm Supply"
      closeTestId="supply-close-btn"
      onClose={() => setSupplyModalOpen(false)}
      headerRight={
        <div className="font-mono-num flex items-center gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] px-3 py-1.5 text-sm font-bold text-[#2B1B17]">
          <CoinIcon className="h-4 w-4 shrink-0" />
          <span data-testid="supply-coins">{coins}c</span>
        </div>
      }
    >

        {/* Seeds & 5 Live Farm Upgrades */}
        <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          <div className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
            Highland Coffee Seeds
          </div>

          {/* Arabica Seeds */}
          <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                  Arabica Seed Pack (×{SEED_PACK_QTY})
                </h3>
                <span className="font-mono-num text-xs font-bold text-[#5B4136]">
                  · Have {inventory.arabicaSeeds}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                6 watered days to harvest · 3d regrow · balanced highland staple.
              </p>
            </div>
            <button
              type="button"
              disabled={coins < SEED_PACK_COST}
              data-testid="supply-buy-arabica"
              onClick={() => buySeeds(SEED_PACK_QTY, SEED_PACK_COST, 'arabica')}
              className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              Buy · {SEED_PACK_COST}c
            </button>
          </article>

          {/* Yellow Bourbon Seeds */}
          <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#FAF0D1] p-3.5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                  ★ Yellow Bourbon Seeds (×{BOURBON_SEED_PACK_QTY})
                </h3>
                <span className="font-mono-num text-xs font-bold text-[#8E650C]">
                  · Have {inventory.bourbonSeeds}
                </span>
              </div>
              <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                9 watered days (4d regrow) · golden honey-sweet cherries · 1.6× order value.
              </p>
            </div>
            <button
              type="button"
              disabled={coins < BOURBON_SEED_PACK_COST}
              data-testid="supply-buy-bourbon"
              onClick={() =>
                buySeeds(BOURBON_SEED_PACK_QTY, BOURBON_SEED_PACK_COST, 'bourbon')
              }
              className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              Buy · {BOURBON_SEED_PACK_COST}c
            </button>
          </article>

          {/* Geisha Seeds (Tier 2) */}
          <article
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] p-3.5 ${
              tier2Unlocked ? 'bg-[#F9E7EC]' : 'bg-[#EFE2C6]/80'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                  ✦ Geisha Seeds (×{GEISHA_SEED_PACK_QTY})
                </h3>
                <span className="font-mono-num text-xs font-bold text-[#8F4758]">
                  · Have {inventory.geishaSeeds}
                </span>
                {!tier2Unlocked && (
                  <span className="text-[11px] font-extrabold text-[#8B3A22]">
                    · Requires {REPUTATION_TIER_2_MIN} Rep
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                12 watered days (5d regrow) · rare floral pearl-blush cherries · 2.2× value.
              </p>
            </div>
            <button
              type="button"
              disabled={!tier2Unlocked || coins < GEISHA_SEED_PACK_COST}
              data-testid="supply-buy-geisha"
              onClick={() => buySeeds(GEISHA_SEED_PACK_QTY, GEISHA_SEED_PACK_COST, 'geisha')}
              className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
            >
              {tier2Unlocked
                ? `Buy · ${GEISHA_SEED_PACK_COST}c`
                : `Locked (${REPUTATION_TIER_2_MIN} Rep)`}
            </button>
          </article>

          <div className="pt-2 text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
            Farm &amp; Roastery Upgrades (5)
          </div>

          {/* 1. Twin Drying Rack */}
          <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                Twin Drying Rack
              </h3>
              <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                Doubles Drying Rack batch capacity from 4 kg to {LARGE_DRYING_RACK_CAPACITY} kg.
              </p>
            </div>
            {inventory.upgrades.largeDryingRack ? (
              <span
                data-testid="supply-owned-largeDryingRack"
                className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
              >
                Owned ✓
              </span>
            ) : (
              <button
                type="button"
                disabled={coins < UPGRADE_COSTS.largeDryingRack}
                data-testid="supply-buy-largeDryingRack"
                onClick={() => buyUpgrade('largeDryingRack')}
                className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                Buy · {UPGRADE_COSTS.largeDryingRack}c
              </button>
            )}
          </article>

          {/* 2. Copper Watering Can */}
          <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                Copper Watering Can
              </h3>
              <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                Waters a 1×3 row in one pour and expands tank capacity to {COPPER_MAX_WATER}.
              </p>
            </div>
            {inventory.upgrades.copperWateringCan ? (
              <span
                data-testid="supply-owned-copperWateringCan"
                className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
              >
                Owned ✓
              </span>
            ) : (
              <button
                type="button"
                disabled={coins < UPGRADE_COSTS.copperWateringCan}
                data-testid="supply-buy-copperWateringCan"
                onClick={() => buyUpgrade('copperWateringCan')}
                className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                Buy · {UPGRADE_COSTS.copperWateringCan}c
              </button>
            )}
          </article>

          {/* 3. Covered Drying Shed */}
          <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                Covered Drying Shed
              </h3>
              <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                Raises a cedar shelter roof over your Drying Rack so rain never pauses curing.
              </p>
            </div>
            {inventory.upgrades.coveredDryingShed ? (
              <span
                data-testid="supply-owned-coveredDryingShed"
                className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
              >
                Owned ✓
              </span>
            ) : (
              <button
                type="button"
                disabled={coins < UPGRADE_COSTS.coveredDryingShed}
                data-testid="supply-buy-coveredDryingShed"
                onClick={() => buyUpgrade('coveredDryingShed')}
                className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                Buy · {UPGRADE_COSTS.coveredDryingShed}c
              </button>
            )}
          </article>

          {/* 4. Large Backpack */}
          <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                Large Backpack ({BACKPACK_LARGE_CAPACITY} Slots)
              </h3>
              <p className="mt-0.5 text-xs font-bold text-[#5C4234]">
                Expands Field Pack from {BACKPACK_BASE_CAPACITY} to {BACKPACK_LARGE_CAPACITY} slots
                and unlocks Row II hotbar cycling with Tab.
              </p>
            </div>
            {inventory.upgrades.largeBackpack ? (
              <span
                data-testid="supply-owned-largeBackpack"
                className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
              >
                Owned ✓
              </span>
            ) : (
              <button
                type="button"
                disabled={coins < UPGRADE_COSTS.largeBackpack}
                data-testid="supply-buy-largeBackpack"
                onClick={() => buyUpgrade('largeBackpack')}
                className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                Buy · {UPGRADE_COSTS.largeBackpack}c
              </button>
            )}
          </article>

          {/* 5. Profile Presets Controller (Tier 3) */}
          <article
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] p-3.5 ${
              tier3Unlocked ? 'bg-[#FAF0D1]' : 'bg-[#EFE2C6]/80'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                  Profile Presets Controller
                </h3>
                {!tier3Unlocked && !inventory.upgrades.profilePresetsController && (
                  <span className="text-[11px] font-extrabold text-[#8B3A22]">
                    · Requires {REPUTATION_TIER_3_MIN} Rep
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                Adds instant Auto-Roast Light / Medium / Dark preset buttons to your Drum Roaster.
              </p>
            </div>
            {inventory.upgrades.profilePresetsController ? (
              <span
                data-testid="supply-owned-profilePresetsController"
                className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
              >
                Owned ✓
              </span>
            ) : (
              <button
                type="button"
                disabled={!tier3Unlocked || coins < UPGRADE_COSTS.profilePresetsController}
                data-testid="supply-buy-profilePresetsController"
                onClick={() => buyUpgrade('profilePresetsController')}
                className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                {tier3Unlocked
                  ? `Buy · ${UPGRADE_COSTS.profilePresetsController}c`
                  : `Locked (${REPUTATION_TIER_3_MIN} Rep)`}
              </button>
            )}
          </article>
        </div>
      </ModalFrame>
  );
}
