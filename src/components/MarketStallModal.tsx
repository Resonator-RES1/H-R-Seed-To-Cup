import React from 'react';
import { getSlotItemCount, isRoastedCoffeeItem } from '../data/items';
import {
  BOURBON_SPECIALTY_BONUS,
  REPUTATION_GAIN_SPECIALTY,
  REPUTATION_GAIN_STANDARD,
  REPUTATION_MAX,
  REPUTATION_TIER_2_MIN,
  REPUTATION_TIER_3_MIN,
  RoastProfile,
  SPECIALTY_GRADE_BONUS,
  VARIETAL_CONFIG,
  VarietalId,
  formatSeasonName,
  getReputationTier,
} from '../engine/worldConfig';
import { isRoastedPeakRested } from '../sim/freshness';
import { useGameStore } from '../state/gameStore';
import { MarketStallIcon } from './MenuIcons';
import { ModalFrame } from './ModalFrame';
import { CoinIcon } from './ToolIcons';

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

export function MarketStallModal() {
  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const coins = useGameStore((s) => s.coins);
  const reputation = useGameStore((s) => s.reputation);
  const inventory = useGameStore((s) => s.inventory);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const orders = useGameStore((s) => s.orders);

  const fulfillOrder = useGameStore((s) => s.fulfillOrder);
  const setMarketModalOpen = useGameStore((s) => s.setMarketModalOpen);

  const remainingOrders = orders.filter((o) => !o.completed).length;
  const repTier = getReputationTier(reputation);
  const repPct = Math.max(0, Math.min(100, Math.round((reputation / REPUTATION_MAX) * 100)));
  const tier2Unlocked = reputation >= REPUTATION_TIER_2_MIN;
  const tier3Unlocked = reputation >= REPUTATION_TIER_3_MIN;
  const houseBlendKg = getSlotItemCount(backpackSlots, 'house_blend');

  const getRoastedCount = (v: VarietalId, p: RoastProfile): number => {
    if (v === 'geisha') return inventory.geishaRoasted[p];
    if (v === 'bourbon') return inventory.bourbonRoasted[p];
    return inventory.roasted[p];
  };

  const totalSpecialtyKg = (['arabica', 'bourbon', 'geisha'] as const).reduce((sum, v) => {
    const s = inventory.specialtyRoasted[v];
    return sum + s.light + s.medium + s.dark;
  }, 0);

  const peakRestedKg = backpackSlots.reduce((sum, slot) => {
    if (!slot || !isRoastedCoffeeItem(slot.itemId)) return sum;
    if (isRoastedPeakRested(slot.ageDays ?? 0, 'backpack', Boolean(slot.vacuumLocked))) {
      return sum + slot.qty;
    }
    return sum;
  }, 0);

  return (
    <ModalFrame
      titleId="market-stall-title"
      title="Local Market Stall"
      subtitle={`${formatSeasonName(season)} · Day ${seasonDay} · ${remainingOrders} open wholesale ${
        remainingOrders === 1 ? 'contract' : 'contracts'
      }`}
      icon={<MarketStallIcon className="h-6 w-6" />}
      dialogTestId="market-stall-modal"
      maxWidthClass="max-w-xl"
      closeLabel="Close Market Stall"
      closeTestId="market-close-btn"
      onClose={() => setMarketModalOpen(false)}
      headerRight={
        <div className="font-mono-num flex items-center gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] px-3 py-1.5 text-sm font-bold text-[#2B1B17]">
          <CoinIcon className="h-4 w-4 shrink-0" />
          <span data-testid="market-coins">{coins}c</span>
        </div>
      }
    >

        {/* Roaster Reputation Meter */}
        <section
          aria-label="Café Reputation"
          data-testid="market-reputation-bar"
          className="rounded-xl border border-[#2B1B17]/30 bg-[#F5E8CE] px-3.5 py-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
            <div className="flex items-center gap-2">
              <span className="font-display text-sm text-[#2B1B17]">
                Tier {repTier.tier} · {repTier.title}
              </span>
            </div>
            <span data-testid="market-reputation-value" className="font-mono-num text-[#5B4136]">
              ★ {reputation} / {REPUTATION_MAX} Rep
            </span>
          </div>

          <div className="relative mt-2 h-3 w-full overflow-hidden rounded-full border-2 border-[#2B1B17] bg-[#E8D7BC]">
            <div
              className="h-full bg-[#E8B931] transition-[width] duration-200"
              style={{ width: `${repPct}%` }}
            />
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

        {/* Bulletin Board Wholesale Orders */}
        <div className="mt-3.5 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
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
                data-testid={`market-order-${order.id}`}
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
                      <span className="text-[11px] font-extrabold text-[#8E650C]">
                        ★ Bourbon · 1.6×
                      </span>
                    )}
                    {isGeishaContract && (
                      <span className="text-[11px] font-extrabold text-[#8F4758]">
                        ✦ Geisha · 2.2×
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-[#5B4136]">
                    <span className="font-mono-num">
                      Need{' '}
                      <strong className="text-[#2B1B17]">
                        {order.requiredKg} kg {VARIETAL_CONFIG[order.varietal].shortName}
                      </strong>
                    </span>
                    {!order.completed && (
                      <span
                        className={`font-mono-num ${
                          canDeliverPrimary || canDeliverBourbonBonus
                            ? 'text-[#1C5D49]'
                            : 'text-[#8B3A22]'
                        }`}
                      >
                        · Have {primaryHave}/{order.requiredKg} kg
                        {primarySpecialtyHave > 0 && ` (★${primarySpecialtyHave})`}
                      </span>
                    )}
                    <span className="font-mono-num text-[#2B1B17]">
                      · +{order.rewardCoins}c (+{REPUTATION_GAIN_STANDARD} Rep)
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
                        data-testid={`market-deliver-specialty-${order.id}`}
                        onClick={() =>
                          fulfillOrder(order.id, {
                            varietal: order.varietal,
                            quality: 'specialty',
                          })
                        }
                        className="min-h-[38px] cursor-pointer rounded-xl border-2 border-[#2B1B17] bg-[#E8B931] px-3.5 py-1.5 text-xs font-extrabold whitespace-nowrap text-[#2B1B17] shadow-[0_2px_0_#2B1B17] hover:bg-[#F3C94C]"
                      >
                        ★ Specialty (+{specialtyPayout}c · +{REPUTATION_GAIN_SPECIALTY} Rep)
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!canDeliverPrimary}
                      data-testid={`market-deliver-${order.id}`}
                      onClick={() =>
                        fulfillOrder(order.id, {
                          varietal: order.varietal,
                          quality: 'standard',
                        })
                      }
                      className="terracotta-btn min-h-[40px] cursor-pointer rounded-xl px-4 py-1.5 text-xs font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                    >
                      Deliver (+{order.rewardCoins}c)
                    </button>
                    {canDeliverBourbonBonus && (
                      <button
                        type="button"
                        data-testid={`market-deliver-bourbon-${order.id}`}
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

          {/* Compact Roasted Stock Strip */}
          <div className="space-y-1 rounded-xl border-2 border-[#2B1B17] bg-[#FBF1DE] px-3.5 py-2.5 text-xs font-extrabold text-[#5B4136]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>Arabica Roasted</span>
              <span className="font-mono-num text-[#2B1B17]">
                L {inventory.roasted.light} · M {inventory.roasted.medium} · D{' '}
                {inventory.roasted.dark} kg
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#8E650C]">★ Yellow Bourbon</span>
              <span className="font-mono-num text-[#2B1B17]">
                L {inventory.bourbonRoasted.light} · M {inventory.bourbonRoasted.medium} · D{' '}
                {inventory.bourbonRoasted.dark} kg
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#8F4758]">✦ Geisha</span>
              <span className="font-mono-num text-[#2B1B17]">
                L {inventory.geishaRoasted.light} · M {inventory.geishaRoasted.medium} · D{' '}
                {inventory.geishaRoasted.dark} kg
              </span>
            </div>
            {houseBlendKg > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[#6E3E26]">
                <span>Highland House Blend (Regulars Favorite)</span>
                <span className="font-mono-num text-[#2B1B17]">{houseBlendKg} kg</span>
              </div>
            )}
            {totalSpecialtyKg > 0 && (
              <div className="border-t border-[#E6D4B7] pt-1 text-[11px] text-[#8E650C]">
                ★ Specialty Grade in Pack: {totalSpecialtyKg} kg (+40% payout · +2 Rep)
              </div>
            )}
            {peakRestedKg > 0 && (
              <div className="text-[11px] text-[#C4512D]">
                ★ Peak Rested in Pack: {peakRestedKg} kg (+15% freshness bonus)
              </div>
            )}
          </div>
        </div>
      </ModalFrame>
  );
}
