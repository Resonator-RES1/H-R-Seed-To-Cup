import React, { useEffect } from 'react';
import { ITEM_REGISTRY, getUsedSlotCount } from '../data/items';
import { formatBuffDuration, formatClock } from '../engine/simulation';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  TOOLS,
  WeatherType,
  formatSeasonName,
} from '../engine/worldConfig';
import { useGameStore } from '../state/gameStore';
import { BackpackModal } from './BackpackModal';
import { CabinModal } from './CabinModal';
import { ChestModal } from './ChestModal';
import { CityModal } from './CityModal';
import { DryingRackModal } from './DryingRackModal';
import { BackpackIcon, ItemIcon } from './ItemIcons';
import { PauseModal } from './PauseModal';
import { RoasterModal } from './RoasterModal';
import {
  CoffeeCupIcon,
  CoinIcon,
  TitleBannerEmblem,
  ToolIcon,
  WeatherIcon,
} from './ToolIcons';

const WEATHER_COPY: Record<WeatherType, { name: string; badgeBg: string }> = {
  sunny: { name: 'Sunny', badgeBg: 'bg-[#F8E2A8]' },
  misty: { name: 'Misty', badgeBg: 'bg-[#E5E2D8]' },
  rainy: { name: 'Rainy', badgeBg: 'bg-[#C7DFEE]' },
};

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
  const inventory = useGameStore((s) => s.inventory);
  const caffeinatedMinutesRemaining = useGameStore((s) => s.caffeinatedMinutesRemaining);
  const activeToolIndex = useGameStore((s) => s.activeToolIndex);
  const activeSeedVarietal = useGameStore((s) => s.activeSeedVarietal);
  const waterLevel = useGameStore((s) => s.waterLevel);
  const maxWaterLevel = useGameStore((s) => s.maxWaterLevel);
  const gamePhase = useGameStore((s) => s.gamePhase);
  const sleepModalOpen = useGameStore((s) => s.sleepModalOpen);
  const roasterModalOpen = useGameStore((s) => s.roasterModalOpen);
  const cityModalOpen = useGameStore((s) => s.cityModalOpen);
  const backpackModalOpen = useGameStore((s) => s.backpackModalOpen);
  const activeChestId = useGameStore((s) => s.activeChestId);
  const activeDryingRackId = useGameStore((s) => s.activeDryingRackId);
  const placementItemId = useGameStore((s) => s.placementItemId);
  const toastMessage = useGameStore((s) => s.toastMessage);
  const saveToastMessage = useGameStore((s) => s.saveToastMessage);
  const muted = useGameStore((s) => s.muted);
  const zoom = useGameStore((s) => s.zoom);

  const selectTool = useGameStore((s) => s.selectTool);
  const cycleSeedVarietal = useGameStore((s) => s.cycleSeedVarietal);
  const setGamePhase = useGameStore((s) => s.setGamePhase);
  const setBackpackModalOpen = useGameStore((s) => s.setBackpackModalOpen);
  const cancelPlacementMode = useGameStore((s) => s.cancelPlacementMode);
  const adjustZoom = useGameStore((s) => s.adjustZoom);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const clearToast = useGameStore((s) => s.clearToast);
  const clearSaveToast = useGameStore((s) => s.clearSaveToast);

  // Mirror game state machine to body dataset for accessibility & testing
  useEffect(() => {
    document.body.dataset.state = gamePhase;
  }, [gamePhase]);

  // Auto-dismiss transient toast feedback
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      clearToast();
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [toastMessage, clearToast]);

  // Auto-dismiss top-right save toast
  useEffect(() => {
    if (!saveToastMessage) return;
    const timer = window.setTimeout(() => {
      clearSaveToast();
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [saveToastMessage, clearSaveToast]);

  const activeTool = TOOLS[activeToolIndex] ?? TOOLS[0];
  const isCopperCan = inventory.upgrades.copperWateringCan;
  const isBourbonSeed = activeSeedVarietal === 'bourbon';
  const isGeishaSeed = activeSeedVarietal === 'geisha';
  const activeSeedCount = isGeishaSeed
    ? inventory.geishaSeeds
    : isBourbonSeed
      ? inventory.bourbonSeeds
      : inventory.arabicaSeeds;
  const usedBagSlots = getUsedSlotCount(backpackSlots);

  const activeToolName =
    activeTool.id === 'watering_can' && isCopperCan
      ? 'Copper Watering Can'
      : activeTool.id === 'arabica_seeds'
        ? isGeishaSeed
          ? '✦ Geisha Seeds'
          : isBourbonSeed
            ? '★ Yellow Bourbon Seeds'
            : 'Arabica Seeds'
        : activeTool.name;

  const activeToolHint =
    activeTool.id === 'watering_can' && isCopperCan
      ? 'Waters 1×3 row (-2 Energy) · 200 tank'
      : activeTool.id === 'arabica_seeds'
        ? isGeishaSeed
          ? 'Ultra-rare pearl cherries (12d · 2.2× value) · Press Q to switch'
          : isBourbonSeed
            ? 'Premium golden cherries (9d · 1.6× value) · Press Q to switch'
            : 'Standard red cherries (6d · 3d regrow) · Press Q to switch'
        : activeTool.shortHint;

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

  const todayWeatherInfo = WEATHER_COPY[weather];
  const placementItemDef = placementItemId ? ITEM_REGISTRY[placementItemId] : null;

  const handleStart = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    setGamePhase('playing');
  };

  if (gamePhase === 'title') {
    return (
      <div className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-between px-4 py-8 sm:py-12">
        <div className="pointer-events-auto mt-4 flex flex-col items-center gap-6">
          <TitleBannerEmblem />
          <button
            type="button"
            data-start="true"
            onClick={handleStart}
            className="terracotta-btn font-display cursor-pointer rounded-xl px-9 py-3.5 text-xl font-bold tracking-wide whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FBF1DE]"
          >
            Start Farming
          </button>
        </div>

        <p className="rounded-lg bg-[#2B1B17]/80 px-4 py-1.5 text-center text-xs font-semibold tracking-wide text-[#FBF1DE] sm:text-sm">
          WASD Move · Space / E Action · I / Tab Backpack · 1–6 Tools · Q Swap Seeds · Esc Pause
        </p>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20">
      {/* TOP-LEFT CLUSTER: Season/Day/Energy Card + Optional Caffeinated Speed Buff Pill */}
      <div className="fixed top-2.5 left-2.5 flex flex-col items-start gap-2 sm:top-4 sm:left-4">
        <section
          aria-label="Season, Day, and Energy Status"
          className="parchment-card pointer-events-auto w-[184px] rounded-2xl px-2.5 py-2 sm:w-[298px] sm:px-3.5 sm:py-2.5"
        >
          <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold text-[#2B1B17] sm:gap-2 sm:text-[13px]">
            <div className="flex min-w-0 items-center gap-1.5">
              <WeatherIcon weather={weather} className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
              <span className="tabular-nums whitespace-nowrap" data-testid="hud-day-clock">
                {formatSeasonName(season)} · Day {seasonDay} · {formatClock(timeMinutes)}
              </span>
            </div>
            <span
              data-testid="hud-weather"
              className={`hidden rounded-md border border-[#2B1B17] px-1.5 py-0.5 text-[10px] font-extrabold sm:inline ${todayWeatherInfo.badgeBg}`}
            >
              {todayWeatherInfo.name}
            </span>
          </div>

          <div className="my-1.5 h-[1.5px] w-full bg-[#D9C5A3] sm:my-2" />

          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <CoffeeCupIcon className="h-4 w-4 shrink-0 sm:h-6 sm:w-6" />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center justify-between text-[10px] font-bold tracking-wide text-[#5B4136] sm:text-[11px]">
                <span>Energy</span>
                <span className="tabular-nums text-[#2B1B17]" data-testid="hud-energy">
                  {Math.round(energy)}/{maxEnergy}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[#2B1B17] bg-[#E8D7BC] sm:h-3.5">
                <div
                  className="h-full bg-[#C4512D] transition-[width] duration-150"
                  style={{ width: `${energyPct}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Golden Caffeinated Buff Badge (when active) */}
        {caffeinatedMinutesRemaining > 0 && (
          <div
            data-testid="hud-caffeinated-buff"
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#F2C957] px-3 py-1.5 text-xs font-extrabold text-[#2B1B17] shadow-[0_3px_0_#2B1B17]"
          >
            <CoffeeCupIcon className="h-4 w-4 shrink-0" />
            <span className="tabular-nums whitespace-nowrap">
              +25% Speed · {formatBuffDuration(caffeinatedMinutesRemaining)}
            </span>
          </div>
        )}
      </div>

      {/* PLACEMENT MODE BANNER (Top-Center when placing a crafted object) */}
      {placementItemDef && (
        <div
          data-testid="placement-banner"
          className="parchment-card pointer-events-auto fixed top-3 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl border-2 border-[#2B1B17] bg-[#FBF1DE] px-3.5 py-2 text-xs font-extrabold text-[#2B1B17] sm:top-4 sm:text-sm"
        >
          <ItemIcon itemId={placementItemDef.id} className="h-6 w-6 shrink-0" />
          <div className="whitespace-nowrap">
            <span>Placing {placementItemDef.name}</span>
            <span className="ml-2 hidden text-xs font-bold text-[#5B4136] sm:inline">
              Click / Space to Place · Esc / Right-Click Cancel
            </span>
          </div>
          <button
            type="button"
            data-testid="placement-cancel-btn"
            onClick={() => cancelPlacementMode()}
            className="parchment-btn cursor-pointer rounded-lg px-2.5 py-1 text-xs font-extrabold"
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
          className="parchment-card pointer-events-none fixed top-24 left-1/2 z-40 -translate-x-1/2 rounded-xl border-2 border-[#2B1B17] bg-[#FBF1DE] px-4 py-2 text-center text-xs font-extrabold text-[#1C5D49] whitespace-nowrap sm:top-4 sm:text-sm"
        >
          {toastMessage}
        </div>
      )}

      {/* TOP-RIGHT CLUSTER: Coins, Seed-to-Cup Stock, Utility Controls & Save Toast */}
      <div className="fixed top-2.5 right-2.5 flex flex-col items-end gap-2 sm:top-4 sm:right-4">
        <div className="pointer-events-auto flex items-start gap-1.5 sm:gap-2">
          <section
            aria-label="Coins and Coffee Stock"
            className="parchment-card flex w-[154px] flex-col gap-1 rounded-2xl px-2.5 py-2 text-[#2B1B17] sm:w-auto sm:min-w-[214px] sm:gap-1.5 sm:px-3.5 sm:py-2.5"
          >
            {/* Coins Row */}
            <div className="flex items-center justify-between gap-2 text-xs font-extrabold sm:text-[15px]">
              <span className="flex items-center gap-1.5">
                <CoinIcon className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                <span className="hidden text-xs font-bold text-[#5B4136] sm:inline">Coins</span>
              </span>
              <span className="tabular-nums whitespace-nowrap" data-testid="hud-coins">
                {coins}c
              </span>
            </div>

            <div className="h-[1.5px] w-full bg-[#D9C5A3]" />

            {/* Cherries & Green Beans Row */}
            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-extrabold sm:gap-3 sm:text-xs">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[#5B4136]">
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
                <span className="tabular-nums whitespace-nowrap" data-testid="hud-cherries">
                  {totalCherriesKg} kg
                </span>
              </div>

              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[#5B4136]">
                  <span className="h-2 w-2 shrink-0 rounded-full border border-[#2B1B17] bg-[#D9B86A]" />
                  <span className="sm:hidden">Grn</span>
                  <span className="hidden sm:inline">Green</span>
                </span>
                <span className="tabular-nums whitespace-nowrap" data-testid="hud-green-beans">
                  {totalGreenKg} kg
                </span>
              </div>
            </div>

            <div className="h-[1px] w-full bg-[#E6D4B7]" />

            {/* Roasted L / M / D Compact Breakdown */}
            <div
              data-testid="hud-roasted"
              className="flex items-center justify-between gap-1 text-[10px] font-extrabold tabular-nums sm:text-xs"
            >
              <span className="text-[#5B4136]">
                <span className="sm:hidden">Rst</span>
                <span className="hidden sm:inline">Roasted</span>
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2">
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
            {/* Compact Backpack Button */}
            <button
              type="button"
              tabIndex={-1}
              data-testid="hud-backpack-btn"
              aria-label="Open Backpack and Crafting"
              title={`Backpack & Crafting (I / Tab) — ${usedBagSlots}/${backpackCapacity}`}
              onClick={(e) => {
                e.currentTarget.blur();
                setBackpackModalOpen(!backpackModalOpen);
              }}
              className="parchment-btn relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#2B1B17] sm:h-10 sm:w-10"
            >
              <BackpackIcon className="h-5 w-5 sm:h-6 sm:w-6" />
              <span className="absolute -right-1 -bottom-1 rounded border border-[#2B1B17] bg-[#2B1B17] px-1 text-[8px] leading-tight font-extrabold tabular-nums text-[#FBF1DE]">
                {usedBagSlots}
              </span>
            </button>

            {/* Audio Mute Button */}
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              title="Mute / Unmute (M)"
              onClick={(e) => {
                e.currentTarget.blur();
                toggleMute();
              }}
              className="parchment-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#2B1B17] sm:h-10 sm:w-10"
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
              className="parchment-btn flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-[#2B1B17] sm:h-10 sm:w-10"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 sm:h-5 sm:w-5" fill="#2B1B17">
                <rect x="6" y="5" width="4" height="14" rx="1.2" />
                <rect x="14" y="5" width="4" height="14" rx="1.2" />
              </svg>
            </button>
          </div>
        </div>

        {/* Subtle Parchment Auto-Save Toast */}
        {saveToastMessage && (
          <div
            role="status"
            data-testid="hud-save-toast"
            className="pointer-events-none rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3 py-1 text-xs font-extrabold text-[#1C5D49] shadow-[0_2px_0_#2B1B17]"
          >
            {saveToastMessage}
          </div>
        )}
      </div>

      {/* BOTTOM-LEFT COMPACT ACTIVE TOOL HINT */}
      <aside
        aria-label="Active Tool Hint"
        className="parchment-card pointer-events-auto fixed bottom-4 left-4 hidden max-w-[262px] rounded-xl px-3.5 py-2.5 lg:block"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-sm font-extrabold text-[#2B1B17]">
            {activeToolName}
          </span>
          {activeTool.id === 'watering_can' && (
            <span className="text-xs font-extrabold tabular-nums text-[#2A729D]">
              {waterLevel}/{maxWaterLevel}
            </span>
          )}
          {activeTool.id === 'arabica_seeds' && (
            <span className="text-xs font-extrabold tabular-nums text-[#6E4730]">
              {activeSeedCount} left
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs font-semibold text-[#5B4136]">{activeToolHint}</p>
      </aside>

      {/* BOTTOM-CENTER 6-SLOT TOOL BELT (Permanently Pinned) */}
      <nav
        aria-label="Tool Belt"
        className="parchment-card pointer-events-auto fixed bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-2xl p-1.5 sm:bottom-4 sm:gap-2 sm:p-2"
      >
        {TOOLS.map((tool) => {
          const isActive = tool.index === activeToolIndex && placementItemId === null;
          const isWater = tool.id === 'watering_can';
          const isSeeds = tool.id === 'arabica_seeds';
          const labelName =
            isWater && isCopperCan
              ? 'Copper Watering Can'
              : isSeeds
                ? isGeishaSeed
                  ? 'Geisha Seeds'
                  : isBourbonSeed
                    ? 'Yellow Bourbon Seeds'
                    : 'Arabica Seeds'
                : tool.name;

          return (
            <div key={tool.id} className="relative">
              {/* Clickable Seed Varietal Switcher right above Slot 5 */}
              {isSeeds && (
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="seed-varietal-toggle"
                  title="Switch coffee seed varietal (Q)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    cycleSeedVarietal();
                  }}
                  className={`absolute -top-7 left-1/2 -translate-x-1/2 cursor-pointer rounded-lg border-2 border-[#2B1B17] px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap shadow-[0_2px_0_#2B1B17] transition-colors ${
                    isGeishaSeed
                      ? 'bg-[#F2C9D0] text-[#2B1B17]'
                      : isBourbonSeed
                        ? 'bg-[#E8B931] text-[#2B1B17]'
                        : 'bg-[#FBF1DE] text-[#2B1B17] hover:bg-[#FFF8EB]'
                  }`}
                >
                  {isGeishaSeed ? '✦ Geisha' : isBourbonSeed ? '★ Bourbon' : 'Arabica ⇄'}
                </button>
              )}

              <button
                type="button"
                tabIndex={-1}
                aria-label={`${labelName} (${tool.keyLabel})`}
                aria-pressed={isActive}
                title={`${labelName} [${tool.keyLabel}] — ${
                  isWater && isCopperCan ? 'Waters 1×3 row · 200 tank' : tool.shortHint
                }`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  selectTool(tool.index);
                }}
                className={`relative flex h-12 w-12 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-[#2B1B17] transition-transform duration-150 sm:h-14 sm:w-14 ${
                  isActive
                    ? '-translate-y-1 bg-[#C4512D] text-[#FBF1DE] shadow-[0_3px_0_#2B1B17]'
                    : 'bg-[#F5E8CE] text-[#2B1B17] hover:bg-[#FFF8EB]'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-1.5 text-[10px] font-extrabold tabular-nums ${
                    isActive ? 'text-[#FBF1DE]' : 'text-[#5B4136]'
                  }`}
                >
                  {tool.keyLabel}
                </span>

                {isWater && isCopperCan && (
                  <span
                    title="Copper 1×3 Upgrade"
                    className="absolute top-0.5 right-1 rounded bg-[#2B1B17] px-1 text-[8px] font-extrabold text-[#F5C16C]"
                  >
                    ×3
                  </span>
                )}

                <ToolIcon
                  id={tool.id}
                  active={isActive}
                  golden={isSeeds && isBourbonSeed}
                  pearl={isSeeds && isGeishaSeed}
                  className="h-8 w-8 sm:h-9 sm:w-9"
                />

                {isWater && (
                  <div
                    className="absolute right-1.5 bottom-1 left-1.5 h-1.5 overflow-hidden rounded-full border border-[#2B1B17] bg-[#E8D7BC]"
                    aria-label={`Water level ${waterPct}%`}
                  >
                    <div className="h-full bg-[#4EA1D3]" style={{ width: `${waterPct}%` }} />
                  </div>
                )}

                {isSeeds && (
                  <span
                    data-testid="hud-seeds"
                    className={`absolute right-1 bottom-0.5 rounded px-1 text-[10px] font-extrabold tabular-nums ${
                      isGeishaSeed
                        ? 'bg-[#F2C9D0] text-[#2B1B17]'
                        : isBourbonSeed
                          ? 'bg-[#E8B931] text-[#2B1B17]'
                          : 'bg-[#2B1B17] text-[#FBF1DE]'
                    }`}
                  >
                    {activeSeedCount}
                  </span>
                )}
              </button>
            </div>
          );
        })}
      </nav>

      {/* BOTTOM-RIGHT COMPACT ZOOM TOGGLE */}
      <div
        aria-label="Camera Zoom Controls"
        className="parchment-card pointer-events-auto fixed right-3 bottom-28 flex items-center gap-1 rounded-xl p-1 sm:right-4 sm:bottom-4"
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
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 border-[#2B1B17] bg-[#F5E8CE] text-lg font-extrabold text-[#2B1B17] hover:bg-[#FFF8EB] disabled:cursor-not-allowed disabled:opacity-45"
        >
          −
        </button>
        <span
          data-testid="hud-zoom"
          className="min-w-[46px] text-center text-xs font-extrabold tabular-nums text-[#2B1B17]"
        >
          {zoom.toFixed(2)}×
        </span>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Zoom in"
          disabled={zoom >= MAX_ZOOM - 0.01}
          onClick={(e) => {
            e.currentTarget.blur();
            adjustZoom(0.2);
          }}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border-2 border-[#2B1B17] bg-[#F5E8CE] text-lg font-extrabold text-[#2B1B17] hover:bg-[#FFF8EB] disabled:cursor-not-allowed disabled:opacity-45"
        >
          +
        </button>
      </div>

      {/* MODALS */}
      {activeDryingRackId !== null && <DryingRackModal />}
      {roasterModalOpen && <RoasterModal />}
      {cityModalOpen && <CityModal />}
      {backpackModalOpen && <BackpackModal />}
      {activeChestId !== null && <ChestModal />}
      {sleepModalOpen && <CabinModal />}
      {gamePhase === 'paused' && <PauseModal />}
    </div>
  );
}
