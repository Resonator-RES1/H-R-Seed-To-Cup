import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine } from '../engine/audioEngine';
import { mapKeyCodeToAction } from '../engine/input';
import {
  ROAST_ZONES,
  evaluateRoastDrop,
  getProfileForProgress,
  getRoastCrackPhase,
  getSweetSpotRange,
} from '../engine/roastLogic';
import {
  REPUTATION_TIER_3_MIN,
  RoastProfile,
  RoastQuality,
  UPGRADE_COSTS,
  VARIETAL_CONFIG,
  VarietalId,
} from '../engine/worldConfig';
import { useGameStore } from '../state/gameStore';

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

export function RoasterModal() {
  const inventory = useGameStore((s) => s.inventory);
  const orders = useGameStore((s) => s.orders);
  const reputation = useGameStore((s) => s.reputation);
  const completeRoast = useGameStore((s) => s.completeRoast);
  const setRoasterModalOpen = useGameStore((s) => s.setRoasterModalOpen);

  const greenByVarietal: Record<VarietalId, number> = {
    arabica: inventory.greenBeansKg,
    bourbon: inventory.bourbonGreenBeansKg,
    geisha: inventory.geishaGreenBeansKg,
  };

  const roastedByVarietal = {
    arabica: inventory.roasted,
    bourbon: inventory.bourbonRoasted,
    geisha: inventory.geishaRoasted,
  };

  const [varietal, setVarietal] = useState<VarietalId>(() => {
    if (inventory.greenBeansKg >= 2) return 'arabica';
    if (inventory.bourbonGreenBeansKg >= 2) return 'bourbon';
    if (inventory.geishaGreenBeansKg >= 2) return 'geisha';
    return 'arabica';
  });

  const activeGreenKg = greenByVarietal[varietal];
  const activeEvenlyDriedKg = inventory.evenlyDriedGreen[varietal];
  const activeRoasted = roastedByVarietal[varietal];
  const activeSpecialty = inventory.specialtyRoasted[varietal];

  const [batchKg, setBatchKg] = useState<2 | 4>(() => (activeGreenKg >= 4 ? 4 : 2));
  const [preferEvenlyDried, setPreferEvenlyDried] = useState<boolean>(true);
  const [roasting, setRoasting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastResult, setLastResult] = useState<{
    batchKg: number;
    profile: RoastProfile;
    varietal: VarietalId;
    quality: RoastQuality;
    autoRoasted?: boolean;
  } | null>(null);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const progressRef = useRef<number>(0);
  const roastingRef = useRef<boolean>(false);
  const lastCrackleMsRef = useRef<number>(0);

  const usingEvenlyDried = preferEvenlyDried && activeEvenlyDriedKg >= batchKg;
  const hasAutoPresets = inventory.upgrades.profilePresetsController;

  // Keep batch size valid if available green beans drop below 4 kg
  useEffect(() => {
    if (!roasting && batchKg === 4 && activeGreenKg < 4) {
      setBatchKg(2);
    }
  }, [activeGreenKg, batchKg, roasting]);

  const stopAnimation = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const dropBatch = useCallback(
    (forcedProgress?: number) => {
      if (!roastingRef.current) return;
      roastingRef.current = false;
      stopAnimation();
      setRoasting(false);

      const dropProgress = forcedProgress ?? progressRef.current;
      const evaluation = evaluateRoastDrop(dropProgress, usingEvenlyDried);
      const ok = completeRoast(
        batchKg,
        evaluation.profile,
        varietal,
        evaluation.quality,
        usingEvenlyDried
      );
      if (ok) {
        setLastResult({
          batchKg,
          profile: evaluation.profile,
          varietal,
          quality: evaluation.quality,
        });
      }
    },
    [batchKg, completeRoast, stopAnimation, usingEvenlyDried, varietal]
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

      // Synthesize subtle acoustic crackle during First Crack & Second Crack
      const phase = getRoastCrackPhase(next);
      if (phase === 'first_crack' && now - lastCrackleMsRef.current > 240) {
        lastCrackleMsRef.current = now;
        audioEngine.playRoastCrackle('first');
      } else if (phase === 'second_crack' && now - lastCrackleMsRef.current > 145) {
        lastCrackleMsRef.current = now;
        audioEngine.playRoastCrackle('second');
      }

      if (next >= 1) {
        dropBatch(1);
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [activeGreenKg, batchKg, dropBatch]);

  const handleAutoRoast = (profile: RoastProfile) => {
    if (roasting || !hasAutoPresets || activeGreenKg < batchKg) return;
    audioEngine.unlock();
    const ok = completeRoast(batchKg, profile, varietal, 'standard', false);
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

  // Spacebar drops the active batch cleanly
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
  const liveEval = evaluateRoastDrop(progress, usingEvenlyDried);
  const openOrders = orders.filter((o) => !o.completed);
  const matchingOrder = openOrders.find((o) => o.varietal === varietal) ?? openOrders[0] ?? null;
  const canRoastSelected = activeGreenKg >= batchKg && !roasting;

  const sweetSpotPct = Math.round(getSweetSpotRange('medium', usingEvenlyDried).zoneFraction * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="roaster-modal-title"
      data-testid="roaster-modal"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !roasting) {
          setRoasterModalOpen(false);
        }
      }}
    >
      <div className="parchment-card flex max-h-[92vh] w-full max-w-xl flex-col overflow-y-auto rounded-2xl p-5 text-[#2B1B17] sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="roaster-modal-title" className="font-display text-2xl font-extrabold">
              Drum Roaster
            </h2>
            <p className="mt-0.5 text-xs font-bold text-[#5B4136] sm:text-sm">
              Drop inside the golden <strong className="text-[#8E650C]">★ Sweet-Spot</strong> for
              Specialty Grade (+40% coins · +2 Rep).
            </p>
          </div>
          <button
            type="button"
            disabled={roasting}
            aria-label="Close Roaster"
            onClick={() => setRoasterModalOpen(false)}
            className="parchment-btn flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-base font-extrabold disabled:cursor-not-allowed disabled:opacity-40"
          >
            ✕
          </button>
        </div>

        {/* 3-Varietal Selector Tabs */}
        <div className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#EBD9B7] p-1">
          {(['arabica', 'bourbon', 'geisha'] as const).map((v) => {
            const active = varietal === v;
            const kg = greenByVarietal[v];
            const evenKg = inventory.evenlyDriedGreen[v];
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

        {/* Stock + Order Target Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] px-3.5 py-2 text-xs font-extrabold">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#5B4136]">Green Stock:</span>
            <span className="tabular-nums text-[#1C5D49]" data-testid="roaster-green-stock">
              {activeGreenKg} kg
            </span>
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
                  ? `★ Using Raked (+8% Sweet-Spot)`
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

        {/* Batch Size Selector */}
        <div className="mt-3.5 flex items-center justify-between gap-3">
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
          <div className="flex items-center gap-2">
            {([2, 4] as const).map((size) => {
              const selected = batchKg === size;
              const disabled = roasting || activeGreenKg < size;
              return (
                <button
                  key={size}
                  type="button"
                  disabled={disabled}
                  data-testid={`roaster-batch-${size}`}
                  onClick={() => setBatchKg(size)}
                  className={`cursor-pointer rounded-xl border-2 border-[#2B1B17] px-4 py-1.5 text-sm font-extrabold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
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
            {/* 3 Colored Roast Zones + Golden Sweet-Spot Windows */}
            <div className="relative flex h-12 w-full overflow-hidden rounded-xl border-2 border-[#2B1B17] shadow-[inset_0_2px_0_rgba(255,255,255,0.22)]">
              {ROAST_ZONES.map((zone, idx) => {
                const widthPct = (zone.end - zone.start) * 100;
                const ss = getSweetSpotRange(zone.profile, usingEvenlyDried);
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
                    {/* Golden Sweet-Spot Highlight Window */}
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

            {/* Sweeping Needle */}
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
                  +40% Coin Bonus &amp; +2 Café Reputation on delivery!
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

          <div className="flex items-center gap-2.5">
            {roasting ? (
              <button
                type="button"
                data-testid="roaster-drop-btn"
                onClick={() => dropBatch()}
                className="terracotta-btn cursor-pointer rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap"
              >
                Drop Batch [Space]
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setRoasterModalOpen(false)}
                  className="parchment-btn cursor-pointer rounded-xl px-4 py-2.5 text-sm font-extrabold whitespace-nowrap"
                >
                  Done
                </button>
                <button
                  type="button"
                  disabled={!canRoastSelected}
                  data-testid="roaster-start-btn"
                  onClick={startRoast}
                  className="terracotta-btn cursor-pointer rounded-xl px-5 py-2.5 text-sm font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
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
                  ? `Buy Profile Presets (${UPGRADE_COSTS.profilePresetsController}c) in City Supply`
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
                    className={`cursor-pointer rounded-lg border-2 border-[#2B1B17] px-2.5 py-1.5 text-xs font-extrabold transition-opacity disabled:cursor-not-allowed disabled:opacity-40 ${PROFILE_META[profile].bg} ${PROFILE_META[profile].text}`}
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
