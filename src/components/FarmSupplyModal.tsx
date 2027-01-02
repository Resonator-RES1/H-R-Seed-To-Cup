import React, { useState } from 'react';
import {
  CONSTRUCTIBLE_BUILDING_IDS,
  ESTATE_BUILDING_BLUEPRINTS,
  HIGHLAND_INGA_MATURE_DAYS,
  HIGHLAND_INGA_SAPLING_COST,
} from '../data/estateBuildings';
import {
  HAND_TOOL_SPECS,
  HIGHLAND_ORE_PACK_QTY,
  HIGHLAND_ORE_SHOP_COST,
  HandToolKey,
  MACHINE_STATION_SPECS,
  MachineStationKey,
  STORAGE_MEDIUM_SPECS,
  StorageUpgradeKey,
} from '../data/hardwareTiers';
import { getSlotItemCount } from '../data/items';
import { getGlobalItemBreakdown } from '../sim/globalStorage';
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
  const [activeTab, setActiveTab] = useState<'seeds' | 'hardware' | 'buildings'>('seeds');
  const coins = useGameStore((s) => s.coins);
  const reputation = useGameStore((s) => s.reputation);
  const inventory = useGameStore((s) => s.inventory);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const chests = useGameStore((s) => s.chests);
  const storageContainers = useGameStore((s) => s.storageContainers);
  const buildingsState = useGameStore((s) => s.buildingsState);
  const toolTiers = useGameStore((s) => s.toolTiers);
  const machineTiers = useGameStore((s) => s.machineTiers);
  const storageTiers = useGameStore((s) => s.storageTiers);

  const buySeeds = useGameStore((s) => s.buySeeds);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const buyHighlandOre = useGameStore((s) => s.buyHighlandOre);
  const upgradeToolTier = useGameStore((s) => s.upgradeToolTier);
  const upgradeMachineTier = useGameStore((s) => s.upgradeMachineTier);
  const upgradeStorageTier = useGameStore((s) => s.upgradeStorageTier);
  const commissionBuilding = useGameStore((s) => s.commissionBuilding);
  const buyShadeTreeSapling = useGameStore((s) => s.buyShadeTreeSapling);
  const setSupplyModalOpen = useGameStore((s) => s.setSupplyModalOpen);

  const tier2Unlocked = reputation >= REPUTATION_TIER_2_MIN;
  const tier3Unlocked = reputation >= REPUTATION_TIER_3_MIN;
  const pools = { backpackSlots, chests, storageContainers };
  const woodBreakdown = getGlobalItemBreakdown(pools, 'wood');
  const stoneBreakdown = getGlobalItemBreakdown(pools, 'stone');
  const oreBreakdown = getGlobalItemBreakdown(pools, 'highland_ore');
  const woodCount = woodBreakdown.total;
  const stoneCount = stoneBreakdown.total;
  const oreCount = oreBreakdown.total;
  const hasStoredMaterials =
    woodBreakdown.storage > 0 || stoneBreakdown.storage > 0 || oreBreakdown.storage > 0;
  const saplingCount = getSlotItemCount(backpackSlots, 'highland_inga_sapling');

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

        {/* Segmented Tab Switcher */}
        <div className="mb-3 grid grid-cols-3 gap-1.5 border-b-2 border-[#D7C2A0] pb-2.5">
          <button
            type="button"
            data-testid="supply-tab-seeds"
            onClick={() => setActiveTab('seeds')}
            className={`min-h-[42px] cursor-pointer rounded-xl border-2 border-[#2B1B17] px-2.5 py-2 text-xs font-extrabold transition-colors ${
              activeTab === 'seeds'
                ? 'bg-[#C4512D] text-[#FFF9ED]'
                : 'bg-[#F1E3C6] text-[#2B1B17] hover:bg-[#FAF0DC]'
            }`}
          >
            Seeds &amp; Gear
          </button>
          <button
            type="button"
            data-testid="supply-tab-hardware"
            onClick={() => setActiveTab('hardware')}
            className={`min-h-[42px] cursor-pointer rounded-xl border-2 border-[#2B1B17] px-2.5 py-2 text-xs font-extrabold transition-colors ${
              activeTab === 'hardware'
                ? 'bg-[#C4512D] text-[#FFF9ED]'
                : 'bg-[#F1E3C6] text-[#2B1B17] hover:bg-[#FAF0DC]'
            }`}
          >
            Tools &amp; Hardware
          </button>
          <button
            type="button"
            data-testid="supply-tab-buildings"
            onClick={() => setActiveTab('buildings')}
            className={`min-h-[42px] cursor-pointer rounded-xl border-2 border-[#2B1B17] px-2.5 py-2 text-xs font-extrabold transition-colors ${
              activeTab === 'buildings'
                ? 'bg-[#C4512D] text-[#FFF9ED]'
                : 'bg-[#F1E3C6] text-[#2B1B17] hover:bg-[#FAF0DC]'
            }`}
          >
            Buildings &amp; Trees
          </button>
        </div>

        {activeTab === 'hardware' ? (
          <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            {/* Material Stock Strip + Highland Ore 4-Pack */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#EFE2C6] px-3 py-2 text-xs font-extrabold">
              <span className="font-mono-num text-[#5C4234]" data-testid="supply-materials-stock">
                Materials: {woodCount} Wood · {stoneCount} Stone · {oreCount} Ore
                {hasStoredMaterials ? ' · Pack + Storage' : ''}
              </span>
              <button
                type="button"
                disabled={coins < HIGHLAND_ORE_SHOP_COST}
                data-testid="supply-buy-ore"
                onClick={() => buyHighlandOre(1)}
                className="terracotta-btn min-h-[38px] cursor-pointer rounded-lg px-3 py-1 text-[11px] font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
              >
                Buy {HIGHLAND_ORE_PACK_QTY} Ore · {HIGHLAND_ORE_SHOP_COST}c
              </button>
            </div>

            <div className="pt-1 text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Hand Tool Upgrades (T1 → T3)
            </div>
            {(
              [
                ['hoe', 'Hoe'],
                ['wateringCan', 'Watering Can'],
                ['basket', 'Harvest Basket'],
                ['shears', 'Pruning Shears'],
                ['rake', 'Drying Rake'],
              ] as ReadonlyArray<[HandToolKey, string]>
            ).map(([toolId, label]) => {
              const tiers = HAND_TOOL_SPECS[toolId];
              const currentTier = toolTiers[toolId];
              const maxTier = tiers[tiers.length - 1]?.tier ?? currentTier;
              const nextSpec = tiers.find((t) => t.tier === currentTier + 1);
              const curSpec = tiers.find((t) => t.tier === currentTier) ?? tiers[0];
              const canAfford = nextSpec
                ? coins >= nextSpec.costCoins &&
                  woodCount >= nextSpec.costWood &&
                  stoneCount >= nextSpec.costStone &&
                  oreCount >= nextSpec.costOre &&
                  reputation >= (nextSpec.requiredRep ?? 0)
                : false;

              return (
                <article
                  key={toolId}
                  data-testid={`supply-tool-${toolId}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <h3 className="font-display text-sm font-extrabold text-[#2B1B17]">
                        {label}
                      </h3>
                      <span className="font-mono-num rounded bg-[#E8D7B7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#5C4234]">
                        Now T{currentTier}: {curSpec.name}
                      </span>
                    </div>
                    {nextSpec ? (
                      <>
                        <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                          Next T{nextSpec.tier} {nextSpec.name}: {nextSpec.summary}
                        </p>
                        <p className="font-mono-num mt-1 text-[11px] font-extrabold text-[#6E4730]">
                          Cost: {nextSpec.costCoins}c
                          {nextSpec.costWood > 0 ? ` · ${nextSpec.costWood} Wood` : ''}
                          {nextSpec.costStone > 0 ? ` · ${nextSpec.costStone} Stone` : ''}
                          {nextSpec.costOre > 0 ? ` · ${nextSpec.costOre} Ore` : ''}
                          {nextSpec.requiredRep ? ` · ${nextSpec.requiredRep}+ Rep` : ''}
                        </p>
                      </>
                    ) : (
                      <p className="mt-0.5 text-xs font-bold text-[#1C5D49]">{curSpec.summary}</p>
                    )}
                  </div>
                  {nextSpec ? (
                    <button
                      type="button"
                      disabled={!canAfford}
                      data-testid={`supply-upgrade-tool-${toolId}`}
                      onClick={() => upgradeToolTier(toolId)}
                      className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Upgrade T{nextSpec.tier}
                    </button>
                  ) : (
                    <span className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3 py-1.5 text-xs font-extrabold text-[#1C5D49]">
                      Max T{maxTier} ✓
                    </span>
                  )}
                </article>
              );
            })}

            <div className="pt-2 text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Processing &amp; Roasting Stations
            </div>
            {(
              [
                ['dryingBed', 'Drying Bed'],
                ['depulper', 'Depulper'],
                ['fermenter', 'Fermentation Tank'],
                ['huller', 'Parchment Huller'],
                ['roaster', 'Coffee Roaster'],
                ['cuppingTable', 'Cupping & Blending Table'],
              ] as ReadonlyArray<[MachineStationKey, string]>
            ).map(([stationId, label]) => {
              const tiers = MACHINE_STATION_SPECS[stationId];
              const currentTier = machineTiers[stationId];
              const maxTier = tiers[tiers.length - 1]?.tier ?? currentTier;
              const nextSpec = tiers.find((t) => t.tier === currentTier + 1);
              const curSpec = tiers.find((t) => t.tier === currentTier);
              const reqBld = nextSpec?.requiredBuilding;
              const bldOk = !reqBld || buildingsState[reqBld]?.status === 'built';
              const repOk = reputation >= (nextSpec?.requiredRep ?? 0);
              const canAfford =
                !!nextSpec &&
                bldOk &&
                repOk &&
                coins >= nextSpec.costCoins &&
                woodCount >= nextSpec.costWood &&
                stoneCount >= nextSpec.costStone &&
                oreCount >= nextSpec.costOre;

              return (
                <article
                  key={stationId}
                  data-testid={`supply-machine-${stationId}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#FAF0D1] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <h3 className="font-display text-sm font-extrabold text-[#2B1B17]">
                        {label}
                      </h3>
                      <span className="font-mono-num rounded bg-[#E8D7B7] px-1.5 py-0.5 text-[10px] font-extrabold text-[#5C4234]">
                        {curSpec ? `Now T${currentTier}: ${curSpec.name}` : 'Not Installed'}
                      </span>
                    </div>
                    {nextSpec ? (
                      <>
                        <p className="mt-0.5 text-xs font-bold text-[#5B4136]">
                          Next T{nextSpec.tier} {nextSpec.name}: {nextSpec.summary}
                        </p>
                        <p className="font-mono-num mt-1 text-[11px] font-extrabold text-[#6E4730]">
                          Cost: {nextSpec.costCoins}c
                          {nextSpec.costWood > 0 ? ` · ${nextSpec.costWood} Wood` : ''}
                          {nextSpec.costStone > 0 ? ` · ${nextSpec.costStone} Stone` : ''}
                          {nextSpec.costOre > 0 ? ` · ${nextSpec.costOre} Ore` : ''}
                          {reqBld && !bldOk
                            ? ` · Needs ${ESTATE_BUILDING_BLUEPRINTS[reqBld].name}`
                            : ''}
                          {nextSpec.requiredRep && !repOk ? ` · ${nextSpec.requiredRep}+ Rep` : ''}
                        </p>
                      </>
                    ) : (
                      <p className="mt-0.5 text-xs font-bold text-[#1C5D49]">{curSpec?.summary}</p>
                    )}
                  </div>
                  {nextSpec ? (
                    <button
                      type="button"
                      disabled={!canAfford}
                      data-testid={`supply-upgrade-machine-${stationId}`}
                      onClick={() => upgradeMachineTier(stationId)}
                      className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {currentTier === 0 ? `Install T1` : `Upgrade T${nextSpec.tier}`}
                    </button>
                  ) : (
                    <span className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3 py-1.5 text-xs font-extrabold text-[#1C5D49]">
                      Max T{maxTier} ✓
                    </span>
                  )}
                </article>
              );
            })}

            <div className="pt-2 text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Freshness &amp; Aging Storage Mediums
            </div>
            {(
              [
                ['general', 'Farm Storage Chests'],
                ['greenStorage', 'Wet Mill Green Storage'],
                ['oakCask', 'Oak Aging Cask Rack'],
                ['roastedPantry', 'Cabin Roasted Pantry'],
              ] as ReadonlyArray<[StorageUpgradeKey, string]>
            ).map(([storageId, label]) => {
              const tiers = STORAGE_MEDIUM_SPECS[storageId];
              const currentTier = storageTiers[storageId];
              const maxTier = tiers[tiers.length - 1]?.tier ?? currentTier;
              const nextSpec = tiers.find((t) => t.tier === currentTier + 1);
              const curSpec = tiers.find((t) => t.tier === currentTier);
              const reqBld = nextSpec?.requiredBuilding;
              const bldOk = !reqBld || buildingsState[reqBld]?.status === 'built';
              const repOk = reputation >= (nextSpec?.requiredRep ?? 0);
              const canAfford =
                !!nextSpec &&
                bldOk &&
                repOk &&
                coins >= nextSpec.costCoins &&
                woodCount >= nextSpec.costWood &&
                stoneCount >= nextSpec.costStone &&
                oreCount >= nextSpec.costOre;

              return (
                <article
                  key={storageId}
                  data-testid={`supply-storage-${storageId}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#EDF3E4] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-1.5">
                      <h3 className="font-display text-sm font-extrabold text-[#2B1B17]">
                        {label}
                      </h3>
                      <span className="font-mono-num rounded bg-[#D6E8C8] px-1.5 py-0.5 text-[10px] font-extrabold text-[#1C5D49]">
                        {curSpec ? `Now T${currentTier}: ${curSpec.name}` : 'Not Installed'}
                      </span>
                    </div>
                    {nextSpec ? (
                      <>
                        <p className="mt-0.5 text-xs font-bold text-[#485E43]">
                          Next T{nextSpec.tier} {nextSpec.name}: {nextSpec.summary}
                        </p>
                        <p className="font-mono-num mt-1 text-[11px] font-extrabold text-[#5C4234]">
                          Cost: {nextSpec.costCoins}c
                          {nextSpec.costWood > 0 ? ` · ${nextSpec.costWood} Wood` : ''}
                          {nextSpec.costStone > 0 ? ` · ${nextSpec.costStone} Stone` : ''}
                          {nextSpec.costOre > 0 ? ` · ${nextSpec.costOre} Ore` : ''}
                          {reqBld && !bldOk
                            ? ` · Needs ${ESTATE_BUILDING_BLUEPRINTS[reqBld].name}`
                            : ''}
                          {nextSpec.requiredRep && !repOk ? ` · ${nextSpec.requiredRep}+ Rep` : ''}
                        </p>
                      </>
                    ) : (
                      <p className="mt-0.5 text-xs font-bold text-[#1C5D49]">{curSpec?.summary}</p>
                    )}
                  </div>
                  {nextSpec ? (
                    <button
                      type="button"
                      disabled={!canAfford}
                      data-testid={`supply-upgrade-storage-${storageId}`}
                      onClick={() => upgradeStorageTier(storageId)}
                      className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-3.5 py-2 text-xs font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {currentTier === 0 ? `Install T1` : `Upgrade T${nextSpec.tier}`}
                    </button>
                  ) : (
                    <span className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3 py-1.5 text-xs font-extrabold text-[#1C5D49]">
                      Max T{maxTier} ✓
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        ) : activeTab === 'buildings' ? (
          <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              <span>West Processing Terrace Construction</span>
              <span className="font-mono-num text-[#5C4234] normal-case" data-testid="supply-buildings-stock">
                Stock: {woodCount} Wood · {stoneCount} Stone
                {woodBreakdown.storage > 0 || stoneBreakdown.storage > 0 ? ' · Pack + Storage' : ''}
              </span>
            </div>

            {CONSTRUCTIBLE_BUILDING_IDS.map((id) => {
              const bp = ESTATE_BUILDING_BLUEPRINTS[id];
              const prog = buildingsState[id];
              const canAfford =
                coins >= bp.costCoins &&
                woodCount >= bp.costWood &&
                stoneCount >= bp.costStone;

              return (
                <article
                  key={id}
                  data-testid={`supply-building-${id}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                        {bp.name}
                      </h3>
                      <span className="font-mono-num text-xs font-bold text-[#6E4730]">
                        · {bp.buildDays}d build · {bp.exteriorSize.cols}×{bp.exteriorSize.rows} lot
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-[#5B4136]">{bp.role}</p>
                    <p className="font-mono-num mt-1 text-[11px] font-extrabold text-[#6E4730]">
                      Cost: {bp.costCoins}c · {bp.costWood} Wood · {bp.costStone} Stone
                    </p>
                  </div>

                  {prog.status === 'built' ? (
                    <span
                      data-testid={`supply-building-built-${id}`}
                      className="rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2 text-xs font-extrabold text-[#1C5D49]"
                    >
                      Built ✓
                    </span>
                  ) : prog.status === 'constructing' ? (
                    <span
                      data-testid={`supply-building-constructing-${id}`}
                      className="rounded-xl border-2 border-[#2B1B17] bg-[#F6DFB0] px-3.5 py-2 text-xs font-extrabold text-[#8A4717]"
                    >
                      Building · {prog.daysRemaining}d left
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      data-testid={`supply-commission-${id}`}
                      onClick={() => commissionBuilding(id)}
                      className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                    >
                      Commission
                    </button>
                  )}
                </article>
              );
            })}

            <div className="pt-2 text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Agroforestry Shade Canopy
            </div>

            <article className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-[#2B1B17] bg-[#EDF3E4] p-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="font-display text-base font-extrabold text-[#2B1B17]">
                    Highland Inga Sapling
                  </h3>
                  <span className="font-mono-num text-xs font-bold text-[#2E5A38]">
                    · In Pack: {saplingCount}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-[#485E43]">
                  Matures over {HIGHLAND_INGA_MATURE_DAYS} days into a 3×3 dappled shade canopy for
                  surrounding coffee rows.
                </p>
              </div>
              <button
                type="button"
                disabled={coins < HIGHLAND_INGA_SAPLING_COST}
                data-testid="supply-buy-inga-sapling"
                onClick={() => buyShadeTreeSapling(1)}
                className="terracotta-btn min-h-[42px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold tabular-nums whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
              >
                Buy · {HIGHLAND_INGA_SAPLING_COST}c
              </button>
            </article>
          </div>
        ) : (
        /* Seeds & 5 Live Farm Upgrades */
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
        )}
      </ModalFrame>
  );
}
