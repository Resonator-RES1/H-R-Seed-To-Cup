import React, { useEffect, useSyncExternalStore } from 'react';
import { getTuning, subscribeTuning } from '../config/tuning';
import {
  ITEM_REGISTRY,
  getToolKindForItem,
  getUsedSlotCount,
  isSeedItem,
} from '../data/items';
import { formatBuffDuration, formatClock, getHotbarRowCount } from '../engine/simulation';
import {
  HOTBAR_SLOTS,
  MIN_ZOOM,
  WeatherType,
  formatSeasonName,
} from '../engine/worldConfig';
import { isAnyFullModalOpen, useGameStore } from '../state/gameStore';
import { getWorldMap } from '../data/maps/mapRegistry';
import { HAND_TOOL_SPECS } from '../data/hardwareTiers';
import { BackpackModal } from './BackpackModal';
import { CabinModal } from './CabinModal';
import { ChestModal } from './ChestModal';
import { CityModal } from './CityModal';
import { CuppingTableModal } from './CuppingTableModal';
import { DevTuningDrawer } from './DevTuningDrawer';
import { DialogueModal } from './DialogueModal';
import { DryingRackModal } from './DryingRackModal';
import { EstateMapModal } from './EstateMapModal';
import { FarmSupplyModal } from './FarmSupplyModal';
import { FieldJournalModal } from './FieldJournalModal';
import { BackpackIcon, ItemIcon } from './ItemIcons';
import { MarketStallModal } from './MarketStallModal';
import { PauseModal } from './PauseModal';
import { RoasterModal } from './RoasterModal';
import { SlotShorthand } from './SlotShorthand';
import { TileInspectCard } from './TileInspectCard';
import { TypedStorageModal } from './TypedStorageModal';
import { WetMillModal } from './WetMillModal';
import {
  CoffeeCupIcon,
  CoinIcon,
  SeasonEmblem,
  WeatherIcon,
} from './ToolIcons';

const WEATHER_LABELS: Record<WeatherType, string> = {
  sunny: 'Sunny',
  misty: 'Misty',
  rainy: 'Rainy',
};

const HOTBAR_KEY_LABELS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export function FarmHUD() {
  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const timeMinutes = useGameStore((s) => s.timeMinutes);
  const weather = useGameStore((s) => s.weather);
  const energy = useGameStore((s) => s.energy);
  const maxEnergy = useGameStore((s) => s.maxEnergy);
  const coins = useGameStore((s) => s.coins);
  const backpackCapacity = useGameStore((s) => s.backpackCapacity);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const activeHotbarRow = useGameStore((s) => s.activeHotbarRow);
  const activeHotbarCol = useGameStore((s) => s.activeHotbarCol);
  const inventory = useGameStore((s) => s.inventory);
  const caffeinatedMinutesRemaining = useGameStore((s) => s.caffeinatedMinutesRemaining);
  const waterLevel = useGameStore((s) => s.waterLevel);
  const maxWaterLevel = useGameStore((s) => s.maxWaterLevel);
  const activeMapId = useGameStore((s) => s.activeMapId);
  const gamePhase = useGameStore((s) => s.gamePhase);
  const sleepModalOpen = useGameStore((s) => s.sleepModalOpen);
  const roasterModalOpen = useGameStore((s) => s.roasterModalOpen);
  const cityModalOpen = useGameStore((s) => s.cityModalOpen);
  const marketModalOpen = useGameStore((s) => s.marketModalOpen);
  const supplyModalOpen = useGameStore((s) => s.supplyModalOpen);
  const journalModalOpen = useGameStore((s) => s.journalModalOpen);
  const activeDialogueRegularId = useGameStore((s) => s.activeDialogueRegularId);
  const backpackModalOpen = useGameStore((s) => s.backpackModalOpen);
  const activeChestId = useGameStore((s) => s.activeChestId);
  const activeDryingRackId = useGameStore((s) => s.activeDryingRackId);
  const activeWetMillStation = useGameStore((s) => s.activeWetMillStation);
  const activeTypedStorage = useGameStore((s) => s.activeTypedStorage);
  const cuppingModalOpen = useGameStore((s) => s.cuppingModalOpen);
  const mapModalOpen = useGameStore((s) => s.mapModalOpen);
  const isClockPaused = useGameStore((s) => isAnyFullModalOpen(s));
  const toolTiers = useGameStore((s) => s.toolTiers);
  const placementItemId = useGameStore((s) => s.placementItemId);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const saveToastMessage = useGameStore((s) => s.saveToastMessage);
  const muted = useGameStore((s) => s.muted);
  const zoom = useGameStore((s) => s.zoom);

  const selectHotbarCol = useGameStore((s) => s.selectHotbarCol);
  const stepHotbarCol = useGameStore((s) => s.stepHotbarCol);
  const cycleHotbarRow = useGameStore((s) => s.cycleHotbarRow);
  const cycleSeedVarietal = useGameStore((s) => s.cycleSeedVarietal);
  const setGamePhase = useGameStore((s) => s.setGamePhase);
  const setBackpackModalOpen = useGameStore((s) => s.setBackpackModalOpen);
  const setMapModalOpen = useGameStore((s) => s.setMapModalOpen);
  const cancelPlacementMode = useGameStore((s) => s.cancelPlacementMode);
  const adjustZoom = useGameStore((s) => s.adjustZoom);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const clearToast = useGameStore((s) => s.clearToast);
  const clearSaveToast = useGameStore((s) => s.clearSaveToast);
  const tuning = useSyncExternalStore(subscribeTuning, getTuning, getTuning);

  useEffect(() => {
    document.body.dataset.state = gamePhase;
  }, [gamePhase]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      clearToast();
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage, clearToast]);

  useEffect(() => {
    if (!saveToastMessage) return;
    const timer = window.setTimeout(() => {
      clearSaveToast();
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [saveToastMessage, clearSaveToast]);

  const isCopperCan = toolTiers.wateringCan >= 2 || inventory.upgrades.copperWateringCan;
  const usedBagSlots = getUsedSlotCount(backpackSlots);
  const rowCount = getHotbarRowCount(backpackCapacity);
  const safeRow = Math.min(activeHotbarRow, Math.max(0, rowCount - 1));
  const rowStartIdx = safeRow * HOTBAR_SLOTS;
  const visibleHotbarSlots = Array.from(
    { length: HOTBAR_SLOTS },
    (_, col) => backpackSlots[rowStartIdx + col] ?? null
  );
  const equippedSlot = visibleHotbarSlots[activeHotbarCol] ?? null;
  const equippedDef = equippedSlot ? ITEM_REGISTRY[equippedSlot.itemId] : null;
  const equippedToolKind = getToolKindForItem(equippedSlot?.itemId);
  const equippedIsSeed = equippedSlot !== null && isSeedItem(equippedSlot.itemId);

  const getToolTierEntry = (toolKind: ReturnType<typeof getToolKindForItem>) => {
    if (!toolKind || toolKind === 'pickaxe') return null;
    const key =
      toolKind === 'watering_can'
        ? 'wateringCan'
        : toolKind === 'harvest_basket'
          ? 'basket'
          : toolKind;
    const tier = toolTiers[key];
    const spec = HAND_TOOL_SPECS[key].find((s) => s.tier === tier);
    return { tier, spec };
  };

  const equippedToolInfo = getToolTierEntry(equippedToolKind);

  const activeName = equippedDef
    ? equippedSlot?.customBlendName ?? equippedToolInfo?.spec?.name ?? equippedDef.name
    : 'Empty Slot';

  const activeSubHint = equippedDef
    ? equippedToolKind === 'watering_can'
      ? `${equippedToolInfo?.spec?.summary ?? 'Waters tilled soil'} · ${waterLevel}/${maxWaterLevel} water`
      : equippedToolInfo?.spec
        ? equippedToolInfo.spec.summary
        : equippedIsSeed
          ? `${equippedSlot?.qty ?? 0} in pouch · Press Q to cycle seeds`
          : equippedDef.placeable
            ? 'Click or Space to place · Right-Click / Esc cancels'
            : equippedDef.description
    : 'Equip tools, seeds, or placeables from Field Journal (I)';

  const energyPct = Math.max(0, Math.min(100, Math.round((energy / maxEnergy) * 100)));
  const waterPct = Math.max(0, Math.min(100, Math.round((waterLevel / maxWaterLevel) * 100)));

  const totalCherriesKg =
    inventory.cherriesKg + inventory.bourbonCherriesKg + inventory.geishaCherriesKg;
  const totalGreenKg =
    inventory.greenBeansKg + inventory.bourbonGreenBeansKg + inventory.geishaGreenBeansKg;
  const totalLightKg =
    inventory.roasted.light + inventory.bourbonRoasted.light + inventory.geishaRoasted.light;
  const totalMediumKg =
    inventory.roasted.medium + inventory.bourbonRoasted.medium + inventory.geishaRoasted.medium;
  const totalDarkKg =
    inventory.roasted.dark + inventory.bourbonRoasted.dark + inventory.geishaRoasted.dark;
  const totalSeeds =
    inventory.arabicaSeeds + inventory.bourbonSeeds + inventory.geishaSeeds;

  const placementItemDef = placementItemId ? ITEM_REGISTRY[placementItemId] : null;

  if (gamePhase === 'title') {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* TOP-LEFT: Botanical Roaster Almanac Card */}
      <div className="fixed top-2.5 left-2.5 flex flex-col items-start gap-2 sm:top-4 sm:left-4">
        <section
          aria-label="Season, Day, and Energy Status"
          className="journal-sheet pointer-events-auto w-[198px] rounded-2xl px-3 py-2 sm:w-[308px] sm:px-3.5 sm:py-2.5"
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#2B1B17] sm:text-[13px]">
            <div className="flex min-w-0 items-center gap-1.5">
              <SeasonEmblem season={season} className="h-4 w-4 shrink-0" />
              <span className="font-mono-num whitespace-nowrap" data-testid="hud-day-clock">
                {formatSeasonName(season)} · Day {seasonDay} · {formatClock(timeMinutes)}
              </span>
              {isClockPaused && (
                <span
                  data-testid="hud-clock-paused"
                  className="font-mono-num text-[10px] font-black tracking-wider text-[#C4512D] uppercase"
                >
                  Paused
                </span>
              )}
            </div>
            <span
              data-testid="hud-weather"
              className="hidden items-center gap-1 text-[11px] font-bold text-[#5C4234] sm:inline-flex"
            >
              <WeatherIcon weather={weather} className="h-4 w-4 shrink-0" />
              {WEATHER_LABELS[weather]}
            </span>
          </div>

          <div
            data-testid="hud-location"
            className="mt-0.5 flex items-center justify-between text-[10px] font-bold tracking-wide text-[#5C4234] sm:text-[11px]"
          >
            <span>{getWorldMap(activeMapId).name}</span>
            <span className="hidden text-[#8B6B4F] sm:inline">
              {activeMapId === 'hillside_farm'
                ? 'West ← Terrace · East → Village'
                : activeMapId === 'processing_terrace'
                  ? 'East Bridge → Farm'
                  : activeMapId === 'highland_town'
                    ? 'West Trail ← Farm'
                    : 'Step on mat ↓ to exit'}
            </span>
          </div>

          <div className="journal-divider my-1.5 sm:my-2" />

          <div className="flex items-center gap-2">
            <CoffeeCupIcon className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold tracking-wide text-[#5C4234] sm:text-[11px]">
                <span>Energy</span>
                <span className="font-mono-num font-bold text-[#2B1B17]" data-testid="hud-energy">
                  {Math.round(energy)}/{maxEnergy}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[#2B1B17] bg-[#E7D6B8] sm:h-3">
                <div
                  className="h-full bg-gradient-to-r from-[#C4512D] to-[#DF6B3F] transition-[width] duration-150"
                  style={{ width: `${energyPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {caffeinatedMinutesRemaining > 0 && (
          <div
            data-testid="hud-caffeinated-buff"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#F2C957] px-3 py-1 text-xs font-extrabold text-[#2B1B17] shadow-[0_2px_0_#2B1B17]"
          >
            <CoffeeCupIcon className="h-4 w-4 shrink-0" />
            <span className="font-mono-num whitespace-nowrap">
              +{Math.round((tuning.caffeinatedSpeedMult - 1) * 100)}% Speed ·{' '}
              {formatBuffDuration(caffeinatedMinutesRemaining)}
            </span>
          </div>
        )}
      </div>

      {/* PLACEMENT MODE BANNER */}
      {placementItemDef && (
        <div
          data-testid="placement-banner"
          className="journal-sheet pointer-events-auto fixed top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold text-[#2B1B17] sm:top-4 sm:text-sm"
        >
          <ItemIcon itemId={placementItemDef.id} className="h-6 w-6 shrink-0" />
          <div className="whitespace-nowrap">
            <span className="font-display">Placing {placementItemDef.name}</span>
            <span className="ml-2 hidden text-xs font-semibold text-[#5C4234] sm:inline">
              Click / Space to Place · Esc / Right-Click Cancel
            </span>
          </div>
          <button
            type="button"
            data-testid="placement-cancel-btn"
            onClick={() => cancelPlacementMode()}
            className="journal-btn cursor-pointer rounded-lg px-2.5 py-1 text-xs font-extrabold"
          >
            Cancel
          </button>
        </div>
      )}

      {/* TOP-CENTER TOAST FEEDBACK */}
      {toastMessage && !placementItemDef && (
        <div
          role="status"
          data-testid="hud-toast"
          className="journal-sheet pointer-events-none fixed top-24 left-1/2 z-40 -translate-x-1/2 rounded-xl px-4 py-2 text-center text-xs font-extrabold text-[#255C46] whitespace-nowrap sm:top-4 sm:text-sm"
        >
          {toastMessage}
        </div>
      )}

      {/* TOP-RIGHT: Roastery Ledger & Utility Buttons */}
      <div className="fixed top-2.5 right-2.5 flex flex-col items-end gap-2 sm:top-4 sm:right-4">
        <div className="pointer-events-auto flex items-start gap-1.5 sm:gap-2">
          <section
            aria-label="Coins and Coffee Stock"
            className="journal-sheet flex w-[158px] flex-col gap-1 rounded-2xl px-2.5 py-2 text-[#2B1B17] sm:w-auto sm:min-w-[218px] sm:gap-1.5 sm:px-3.5 sm:py-2.5"
          >
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold sm:text-[15px]">
              <span className="flex items-center gap-1.5">
                <CoinIcon className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                <span className="hidden text-xs font-bold text-[#5C4234] sm:inline">Treasury</span>
              </span>
              <span className="font-mono-num whitespace-nowrap font-bold" data-testid="hud-coins">
                {coins}c
              </span>
            </div>

            <div className="journal-divider" />

            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-bold sm:gap-3 sm:text-xs">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[#5C4234]">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full border border-[#2B1B17] ${
                      inventory.geishaCherriesKg > 0
                        ? 'bg-[#F2C9D0]'
                        : inventory.bourbonCherriesKg > 0
                          ? 'bg-[#E8B931]'
                          : 'bg-[#D63C2B]'
                    }`}
                  />
                  <span className="sm:hidden">Chr</span>
                  <span className="hidden sm:inline">Cherries</span>
                </span>
                <span className="font-mono-num whitespace-nowrap font-bold" data-testid="hud-cherries">
                  {totalCherriesKg} kg
                </span>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[#5C4234]">
                  <span className="h-2 w-2 shrink-0 rounded-full border border-[#2B1B17] bg-[#D9B86A]" />
                  <span className="sm:hidden">Grn</span>
                  <span className="hidden sm:inline">Green</span>
                </span>
                <span className="font-mono-num whitespace-nowrap font-bold" data-testid="hud-green-beans">
                  {totalGreenKg} kg
                </span>
              </div>
            </div>

            <div className="journal-divider opacity-65" />

            <div
              data-testid="hud-roasted"
              className="flex items-center justify-between gap-1 text-[10px] font-bold sm:text-xs"
            >
              <span className="text-[#5C4234]">
                <span className="sm:hidden">Rst</span>
                <span className="hidden sm:inline">Roasted</span>
              </span>
              <div className="font-mono-num flex items-center gap-1.5 font-bold sm:gap-2">
                <span title="Light Roast (kg)" className="flex items-center gap-0.5">
                  <span className="inline-block h-2 w-2 rounded-full border border-[#2B1B17] bg-[#E5BC74]" />
                  L:{totalLightKg}
                </span>
                <span title="Medium Roast (kg)" className="flex items-center gap-0.5">
                  <span className="inline-block h-2 w-2 rounded-full border border-[#2B1B17] bg-[#C96838]" />
                  M:{totalMediumKg}
                </span>
                <span title="Dark Roast (kg)" className="flex items-center gap-0.5">
                  <span className="inline-block h-2 w-2 rounded-full border border-[#2B1B17] bg-[#5B3526]" />
                  D:{totalDarkKg}
                </span>
              </div>
            </div>
          </section>

          <div className="flex flex-col gap-1.5">
            {/* Field Journal / Satchel Button */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-backpack-btn"
              aria-label="Open Field Journal and Crafting"
              title={`Field Journal & Crafting (I / B) — ${usedBagSlots}/${backpackCapacity}`}
              onClick={(e) => {
                e.currentTarget.blur();
                setBackpackModalOpen(!backpackModalOpen);
              }}
              className="journal-btn relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#2B1B17] sm:h-10 sm:w-10"
            >
              <BackpackIcon className="h-5 w-5 sm:h-6 sm:w-6" />
              <span className="font-mono-num absolute -right-1 -bottom-1 rounded border border-[#2B1B17] bg-[#5B3A29] px-1 text-[8px] leading-tight font-bold text-[#FBF3E2]">
                {usedBagSlots}
              </span>
            </button>

            {/* Estate & Village Map Button (M) */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-map-btn"
              aria-label="Open Estate and Village Map"
              title="Estate & Village Map (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                setMapModalOpen(!mapModalOpen);
              }}
              className="journal-btn flex min-h-[42px] min-w-[42px] cursor-pointer items-center justify-center rounded-xl text-[#2B1B17]"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="#2B1B17"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
                <line x1="9" y1="3" x2="9" y2="18" />
                <line x1="15" y1="6" x2="15" y2="21" />
              </svg>
            </button>

            {/* Mute Button */}
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              title="Mute / Unmute (Shift+M)"
              onClick={(e) => {
                e.currentTarget.blur();
                toggleMute();
              }}
              className="journal-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#2B1B17] sm:h-10 sm:w-10"
            >
              {muted ? (
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 sm:h-5 sm:w-5"
                  fill="none"
                  stroke="#2B1B17"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 sm:h-5 sm:w-5"
                  fill="none"
                  stroke="#2B1B17"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.5 8.5a5 5 0 010 7" />
                  <path d="M18.8 5.5a9 9 0 010 13" />
                </svg>
              )}
            </button>

            {/* Pause Menu Button */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-pause-btn"
              aria-label="Pause game"
              title="Pause (P / Esc)"
              onClick={(e) => {
                e.currentTarget.blur();
                setGamePhase(gamePhase === 'paused' ? 'playing' : 'paused');
              }}
              className="journal-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#2B1B17] sm:h-10 sm:w-10"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="#2B1B17">
                <rect x="6" y="5" width="4" height="14" rx="1.2" />
                <rect x="14" y="5" width="4" height="14" rx="1.2" />
              </svg>
            </button>
          </div>
        </div>

        {saveToastMessage && (
          <div
            role="status"
            data-testid="hud-save-toast"
            className="pointer-events-none rounded-xl border-2 border-[#2B1B17] bg-[#DCE8CD] px-3 py-1 text-xs font-extrabold text-[#255C46] shadow-[0_2px_0_#2B1B17]"
          >
            {saveToastMessage}
          </div>
        )}
      </div>

      {/* BOTTOM-CENTER: Floating Active-Item Nameplate + Carved Walnut Unified 10-Slot Hotbar */}
      <div className="pointer-events-none fixed bottom-2.5 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:bottom-3.5">
        {/* Compact Floating Active-Item Nameplate (replaces bulky bottom-left hint box) */}
        <div
          data-testid="hotbar-nameplate"
          className="journal-sheet pointer-events-auto flex items-center gap-2 rounded-xl px-3 py-1 text-xs"
        >
          <span className="font-display font-bold text-[#2B1B17]">{activeName}</span>
          <span className="hidden text-[#9E8465] sm:inline">·</span>
          <span className="hidden max-w-[300px] truncate text-[11px] font-semibold text-[#5C4234] sm:inline">
            {activeSubHint}
          </span>
          {equippedIsSeed && totalSeeds > 0 && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="seed-varietal-toggle"
              onClick={(e) => {
                e.currentTarget.blur();
                cycleSeedVarietal();
              }}
              className="ml-1 cursor-pointer rounded-md border border-[#2B1B17] bg-[#F1E3C6] px-1.5 py-0.5 text-[10px] font-extrabold text-[#2B1B17] hover:bg-[#FFF9ED]"
              title="Jump to next carried seed pouch (Q)"
            >
              Q ⇄
            </button>
          )}
        </div>

        {/* Unified 10-Slot Carved Walnut Hotbar */}
        <nav
          aria-label="Unified 10-Slot Hotbar"
          data-testid="unified-hotbar"
          onWheel={(e) => {
            e.stopPropagation();
            if (e.deltaY === 0) return;
            stepHotbarCol(e.deltaY > 0 ? 1 : -1);
          }}
          className="walnut-tray pointer-events-auto relative flex items-center gap-1 rounded-2xl px-2 py-1.5 sm:gap-1.5 sm:px-2.5 sm:py-2"
        >
          {/* Decorative brass corner pins */}
          <span className="brass-pin pointer-events-none absolute top-1.5 left-1.5 hidden sm:block" />
          <span className="brass-pin pointer-events-none absolute top-1.5 right-1.5 hidden sm:block" />

          {/* Row Switch Tab when Large Backpack unlocks Row II */}
          {rowCount > 1 && (
            <button
              type="button"
              tabIndex={-1}
              data-testid="hotbar-row-toggle"
              title="Cycle active hotbar row (Tab / Shift+Tab)"
              onClick={(e) => {
                e.currentTarget.blur();
                cycleHotbarRow(1);
              }}
              className="mr-0.5 flex h-11 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-[#2B1B17] bg-[#D9A441] px-1.5 text-[10px] leading-tight font-extrabold text-[#2B1B17] shadow-[0_2px_0_#2B1B17] hover:bg-[#ECC065] sm:h-13 sm:px-2"
            >
              <span className="font-display text-[11px]">{safeRow === 0 ? 'I' : 'II'}</span>
              <span className="text-[8px] tracking-tight opacity-85">TAB</span>
            </button>
          )}

          {visibleHotbarSlots.map((slot, col) => {
            const isActive = col === activeHotbarCol;
            const keyLabel = HOTBAR_KEY_LABELS[col];
            const itemDef = slot ? ITEM_REGISTRY[slot.itemId] : null;
            const toolKind = getToolKindForItem(slot?.itemId);
            const isWaterCan = toolKind === 'watering_can';
            const slotToolInfo = getToolTierEntry(toolKind);
            const isSeedSlot = slot !== null && isSeedItem(slot.itemId);
            const isSpecialty = slot?.quality === 'specialty' || slot?.grade === 'specialty';
            const isEvenlyCured = slot?.evenlyDried === true;
            const slotTitle = itemDef
              ? `[${keyLabel}] ${
                  slot?.customBlendName ?? slotToolInfo?.spec?.name ?? itemDef.name
                }${slot && !toolKind ? ` (${slot.qty}${itemDef.unit === 'kg' ? ' kg' : ''})` : ''}`
              : `[${keyLabel}] Empty Slot`;

            return (
              <button
                key={col}
                type="button"
                tabIndex={-1}
                data-testid={`hotbar-slot-${col}`}
                aria-label={slotTitle}
                aria-pressed={isActive}
                title={slotTitle}
                onClick={(e) => {
                  e.currentTarget.blur();
                  selectHotbarCol(col);
                }}
                className={`hotbar-slot relative flex h-11 w-10 cursor-pointer flex-col items-center justify-center rounded-xl border-2 sm:h-13 sm:w-12 ${
                  isActive
                    ? '-translate-y-1 border-[#F3CF7A] bg-[#FBF3E2] shadow-[0_0_0_2px_#2B1B17,0_3px_0_#2B1B17]'
                    : 'border-[#2B1B17] bg-[#EAD9B8] hover:bg-[#F7ECDA]'
                }`}
              >
                {/* Keycap number top-left */}
                <span
                  className={`font-mono-num absolute top-0.5 left-1 text-[9px] leading-none font-bold ${
                    isActive ? 'text-[#C4512D]' : 'text-[#6A4E3B]'
                  }`}
                >
                  {keyLabel}
                </span>

                {/* Upgraded Hand Tool Tier Emblem (T2 / T3) */}
                {slotToolInfo && slotToolInfo.tier >= 2 && (
                  <span
                    title={slotToolInfo.spec?.name ?? `Tier ${slotToolInfo.tier}`}
                    className="font-mono-num absolute top-0.5 right-0.5 rounded bg-[#2B1B17] px-0.5 text-[7px] leading-tight font-bold text-[#F5C16C]"
                  >
                    T{slotToolInfo.tier}
                  </span>
                )}

                {/* At-a-glance coffee shorthand (Process dot, Specialty ★, Freshness pip) */}
                {slot && (
                  <SlotShorthand
                    slot={slot}
                    hideStar={Boolean(slotToolInfo && slotToolInfo.tier >= 2)}
                    hasTopLeftKeycap={true}
                  />
                )}

                {slot && (
                  <ItemIcon
                    itemId={slot.itemId}
                    copperCan={isCopperCan}
                    active={false}
                    className="h-7 w-7 sm:h-8 sm:w-8"
                  />
                )}

                {/* Watering Can live fill gauge */}
                {isWaterCan && (
                  <div
                    className="absolute right-1 bottom-1 left-1 h-1.5 overflow-hidden rounded-full border border-[#2B1B17] bg-[#D9C7A5]"
                    aria-label={`Water level ${waterPct}%`}
                  >
                    <div className="h-full bg-[#4EA1D3]" style={{ width: `${waterPct}%` }} />
                  </div>
                )}

                {/* Stack count for non-tool items */}
                {slot && !toolKind && (
                  <span
                    data-testid={isSeedSlot ? 'hud-seeds' : undefined}
                    className="font-mono-num absolute right-0.5 bottom-0.5 rounded bg-[#2B1B17]/90 px-1 text-[9px] leading-tight font-bold text-[#FBF3E2]"
                  >
                    {slot.qty}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* BOTTOM-RIGHT: Compact Zoom Toggle */}
      <div
        aria-label="Camera Zoom Controls"
        className="journal-sheet pointer-events-auto fixed right-3 bottom-24 flex items-center gap-1 rounded-xl p-1 sm:right-4 sm:bottom-3.5"
      >
        <button
          type="button"
          tabIndex={-1}
          aria-label="Zoom out"
          disabled={zoom <= MIN_ZOOM + 0.01}
          onClick={(e) => {
            e.currentTarget.blur();
            adjustZoom(-0.2);
          }}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[#2B1B17] bg-[#F1E3C6] text-base font-extrabold text-[#2B1B17] hover:bg-[#FFF9ED] disabled:cursor-not-allowed disabled:opacity-45"
        >
          −
        </button>
        <span
          data-testid="hud-zoom"
          className="font-mono-num min-w-[42px] text-center text-[11px] font-bold text-[#2B1B17]"
        >
          {zoom.toFixed(2)}×
        </span>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Zoom in"
          disabled={zoom >= tuning.maxZoom - 0.01}
          onClick={(e) => {
            e.currentTarget.blur();
            adjustZoom(0.2);
          }}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[#2B1B17] bg-[#F1E3C6] text-base font-extrabold text-[#2B1B17] hover:bg-[#FFF9ED] disabled:cursor-not-allowed disabled:opacity-45"
        >
          +
        </button>
      </div>

      {/* NON-BLOCKING FIELD INSPECT CARD */}
      <TileInspectCard />

      {/* DEV-ONLY LIVE TUNING DRAWER (F9 / ⚙ Tune) */}
      <DevTuningDrawer />

      {/* MODALS */}
      {activeDryingRackId !== null && <DryingRackModal />}
      {activeWetMillStation !== null && <WetMillModal />}
      {activeTypedStorage !== null && <TypedStorageModal />}
      {cuppingModalOpen && <CuppingTableModal />}
      {roasterModalOpen && <RoasterModal />}
      {marketModalOpen && <MarketStallModal />}
      {supplyModalOpen && <FarmSupplyModal />}
      {journalModalOpen && <FieldJournalModal />}
      {activeDialogueRegularId !== null && <DialogueModal />}
      {cityModalOpen && <CityModal />}
      {backpackModalOpen && <BackpackModal />}
      {activeChestId !== null && <ChestModal />}
      {sleepModalOpen && <CabinModal />}
      {mapModalOpen && <EstateMapModal />}
      {gamePhase === 'paused' && <PauseModal />}
    </div>
  );
}
