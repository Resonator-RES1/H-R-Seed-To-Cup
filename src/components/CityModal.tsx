import React, { useState } from 'react';
import {
  BACKPACK_BASE_CAPACITY,
  BACKPACK_LARGE_CAPACITY,
  BOURBON_SEED_PACK_COST,
  BOURBON_SEED_PACK_QTY,
  BOURBON_SPECIALTY_BONUS,
  COPPER_MAX_WATER,
  GEISHA_SEED_PACK_COST,
  GEISHA_SEED_PACK_QTY,
  LARGE_DRYING_RACK_CAPACITY,
  REPUTATION_GAIN_SPECIALTY,
  REPUTATION_GAIN_STANDARD,
  REPUTATION_MAX,
  REPUTATION_TIER_2_MIN,
  REPUTATION_TIER_3_MIN,
  RoastProfile,
  SEED_PACK_COST,
  SEED_PACK_QTY,
  SPECIALTY_GRADE_BONUS,
  UPGRADE_COSTS,
  VARIETAL_CONFIG,
  VarietalId,
  formatSeasonName,
  getReputationTier,
} from '../engine/worldConfig';
import { canDismissActiveModal, useGameStore } from '../state/gameStore';
import { CoinIcon } from './ToolIcons';

type CityTab = 'orders' | 'supply';

const PROFILE_BADGE: Record<RoastProfile, { label: string; classes: string }> = {
  light: {
    label: 'Light Roast',
    classes: 'bg-[#E5BC74] text-[#2B1B17]',
  },
  medium: {
    label: 'Medium Roast',
    classes: 'bg-[#C96838] text-[#FBF1DE]',
  },
  dark: {
    label: 'Dark Roast',
    classes: 'bg-[#5B3526] text-[#FBF1DE]',
  },
};

export function CityModal() {
  const [activeTab, setActiveTab] = useState<CityTab>('orders');

  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const coins = useGameStore((s) => s.coins);
  const reputation = useGameStore((s) => s.reputation);
  const inventory = useGameStore((s) => s.inventory);
  const orders = useGameStore((s) => s.orders);

  const fulfillOrder = useGameStore((s) => s.fulfillOrder);
  const buySeeds = useGameStore((s) => s.buySeeds);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const setCityModalOpen = useGameStore((s) => s.setCityModalOpen);

  const remainingOrders = orders.filter((o) => !o.completed).length;
  const repTier = getReputationTier(reputation);
  const repPct = Math.max(0, Math.min(100, Math.round((reputation / REPUTATION_MAX) * 100)));
  const tier2Unlocked = reputation >= REPUTATION_TIER_2_MIN;
  const tier3Unlocked = reputation >= REPUTATION_TIER_3_MIN;

  const getRoastedCount = (v: VarietalId, p: RoastProfile): number => {
    if (v === 'geisha') return inventory.geishaRoasted[p];
    if (v === 'bourbon') return inventory.bourbonRoasted[p];
    return inventory.roasted[p];
  };

  const totalSpecialtyKg = (['arabica', 'bourbon', 'geisha'] as const).reduce((sum, v) => {
    const s = inventory.specialtyRoasted[v];
    return sum + s.light + s.medium + s.dark;
  }, 0);

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="city-modal-title"
      data-testid="city-modal"
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          canDismissActiveModal(useGameStore.getState().modalOpenedAtMs)
        ) {
          setCityModalOpen(false);
        }
      }}
    >
      <div className="journal-sheet flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="city-modal-title" className="font-display text-2xl font-extrabold">
              City Market &amp; Supply
            </h2>
            <p className="mt-0.5 text-xs font-bold text-[#5C4234] sm:text-sm">
              {formatSeasonName(season)} · Day {seasonDay} café contracts &amp; farm upgrades
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="font-mono-num flex items-center gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#F1E3C6] px-3 py-1.5 text-sm font-bold">
              <CoinIcon className="h-4 w-4 shrink-0" />
              <span data-testid="city-coins">{coins}c</span>
            </div>
            <button
              type="button"
              aria-label="Close City Market"
              onClick={() => setCityModalOpen(false)}
              className="journal-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Café Reputation Progress Bar (0–100 across 3 Tiers) */}
        <section
          aria-label="Café Reputation"
          data-testid="city-reputation-bar"
          className="mt-3.5 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] px-3.5 py-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
            <div className="flex items-center gap-1.5">
              <span className="rounded-md border border-[#2B1B17] bg-[#E8B931] px-2 py-0.5 text-[11px] font-extrabold text-[#2B1B17]">
                Tier {repTier.tier}
              </span>
              <span data-testid="city-reputation-tier" className="font-display text-sm text-[#2B1B17]">
                {repTier.title}
              </span>
            </div>
            <span data-testid="city-reputation-value" className="tabular-nums text-[#5B4136]">
              ★ {reputation} / {REPUTATION_MAX} Rep
            </span>
          </div>

          <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full border-2 border-[#2B1B17] bg-[#E8D7BC]">
            <div
              className="h-full bg-[#E8B931] transition-[width] duration-200"
              style={{ width: `${repPct}%` }}
            />
            {/* Tier 2 (15) & Tier 3 (40) Milestone Tick Lines */}
            <div
              style={{ left: `${REPUTATION_TIER_2_MIN}%` }}
              className="pointer-events-none absolute inset-y-0 w-[2px] bg-[#2B1B17]"
            />
            <div
              style={{ left: `${REPUTATION_TIER_3_MIN}%` }}
              className="pointer-events-none absolute inset-y-0 w-[2px] bg-[#2B1B17]"
            />
          </div>

          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] font-extrabold text-[#5B4136]">
            <span>0 · Grower</span>
            <span className={tier2Unlocked ? 'text-[#1C5D49]' : ''}>
              {tier2Unlocked ? '✓ ' : ''}15 · Highland Artisan (Geisha)
            </span>
            <span className={tier3Unlocked ? 'text-[#1C5D49]' : ''}>
              {tier3Unlocked ? '✓ ' : ''}40 · Master Roaster (Presets)
            </span>
          </div>
        </section>

        {/* Two-Tab Navigation */}
        <div
          role="tablist"
          aria-label="City Market Sections"
          className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#EBD9B7] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'orders'}
            data-testid="city-tab-orders"
            onClick={() => setActiveTab('orders')}
            className={`cursor-pointer rounded-lg py-2 text-sm font-extrabold ${
              activeTab === 'orders'
                ? 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FBF1DE]'
                : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
            }`}
          >
            Café Orders ({remainingOrders})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'supply'}
            data-testid="city-tab-supply"
            onClick={() => setActiveTab('supply')}
            className={`cursor-pointer rounded-lg py-2 text-sm font-extrabold ${
              activeTab === 'supply'
                ? 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FBF1DE]'
                : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
            }`}
          >
            Farm Supply
          </button>
        </div>

        {/* Tab Body */}
        <div className="mt-3.5 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {activeTab === 'orders' ? (
            <>
              {orders.map((order) => {
                const isBourbonContract = order.varietal === 'bourbon';
                const isGeishaContract = order.varietal === 'geisha';
                const primaryHave = getRoastedCount(order.varietal, order.roastProfile);
                const primarySpecialtyHave =
                  inventory.specialtyRoasted[order.varietal][order.roastProfile];
                const bourbonHave = inventory.bourbonRoasted[order.roastProfile];

                const canDeliverPrimary = !order.completed && primaryHave >= order.requiredKg;
                const canDeliverSpecialty =
                  !order.completed && primarySpecialtyHave >= order.requiredKg;
                const canDeliverBourbonBonus =
                  !order.completed &&
                  order.varietal === 'arabica' &&
                  bourbonHave >= order.requiredKg;

                const specialtyPayout = Math.round(order.rewardCoins * SPECIALTY_GRADE_BONUS);
                const bourbonBonusPayout = Math.round(order.rewardCoins * BOURBON_SPECIALTY_BONUS);
                const badge = PROFILE_BADGE[order.roastProfile];

                const cardBg = order.completed
                  ? 'bg-[#E9EFE1]/85 opacity-80'
                  : isGeishaContract
                    ? 'bg-[#F9E7EC]'
                    : isBourbonContract
                      ? 'bg-[#FAF0D1]'
                      : 'bg-[#F5E8CE]';

                return (
                  <article
                    key={order.id}
                    data-testid={`order-card-${order.id}`}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] p-3.5 ${cardBg}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                          {order.cafeName}
                        </h3>
                        <span
                          className={`rounded-md border border-[#2B1B17] px-2 py-0.5 text-[11px] font-extrabold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        {isBourbonContract && (
                          <span className="rounded-md border border-[#2B1B17] bg-[#E8B931] px-2 py-0.5 text-[11px] font-extrabold text-[#2B1B17]">
                            ★ Bourbon · 1.6×
                          </span>
                        )}
                        {isGeishaContract && (
                          <span className="rounded-md border border-[#2B1B17] bg-[#F2C9D0] px-2 py-0.5 text-[11px] font-extrabold text-[#2B1B17]">
                            ✦ Geisha · 2.2×
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-bold text-[#5B4136]">
                        <span className="tabular-nums">
                          Request:{' '}
                          <strong className="text-[#2B1B17]">
                            {order.requiredKg} kg {VARIETAL_CONFIG[order.varietal].shortName}
                          </strong>
                        </span>
                        {!order.completed && (
                          <span
                            className={`tabular-nums ${
                              canDeliverPrimary || canDeliverBourbonBonus
                                ? 'text-[#1C5D49]'
                                : 'text-[#8B3A22]'
                            }`}
                          >
                            Have: {primaryHave}/{order.requiredKg} kg
                            {primarySpecialtyHave > 0 && ` (★${primarySpecialtyHave})`}
                          </span>
                        )}
                        <span className="tabular-nums text-[#2B1B17]">
                          Payout: <strong>+{order.rewardCoins}c</strong> (+{REPUTATION_GAIN_STANDARD}{' '}
                          Rep)
                        </span>
                      </div>
                    </div>

                    {order.completed ? (
                      <span className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]">
                        Delivered ✓
                      </span>
                    ) : (
                      <div className="flex flex-col items-end gap-1.5">
                        {canDeliverSpecialty && (
                          <button
                            type="button"
                            data-testid={`deliver-specialty-btn-${order.id}`}
                            onClick={() =>
                              fulfillOrder(order.id, {
                                varietal: order.varietal,
                                quality: 'specialty',
                              })
                            }
                            className="cursor-pointer rounded-xl border-2 border-[#2B1B17] bg-[#E8B931] px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap text-[#2B1B17] shadow-[0_2px_0_#2B1B17] hover:bg-[#F3C94C]"
                          >
                            ★ Deliver Specialty (+{specialtyPayout}c · +{REPUTATION_GAIN_SPECIALTY}{' '}
                            Rep)
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={!canDeliverPrimary}
                          data-testid={`deliver-btn-${order.id}`}
                          onClick={() =>
                            fulfillOrder(order.id, {
                              varietal: order.varietal,
                              quality: 'standard',
                            })
                          }
                          className="terracotta-btn cursor-pointer rounded-xl px-4 py-1.5 text-xs font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                        >
                          Deliver (+{order.rewardCoins}c)
                        </button>
                        {canDeliverBourbonBonus && (
                          <button
                            type="button"
                            data-testid={`deliver-bourbon-bonus-${order.id}`}
                            onClick={() =>
                              fulfillOrder(order.id, { varietal: 'bourbon', quality: 'standard' })
                            }
                            className="cursor-pointer rounded-lg border-2 border-[#2B1B17] bg-[#FAF0D1] px-2.5 py-1 text-[11px] font-extrabold text-[#2B1B17] hover:bg-[#F3C94C]"
                          >
                            ★ Use Bourbon (+{bourbonBonusPayout}c)
                          </button>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}

              {/* Compact Roasted Stock Summary */}
              <div className="space-y-1 rounded-xl border-2 border-[#2B1B17] bg-[#FBF1DE] px-3.5 py-2 text-xs font-extrabold text-[#5B4136]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Arabica Roasted</span>
                  <span className="tabular-nums text-[#2B1B17]">
                    L {inventory.roasted.light} · M {inventory.roasted.medium} · D{' '}
                    {inventory.roasted.dark} kg
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#8E650C]">★ Yellow Bourbon Roasted</span>
                  <span className="tabular-nums text-[#2B1B17]">
                    L {inventory.bourbonRoasted.light} · M {inventory.bourbonRoasted.medium} · D{' '}
                    {inventory.bourbonRoasted.dark} kg
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#8F4758]">✦ Geisha Roasted</span>
                  <span className="tabular-nums text-[#2B1B17]">
                    L {inventory.geishaRoasted.light} · M {inventory.geishaRoasted.medium} · D{' '}
                    {inventory.geishaRoasted.dark} kg
                  </span>
                </div>
                {totalSpecialtyKg > 0 && (
                  <div className="border-t border-[#E6D4B7] pt-1 text-[11px] text-[#8E650C]">
                    ★ Total Specialty Grade in Pack: {totalSpecialtyKg} kg (+40% payout · +2 Rep)
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Arabica Seeds Pack */}
              <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                      Arabica Seed Pack (×{SEED_PACK_QTY})
                    </h3>
                    <span className="rounded-md border border-[#2B1B17] bg-[#FBF1DE] px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[#5B4136]">
                      Have {inventory.arabicaSeeds}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#5B4136]">
                    Reliable highland varietal · 6 watered days to harvest, 3d regrow.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={coins < SEED_PACK_COST}
                  data-testid="buy-seeds-btn"
                  onClick={() => buySeeds(SEED_PACK_QTY, SEED_PACK_COST, 'arabica')}
                  className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                >
                  Buy · {SEED_PACK_COST}c
                </button>
              </article>

              {/* Yellow Bourbon Seeds Pack */}
              <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#FAF0D1] p-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                      ★ Yellow Bourbon Seeds (×{BOURBON_SEED_PACK_QTY})
                    </h3>
                    <span className="rounded-md border border-[#2B1B17] bg-[#E8B931] px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[#2B1B17]">
                      Have {inventory.bourbonSeeds}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#5B4136]">
                    Premium golden cherries · 9 watered days (4d regrow) · 1.6× order value!
                  </p>
                </div>
                <button
                  type="button"
                  disabled={coins < BOURBON_SEED_PACK_COST}
                  data-testid="buy-bourbon-seeds-btn"
                  onClick={() =>
                    buySeeds(BOURBON_SEED_PACK_QTY, BOURBON_SEED_PACK_COST, 'bourbon')
                  }
                  className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                >
                  Buy · {BOURBON_SEED_PACK_COST}c
                </button>
              </article>

              {/* Tier 2 Unlock: Geisha Seeds Pack */}
              <article
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] p-3.5 ${
                  tier2Unlocked ? 'bg-[#F9E7EC]' : 'bg-[#EFE2C6]/80'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                      ✦ Geisha Seeds (×{GEISHA_SEED_PACK_QTY})
                    </h3>
                    <span className="rounded-md border border-[#2B1B17] bg-[#F2C9D0] px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-[#2B1B17]">
                      Have {inventory.geishaSeeds}
                    </span>
                    {!tier2Unlocked && (
                      <span className="rounded-md border border-[#2B1B17] bg-[#2B1B17] px-2 py-0.5 text-[10px] font-extrabold text-[#FBF1DE]">
                        Tier 2 · {REPUTATION_TIER_2_MIN} Rep
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#5B4136]">
                    Ultra-rare pearl-blush cherries · 12 watered days (5d regrow) · 2.2× value!
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!tier2Unlocked || coins < GEISHA_SEED_PACK_COST}
                  data-testid="buy-geisha-seeds-btn"
                  onClick={() => buySeeds(GEISHA_SEED_PACK_QTY, GEISHA_SEED_PACK_COST, 'geisha')}
                  className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                >
                  {tier2Unlocked ? `Buy · ${GEISHA_SEED_PACK_COST}c` : `Locked (${REPUTATION_TIER_2_MIN} Rep)`}
                </button>
              </article>

              {/* Twin Drying Rack Upgrade */}
              <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                    Twin Drying Rack
                  </h3>
                  <p className="mt-1 text-xs font-bold text-[#5B4136]">
                    Doubles Drying Rack batch capacity from 4 kg to {LARGE_DRYING_RACK_CAPACITY} kg.
                  </p>
                </div>
                {inventory.upgrades.largeDryingRack ? (
                  <span
                    data-testid="owned-largeDryingRack"
                    className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
                  >
                    Owned ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={coins < UPGRADE_COSTS.largeDryingRack}
                    data-testid="buy-largeDryingRack-btn"
                    onClick={() => buyUpgrade('largeDryingRack')}
                    className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                  >
                    Buy · {UPGRADE_COSTS.largeDryingRack}c
                  </button>
                )}
              </article>

              {/* Copper Watering Can Upgrade */}
              <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                    Copper Watering Can
                  </h3>
                  <p className="mt-1 text-xs font-bold text-[#5B4136]">
                    Waters a 1×3 row in a single pour and doubles tank capacity to{' '}
                    {COPPER_MAX_WATER}.
                  </p>
                </div>
                {inventory.upgrades.copperWateringCan ? (
                  <span
                    data-testid="owned-copperWateringCan"
                    className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
                  >
                    Owned ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={coins < UPGRADE_COSTS.copperWateringCan}
                    data-testid="buy-copperWateringCan-btn"
                    onClick={() => buyUpgrade('copperWateringCan')}
                    className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                  >
                    Buy · {UPGRADE_COSTS.copperWateringCan}c
                  </button>
                )}
              </article>

              {/* Covered Drying Shed Upgrade */}
              <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                    Covered Drying Shed
                  </h3>
                  <p className="mt-1 text-xs font-bold text-[#5B4136]">
                    Builds a cedar shelter roof over your Drying Rack so rain never pauses curing.
                  </p>
                </div>
                {inventory.upgrades.coveredDryingShed ? (
                  <span
                    data-testid="owned-coveredDryingShed"
                    className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
                  >
                    Owned ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={coins < UPGRADE_COSTS.coveredDryingShed}
                    data-testid="buy-coveredDryingShed-btn"
                    onClick={() => buyUpgrade('coveredDryingShed')}
                    className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                  >
                    Buy · {UPGRADE_COSTS.coveredDryingShed}c
                  </button>
                )}
              </article>

              {/* Large Backpack Upgrade */}
              <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5">
                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                    Large Backpack ({BACKPACK_LARGE_CAPACITY} Slots)
                  </h3>
                  <p className="mt-1 text-xs font-bold text-[#5C4234]">
                    Expands your Field Pack from {BACKPACK_BASE_CAPACITY} to {BACKPACK_LARGE_CAPACITY}{' '}
                    slots and unlocks Row II hotbar cycling with Tab.
                  </p>
                </div>
                {inventory.upgrades.largeBackpack ? (
                  <span
                    data-testid="owned-largeBackpack"
                    className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
                  >
                    Owned ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={coins < UPGRADE_COSTS.largeBackpack}
                    data-testid="buy-largeBackpack-btn"
                    onClick={() => buyUpgrade('largeBackpack')}
                    className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                  >
                    Buy · {UPGRADE_COSTS.largeBackpack}c
                  </button>
                )}
              </article>

              {/* Tier 3 Unlock: Profile Presets Controller */}
              <article
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] p-3.5 ${
                  tier3Unlocked ? 'bg-[#FAF0D1]' : 'bg-[#EFE2C6]/80'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                      Profile Presets Controller
                    </h3>
                    {!tier3Unlocked && !inventory.upgrades.profilePresetsController && (
                      <span className="rounded-md border border-[#2B1B17] bg-[#2B1B17] px-2 py-0.5 text-[10px] font-extrabold text-[#FBF1DE]">
                        Tier 3 · {REPUTATION_TIER_3_MIN} Rep
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#5B4136]">
                    Adds instant Auto-Roast (Standard) Light / Medium / Dark buttons to your Drum
                    Roaster.
                  </p>
                </div>
                {inventory.upgrades.profilePresetsController ? (
                  <span
                    data-testid="owned-profilePresetsController"
                    className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
                  >
                    Owned ✓
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!tier3Unlocked || coins < UPGRADE_COSTS.profilePresetsController}
                    data-testid="buy-profilePresetsController-btn"
                    onClick={() => buyUpgrade('profilePresetsController')}
                    className="terracotta-btn cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                  >
                    {tier3Unlocked
                      ? `Buy · ${UPGRADE_COSTS.profilePresetsController}c`
                      : `Locked (${REPUTATION_TIER_3_MIN} Rep)`}
                  </button>
                )}
              </article>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
