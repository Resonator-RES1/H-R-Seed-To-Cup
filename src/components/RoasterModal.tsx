import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getRoasterMaxBatchForTier } from '../data/hardwareTiers';
import { getGreenBeansItemId } from '../data/items';
import { audioEngine } from '../engine/audioEngine';
import { mapKeyCodeToAction } from '../engine/input';
import {
  AirflowDamperSetting,
  ROAST_ZONES,
  evaluateRoastDrop,
  getProfileForProgress,
  getRoastCrackPhase,
  getSweetSpotRange,
  sampleRoastTemperatureCurve,
} from '../engine/roastLogic';
import {
  REPUTATION_TIER_3_MIN,
  RoastProfile,
  RoastQuality,
  UPGRADE_COSTS,
  VARIETAL_CONFIG,
  VarietalId,
  formatProcessingMethod,
} from '../engine/worldConfig';
import { getGlobalItemBreakdown, peekBestGlobalCoffeeMeta } from '../sim/globalStorage';
import { canDismissActiveModal, useGameStore } from '../state/gameStore';

const ROAST_DURATION_MS = 4800;

function getStageCaption(progress: number): string {
  const phase = getRoastCrackPhase(progress);
  if (phase === 'drying') return 'Drying — Light Floral Notes';
  if (phase === 'first_crack') return 'First Crack — Caramel Medium Roast';
  return 'Second Crack — Bold Espresso Dark';
}

const PROFILE_META: Record<RoastProfile, { label: string; bg: string; text: string }> = {
  light: { label: 'Light Roast', bg: 'bg-[#E5BC74]', text: 'text-[#2B1B17]' },
  medium: { label: 'Medium Roast', bg: 'bg-[#C96838]', text: 'text-[#FBF1DE]' },
  dark: { label: 'Dark Roast', bg: 'bg-[#5B3526]', text: 'text-[#FBF1DE]' },
};

const DAMPER_OPTIONS: ReadonlyArray<{ id: AirflowDamperSetting; label: string; hint: string }> = [
  { id: 'low', label: 'Low', hint: '+Body · Caramel' },
  { id: 'medium', label: 'Med', hint: 'Balanced' },
  { id: 'high', label: 'High', hint: '+Acidity · Clarity' },
];

function FirstCrackCurveGauge({
  progress,
  damper,
}: {
  progress: number;
  damper: AirflowDamperSetting;
}) {
  const current = sampleRoastTemperatureCurve(progress, damper);
  const samples = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 20; i++) {
      const p = i / 20;
      const s = sampleRoastTemperatureCurve(p, damper);
      const x = 12 + p * 196;
      const y = 62 - ((s.tempC - 90) / 150) * 50;
      pts.push(`${x.toFixed(1)},${Math.max(8, Math.min(64, y)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [damper]);

  const dotX = 12 + Math.max(0, Math.min(1, progress)) * 196;
  const dotY = Math.max(8, Math.min(64, 62 - ((current.tempC - 90) / 150) * 50));

  return (
    <div className="mt-2.5 rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] px-3 py-2">
      <div className="flex items-center justify-between text-[10px] font-extrabold text-[#5C4234]">
        <span>T3 First-Crack Telemetry Curve</span>
        <span className="font-mono-num text-[#2B1B17]">
          {Math.round(current.tempC)}°C · RoR {current.rorCPerMin.toFixed(1)}°/m
        </span>
      </div>
      <svg viewBox="0 0 220 72" className="mt-1 h-16 w-full" aria-hidden="true">
        {/* First-crack target temp band (~195-205°C) */}
        <rect x="12" y="18" width="196" height="12" fill="#F6DE8D" opacity="0.45" />
        <line x1="12" y1="62" x2="208" y2="62" stroke="#C5B293" strokeWidth="1" />
        <polyline
          points={samples}
          fill="none"
          stroke="#C4512D"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={dotX} cy={dotY} r="4.5" fill="#E8B931" stroke="#2B1B17" strokeWidth="1.8" />
        <text x="14" y="15" fontSize="8" fontWeight="800" fill="#7D5308">
          1st Crack ~196°C
        </text>
      </svg>
    </div>
  );
}

export function RoasterModal() {
  const inventory = useGameStore((s) => s.inventory);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const chests = useGameStore((s) => s.chests);
  const storageContainers = useGameStore((s) => s.storageContainers);
  const machineTiers = useGameStore((s) => s.machineTiers);
  const toolTiers = useGameStore((s) => s.toolTiers);
  const orders = useGameStore((s) => s.orders);
  const reputation = useGameStore((s) => s.reputation);
  const completeRoast = useGameStore((s) => s.completeRoast);
  const setRoasterModalOpen = useGameStore((s) => s.setRoasterModalOpen);

  const roasterTier = machineTiers.roaster;
  const rakeTier = toolTiers.rake;
  const maxBatchKg = getRoasterMaxBatchForTier(roasterTier);

  const pools = useMemo(
    () => ({ backpackSlots, chests, storageContainers }),
    [backpackSlots, chests, storageContainers]
  );

  // Global Storage Pull across Backpack + Green Storage Sacks + Chests (Oak Casks strictly protected)
  const greenBreakdownByVarietal = useMemo(
    () => ({
      arabica: getGlobalItemBreakdown(pools, getGreenBeansItemId('arabica')),
      bourbon: getGlobalItemBreakdown(pools, getGreenBeansItemId('bourbon')),
      geisha: getGlobalItemBreakdown(pools, getGreenBeansItemId('geisha')),
    }),
    [pools]
  );

  const greenByVarietal: Record<VarietalId, number> = {
    arabica: greenBreakdownByVarietal.arabica.total,
    bourbon: greenBreakdownByVarietal.bourbon.total,
    geisha: greenBreakdownByVarietal.geisha.total,
  };

  const evenGreenByVarietal: Record<VarietalId, number> = useMemo(
    () => ({
      arabica: getGlobalItemBreakdown(pools, getGreenBeansItemId('arabica'), { evenlyDried: true })
        .total,
      bourbon: getGlobalItemBreakdown(pools, getGreenBeansItemId('bourbon'), { evenlyDried: true })
        .total,
      geisha: getGlobalItemBreakdown(pools, getGreenBeansItemId('geisha'), { evenlyDried: true })
        .total,
    }),
    [pools]
  );

  const roastedByVarietal = {
    arabica: inventory.roasted,
    bourbon: inventory.bourbonRoasted,
    geisha: inventory.geishaRoasted,
  };

  const [varietal, setVarietal] = useState<VarietalId>(() => {
    if (greenByVarietal.arabica >= 2) return 'arabica';
    if (greenByVarietal.bourbon >= 2) return 'bourbon';
    if (greenByVarietal.geisha >= 2) return 'geisha';
    return 'arabica';
  });

  const activeGreenBreakdown = greenBreakdownByVarietal[varietal];
  const activeGreenKg = activeGreenBreakdown.total;
  const activeEvenlyDriedKg = evenGreenByVarietal[varietal];
  const activeRoasted = roastedByVarietal[varietal];
  const activeSpecialty = inventory.specialtyRoasted[varietal];

  // Inspect best matching green lot metadata across Backpack + eligible Storage (excluding Oak Casks)
  const matchingGreenSlot = useMemo(() => {
    if (activeGreenKg <= 0) return null;
    return peekBestGlobalCoffeeMeta(pools, getGreenBeansItemId(varietal));
  }, [activeGreenKg, pools, varietal]);

  const batchSizes = useMemo(() => {
    const list: number[] = [2, 4];
    if (maxBatchKg >= 6) list.push(6);
    if (maxBatchKg >= 8) list.push(8);
    return list;
  }, [maxBatchKg]);

  const [batchKg, setBatchKg] = useState<number>(() => Math.min(maxBatchKg, activeGreenKg >= 4 ? 4 : 2));
  const [preferEvenlyDried, setPreferEvenlyDried] = useState<boolean>(true);
  const [airflowDamper, setAirflowDamper] = useState<AirflowDamperSetting>('medium');
  const [roasting, setRoasting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastResult, setLastResult] = useState<{
    batchKg: number;
    profile: RoastProfile;
    varietal: VarietalId;
    quality: RoastQuality;
    autoRoasted?: boolean;
    instantCooled?: boolean;
  } | null>(null);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const roastingRef = useRef<boolean>(false);
  const lastCrackleMsRef = useRef<number>(0);

  const usingEvenlyDried = preferEvenlyDried && activeEvenlyDriedKg >= batchKg;
  const hasAutoPresets = inventory.upgrades.profilePresetsController;

  // Keep batch size valid if available green beans drop
  useEffect(() => {
    if (!roasting && batchKg > Math.min(maxBatchKg, activeGreenKg) && activeGreenKg >= 2) {
      const largest = [...batchSizes].reverse().find((s) => s <= activeGreenKg) ?? 2;
      setBatchKg(largest);
    }
  }, [activeGreenKg, batchKg, batchSizes, maxBatchKg, roasting]);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const dropBatch = useCallback(
    (forcedProgress?: number, instantCooled = false) => {
      if (!roastingRef.current) return;
      roastingRef.current = false;
      stopAnimation();
      setRoasting(false);

      const dropProgress = forcedProgress ?? progressRef.current;
      const evaluation = evaluateRoastDrop(dropProgress, usingEvenlyDried, {
        rakeTier,
        airflowDamper: roasterTier >= 2 ? airflowDamper : 'medium',
        instantCooled: instantCooled && roasterTier >= 3,
        sourceGrade: matchingGreenSlot?.grade,
      });
      const ok = completeRoast(
        batchKg,
        evaluation.profile,
        varietal,
        evaluation.quality,
        usingEvenlyDried,
        {
          grade: evaluation.grade,
          airflowDamper: roasterTier >= 2 ? airflowDamper : 'medium',
          instantCooled: instantCooled && roasterTier >= 3,
          processMethod: matchingGreenSlot?.processMethod ?? 'natural',
          barrelAged: matchingGreenSlot?.barrelAged,
          exoticMicroLot: matchingGreenSlot?.exoticMicroLot,
        }
      );
      if (ok) {
        setLastResult({
          batchKg,
          profile: evaluation.profile,
          varietal,
          quality: evaluation.quality,
          instantCooled: instantCooled && roasterTier >= 3,
        });
      }
    },
    [
      airflowDamper,
      batchKg,
      completeRoast,
      matchingGreenSlot,
      rakeTier,
      roasterTier,
      stopAnimation,
      usingEvenlyDried,
      varietal,
    ]
  );

  const startRoast = useCallback(() => {
    if (roastingRef.current || activeGreenKg < batchKg) return;
    audioEngine.unlock();
    setLastResult(null);
    setProgress(0);
    progressRef.current = 0;
    roastingRef.current = true;
    setRoasting(true);
    const t0 = performance.now();
    startTimeRef.current = t0;
    lastCrackleMsRef.current = t0;

    const step = (now: number) => {
      if (!roastingRef.current) return;
      const elapsed = now - startTimeRef.current;
      const next = Math.min(1, elapsed / ROAST_DURATION_MS);
      progressRef.current = next;
      setProgress(next);

      const phase = getRoastCrackPhase(next);
      if (phase === 'first_crack' && now - lastCrackleMsRef.current > 240) {
        lastCrackleMsRef.current = now;
        audioEngine.playRoastCrackle('first');
      } else if (phase === 'second_crack' && now - lastCrackleMsRef.current > 145) {
        lastCrackleMsRef.current = now;
        audioEngine.playRoastCrackle('second');
      }

      if (next >= 1) {
        dropBatch(1, false);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [activeGreenKg, batchKg, dropBatch]);

  const handleAutoRoast = (profile: RoastProfile) => {
    if (roasting || !hasAutoPresets || activeGreenKg < batchKg) return;
    audioEngine.unlock();
    const ok = completeRoast(batchKg, profile, varietal, 'standard', false, {
      airflowDamper: roasterTier >= 2 ? airflowDamper : 'medium',
      processMethod: matchingGreenSlot?.processMethod ?? 'natural',
      barrelAged: matchingGreenSlot?.barrelAged,
      exoticMicroLot: matchingGreenSlot?.exoticMicroLot,
    });
    if (ok) {
      setLastResult({
        batchKg,
        profile,
        varietal,
        quality: 'standard',
        autoRoasted: true,
      });
    }
  };

  useEffect(() => {
    return () => {
      roastingRef.current = false;
      stopAnimation();
    };
  }, [stopAnimation]);

  useEffect(() => {
    if (!roasting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (mapKeyCodeToAction(e.code) === 'INTERACT' && !e.repeat) {
        e.preventDefault();
        e.stopPropagation();
        dropBatch();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [roasting, dropBatch]);

  const activeProfile = getProfileForProgress(progress);
  const liveEval = evaluateRoastDrop(progress, usingEvenlyDried, {
    rakeTier,
    airflowDamper: roasterTier >= 2 ? airflowDamper : 'medium',
    sourceGrade: matchingGreenSlot?.grade,
  });
  const openOrders = orders.filter((o) => !o.completed);
  const matchingOrder = openOrders.find((o) => o.varietal === varietal) ?? openOrders[0] ?? null;
  const canRoastSelected = activeGreenKg >= batchKg && !roasting;

  const sweetSpotPct = Math.round(
    getSweetSpotRange('medium', usingEvenlyDried, rakeTier).zoneFraction * 100
  );
  const rakeBonusPct = rakeTier >= 2 ? 12 : 8;

  const roasterTierTitle =
    roasterTier >= 3
      ? 'T3 Artisan Micro-Lot Roaster'
      : roasterTier === 2
        ? 'T2 Copper Double-Wall Roaster'
        : 'T1 Cast-Iron Drum Roaster';

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roaster-modal-title"
      data-testid="roaster-modal"
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          !roasting &&
          canDismissActiveModal(useGameStore.getState().modalOpenedAtMs)
        ) {
          setRoasterModalOpen(false);
        }
      }}
    >
      <div className="journal-sheet flex max-h-[92vh] w-full max-w-xl flex-col overflow-y-auto rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="roaster-modal-title" className="font-display text-2xl font-extrabold">
                Drum Roaster
              </h2>
              <span className="rounded-md border border-[#2B1B17] bg-[#F5E8CE] px-2 py-0.5 text-[10px] font-extrabold text-[#5C4234]">
                {roasterTierTitle}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-bold text-[#5C4234] sm:text-sm">
              Drop inside the golden <strong className="text-[#8E650C]">★ Sweet-Spot</strong> for
              Specialty Grade (+40% coins · +2 Rep). Rest 1d for ★ Peak Rested (+15%).
            </p>
          </div>
          <button
            type="button"
            disabled={roasting}
            aria-label="Close Roaster"
            onClick={() => setRoasterModalOpen(false)}
            className="journal-btn flex min-h-[42px] min-w-[42px] shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* 3-Varietal Selector Tabs */}
        <div className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#EBD9B7] p-1">
          {(['arabica', 'bourbon', 'geisha'] as const).map((v) => {
            const active = varietal === v;
            const kg = greenByVarietal[v];
            const evenKg = evenGreenByVarietal[v];
            const activeClasses =
              v === 'bourbon'
                ? 'border-2 border-[#2B1B17] bg-[#E8B931] text-[#2B1B17]'
                : v === 'geisha'
                  ? 'border-2 border-[#2B1B17] bg-[#F2C9D0] text-[#2B1B17]'
                  : 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FBF1DE]';
            const prefix = v === 'bourbon' ? '★ ' : v === 'geisha' ? '✦ ' : '';
            return (
              <button
                key={v}
                type="button"
                disabled={roasting}
                data-testid={`roaster-var-${v}`}
                onClick={() => setVarietal(v)}
                className={`cursor-pointer rounded-lg px-2 py-1.5 text-center text-xs font-extrabold transition-colors disabled:opacity-50 ${
                  active
                    ? activeClasses
                    : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
                }`}
              >
                <div>
                  {prefix}
                  {VARIETAL_CONFIG[v].shortName} ({kg} kg)
                </div>
                {evenKg > 0 && (
                  <div
                    className={`mt-0.5 text-[10px] font-extrabold ${
                      active && v === 'arabica' ? 'text-[#FFE28A]' : 'text-[#7D5308]'
                    }`}
                  >
                    ★ {evenKg} kg raked
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Stock + Active Green Lot Metadata + Order Target Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] px-3.5 py-2 text-xs font-extrabold">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[#5B4136]">Green Stock:</span>
            <span className="tabular-nums text-[#1C5D49]" data-testid="roaster-green-stock">
              {activeGreenKg} kg
              {activeGreenBreakdown.storage > 0
                ? ` (${activeGreenBreakdown.backpack} Pack + ${activeGreenBreakdown.storage} Storage)`
                : ''}
            </span>
            {matchingGreenSlot?.processMethod && (
              <span className="rounded border border-[#2B1B17]/60 bg-[#FBF3E2] px-1.5 py-0.5 text-[10px] text-[#4B362C]">
                {formatProcessingMethod(matchingGreenSlot.processMethod)}
              </span>
            )}
            {matchingGreenSlot?.barrelAged && (
              <span className="rounded border border-[#2B1B17] bg-[#F6DE8D] px-1.5 py-0.5 text-[10px] text-[#6B4304]">
                ★ Barrel-Aged
              </span>
            )}
            {matchingGreenSlot?.exoticMicroLot && (
              <span className="rounded border border-[#2B1B17] bg-[#D6E8C8] px-1.5 py-0.5 text-[10px] text-[#1C5D49]">
                ★ Exotic Micro-Lot
              </span>
            )}
            {activeEvenlyDriedKg > 0 && (
              <button
                type="button"
                disabled={roasting}
                data-testid="roaster-evenly-toggle"
                onClick={() => setPreferEvenlyDried((p) => !p)}
                className={`cursor-pointer rounded-md border border-[#2B1B17] px-2 py-0.5 text-[10px] font-extrabold ${
                  usingEvenlyDried
                    ? 'bg-[#E8B931] text-[#2B1B17]'
                    : 'bg-[#FBF1DE] text-[#5B4136]'
                }`}
              >
                {usingEvenlyDried
                  ? `★ Using Raked (+${rakeBonusPct}% Sweet-Spot)`
                  : `Raked Avail: ${activeEvenlyDriedKg} kg`}
              </button>
            )}
          </div>
          {matchingOrder ? (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[#5B4136]">Contract:</span>
              <span
                className={`rounded-md border border-[#2B1B17] px-1.5 py-0.5 font-extrabold ${PROFILE_META[matchingOrder.roastProfile].bg} ${PROFILE_META[matchingOrder.roastProfile].text}`}
              >
                {matchingOrder.requiredKg} kg{' '}
                {matchingOrder.varietal === 'geisha'
                  ? '✦ Geisha '
                  : matchingOrder.varietal === 'bourbon'
                    ? '★ Bourbon '
                    : ''}
                {matchingOrder.roastProfile[0].toUpperCase() + matchingOrder.roastProfile.slice(1)}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[#1C5D49]">All today&apos;s contracts filled!</span>
          )}
        </div>

        {/* Batch Size Selector (2 / 4 / 6 / 8 kg by tier) */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold tracking-wide text-[#5B4136] uppercase">
              Batch Size
            </span>
            <span
              data-testid="roaster-sweetspot-width"
              className={`rounded-md border border-[#2B1B17] px-1.5 py-0.5 text-[10px] font-extrabold ${
                usingEvenlyDried
                  ? 'bg-[#E8B931] text-[#2B1B17]'
                  : 'bg-[#F5E8CE] text-[#6E4730]'
              }`}
            >
              ★ Sweet-Spot {sweetSpotPct}%
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {batchSizes.map((size) => {
              const selected = batchKg === size;
              const disabled = roasting || activeGreenKg < size;
              return (
                <button
                  key={size}
                  type="button"
                  disabled={disabled}
                  data-testid={`roaster-batch-${size}`}
                  onClick={() => setBatchKg(size)}
                  className={`min-h-[42px] cursor-pointer rounded-xl border-2 border-[#2B1B17] px-3.5 py-1.5 text-sm font-extrabold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    selected
                      ? 'bg-[#C4512D] text-[#FBF1DE]'
                      : 'bg-[#F5E8CE] text-[#2B1B17] hover:bg-[#FFF8EB]'
                  }`}
                >
                  {size} kg
                </button>
              );
            })}
          </div>
        </div>

        {/* T2+ Airflow Damper Control (Guardrail #3: >= 44px touch-isolated buttons) */}
        {roasterTier >= 2 && (
          <div
            onPointerDown={stopProp}
            onTouchStart={stopProp}
            className="mt-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold text-[#5B4136]">
              <span>T2 Airflow Damper</span>
              <span>Shapes Body vs. Acidity</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {DAMPER_OPTIONS.map((opt) => {
                const active = airflowDamper === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`roaster-damper-${opt.id}`}
                    onPointerDown={stopProp}
                    onTouchStart={stopProp}
                    onClick={() => setAirflowDamper(opt.id)}
                    className={`min-h-[44px] cursor-pointer rounded-xl border-2 border-[#2B1B17] px-2 py-1.5 text-center transition-colors ${
                      active
                        ? 'bg-[#C4512D] text-[#FFF9ED]'
                        : 'bg-[#FBF3E2] text-[#2B1B17] hover:bg-[#FFF9ED]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{opt.label}</div>
                    <div className="text-[10px] font-bold opacity-85">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive Roast Gauge with Golden Specialty Sweet-Spots */}
        <div className="mt-3.5">
          <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold">
            <span className="text-[#5B4136]">Roast Gauge</span>
            <span
              data-testid="roaster-stage-label"
              className={`rounded-md border border-[#2B1B17] px-2 py-0.5 ${
                roasting
                  ? liveEval.inSweetSpot
                    ? 'bg-[#E8B931] text-[#2B1B17]'
                    : `${PROFILE_META[activeProfile].bg} ${PROFILE_META[activeProfile].text}`
                  : 'bg-[#F5E8CE] text-[#5B4136]'
              }`}
            >
              {roasting
                ? liveEval.inSweetSpot
                  ? `★ SWEET-SPOT · ${PROFILE_META[activeProfile].label}!`
                  : getStageCaption(progress)
                : 'Ready to Preheat'}
            </span>
          </div>

          <div className="relative pt-3 pb-2">
            <div className="relative flex h-12 w-full overflow-hidden rounded-xl border-2 border-[#2B1B17] shadow-[inset_0_2px_0_rgba(255,255,255,0.22)]">
              {ROAST_ZONES.map((zone, idx) => {
                const widthPct = (zone.end - zone.start) * 100;
                const ss = getSweetSpotRange(zone.profile, usingEvenlyDried, rakeTier);
                const ssWidthInsideZonePct = ((ss.end - ss.start) / (zone.end - zone.start)) * 100;
                const textColor = zone.profile === 'light' ? 'text-[#2B1B17]' : 'text-[#FBF1DE]';
                const zoneBg =
                  zone.profile === 'light'
                    ? 'bg-[#E5BC74]'
                    : zone.profile === 'medium'
                      ? 'bg-[#C96838]'
                      : 'bg-[#5B3526]';
                return (
                  <div
                    key={zone.profile}
                    style={{ width: `${widthPct}%` }}
                    className={`relative flex items-center justify-start pl-2 ${zoneBg} ${
                      idx < ROAST_ZONES.length - 1 ? 'border-r-2 border-[#2B1B17]' : ''
                    }`}
                  >
                    <div
                      data-testid={`sweet-spot-${zone.profile}`}
                      style={{ width: `${ssWidthInsideZonePct}%` }}
                      className="pointer-events-none absolute inset-y-0 left-1/2 flex -translate-x-1/2 items-center justify-center border-x-2 border-[#2B1B17] bg-[#F5CC46]/90 shadow-[inset_0_0_8px_rgba(255,248,200,0.85)]"
                    >
                      <span className="text-xs leading-none font-black text-[#2B1B17]">★</span>
                    </div>
                    <span
                      className={`relative z-10 text-[11px] font-extrabold tracking-tight ${textColor}`}
                    >
                      {zone.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div
              data-testid="roaster-needle"
              style={{ left: `${Math.min(100, Math.max(0, progress * 100))}%` }}
              className="pointer-events-none absolute top-1 bottom-0.5 z-20 -translate-x-1/2"
            >
              <div className="mx-auto h-0 w-0 border-x-[7px] border-t-[9px] border-x-transparent border-t-[#2B1B17]" />
              <div className="mx-auto h-12 w-[4px] rounded-full border border-[#2B1B17] bg-[#FBF1DE]" />
            </div>
          </div>

          <div className="flex justify-between px-1 text-[11px] font-bold text-[#5B4136]">
            <span>Drying</span>
            <span>First Crack</span>
            <span>Second Crack</span>
          </div>

          {/* T3 Artisan First-Crack Temperature & RoR Curve SVG */}
          {roasterTier >= 3 && (
            <FirstCrackCurveGauge progress={progress} damper={airflowDamper} />
          )}
        </div>

        {/* Completion Feedback Banner */}
        {lastResult && (
          <div
            data-testid="roaster-result"
            className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#2B1B17] px-3.5 py-2.5 text-sm font-extrabold ${
              lastResult.quality === 'specialty'
                ? 'bg-[#FAF0C2] text-[#7A4F04]'
                : 'bg-[#EBF5E5] text-[#1C5D49]'
            }`}
          >
            <div>
              {lastResult.quality === 'specialty' ? (
                <div data-testid="roaster-specialty-banner">
                  ★ SPECIALTY GRADE! +{lastResult.batchKg} kg{' '}
                  {lastResult.varietal === 'arabica'
                    ? ''
                    : `${VARIETAL_CONFIG[lastResult.varietal].shortName} `}
                  {PROFILE_META[lastResult.profile].label}
                  {lastResult.instantCooled ? ' · Instant Cooled' : ''}
                </div>
              ) : (
                <div>
                  +{lastResult.batchKg} kg{' '}
                  {lastResult.varietal === 'arabica'
                    ? ''
                    : `${VARIETAL_CONFIG[lastResult.varietal].shortName} `}
                  {PROFILE_META[lastResult.profile].label}
                  {lastResult.autoRoasted ? ' (Auto-Preset)' : ' (Standard)'}
                </div>
              )}
              {lastResult.quality === 'specialty' && (
                <div className="text-[11px] font-bold text-[#5B4136]">
                  +40% Coin Bonus &amp; +2 Café Reputation · Rest 1d for ★ Peak Rested (+15%)!
                </div>
              )}
            </div>
            <span className="tabular-nums text-xs text-[#2B1B17]">
              L:{activeRoasted.light} · M:{activeRoasted.medium} · D:{activeRoasted.dark} kg
            </span>
          </div>
        )}

        {/* Primary Manual Roasting Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-bold tabular-nums text-[#5B4136]">
            <div>
              {VARIETAL_CONFIG[varietal].shortName} Roasted: L {activeRoasted.light} · M{' '}
              {activeRoasted.medium} · D {activeRoasted.dark} kg
            </div>
            {activeSpecialty.light + activeSpecialty.medium + activeSpecialty.dark > 0 && (
              <div className="text-[11px] font-extrabold text-[#8E650C]">
                ★ Specialty: L {activeSpecialty.light} · M {activeSpecialty.medium} · D{' '}
                {activeSpecialty.dark} kg
              </div>
            )}
          </div>

          <div
            onPointerDown={stopProp}
            onTouchStart={stopProp}
            className="flex flex-wrap items-center gap-2"
          >
            {roasting ? (
              <>
                <button
                  type="button"
                  data-testid="roaster-drop-btn"
                  onClick={() => dropBatch(undefined, false)}
                  className="terracotta-btn min-h-[44px] cursor-pointer rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap"
                >
                  Drop Batch [Space]
                </button>
                {/* Guardrail #3: >= 44px touch-isolated T3 Instant Cooling Tray button */}
                {roasterTier >= 3 && (
                  <button
                    type="button"
                    data-testid="roaster-instant-cool-btn"
                    onPointerDown={stopProp}
                    onTouchStart={stopProp}
                    onClick={() => dropBatch(undefined, true)}
                    className="min-h-[44px] cursor-pointer rounded-xl border-2 border-[#2B1B17] bg-[#3E7C8B] px-4 py-2.5 text-sm font-extrabold whitespace-nowrap text-[#FFF9ED] shadow-[0_3px_0_#2B1B17] hover:bg-[#4E92A3]"
                  >
                    ❄ Instant Cooling Tray
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setRoasterModalOpen(false)}
                  className="journal-btn min-h-[44px] cursor-pointer rounded-xl px-4 py-2.5 text-sm font-extrabold whitespace-nowrap"
                >
                  Done
                </button>
                <button
                  type="button"
                  disabled={!canRoastSelected}
                  data-testid="roaster-start-btn"
                  onClick={startRoast}
                  className="terracotta-btn min-h-[44px] cursor-pointer rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {activeGreenKg < 2 ? 'Need 2 kg Beans' : `Start Roast (${batchKg} kg)`}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Tier 3 Auto-Roast Presets Controller Section */}
        <div className="mt-4 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold tracking-wide text-[#2B1B17] uppercase">
              Auto-Roast Presets (Standard)
            </span>
            {hasAutoPresets ? (
              <span className="rounded-md border border-[#2B1B17] bg-[#D6E8C8] px-2 py-0.5 text-[10px] font-extrabold text-[#1C5D49]">
                Controller Installed ✓
              </span>
            ) : (
              <span className="text-[11px] font-bold text-[#6E4730]">
                {reputation >= REPUTATION_TIER_3_MIN
                  ? `Buy Profile Presets (${UPGRADE_COSTS.profilePresetsController}c) in Farm Supply`
                  : `Unlocks at Tier 3 Master Roaster (${REPUTATION_TIER_3_MIN}+ Rep)`}
              </span>
            )}
          </div>

          {hasAutoPresets && (
            <>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(['light', 'medium', 'dark'] as const).map((profile) => (
                  <button
                    key={profile}
                    type="button"
                    disabled={!canRoastSelected}
                    data-testid={`auto-roast-${profile}`}
                    onClick={() => handleAutoRoast(profile)}
                    className={`min-h-[42px] cursor-pointer rounded-lg border-2 border-[#2B1B17] px-2.5 py-1.5 text-xs font-extrabold transition-opacity disabled:cursor-not-allowed disabled:opacity-40 ${PROFILE_META[profile].bg} ${PROFILE_META[profile].text}`}
                  >
                    Auto {profile[0].toUpperCase() + profile.slice(1)}
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[10px] font-bold text-[#5B4136]">
                Instant Standard batch ({batchKg} kg). Manual roasting remains open for ★ Specialty
                Grade!
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

