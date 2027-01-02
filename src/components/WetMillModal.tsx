import React, { useState } from 'react';
import {
  getCherryItemId,
  getFermentedItemId,
  getParchmentItemId,
  getPulpedItemId,
  getWashedItemId,
} from '../data/items';
import { getDepulperCapacityForTier } from '../data/hardwareTiers';
import { VARIETAL_CONFIG, VarietalId } from '../engine/worldConfig';
import { getGlobalItemBreakdown } from '../sim/globalStorage';
import { WetMillBatchState, WetMillStationId, computeAnaerobicGaugeState } from '../sim/wetMill';
import { useGameStore } from '../state/gameStore';
import { ItemIcon } from './ItemIcons';
import { ModalFrame } from './ModalFrame';

const VARIETALS: readonly VarietalId[] = ['arabica', 'bourbon', 'geisha'];

function AnaerobicPressureGauge({ batch }: { batch: WetMillBatchState }) {
  const gauge = computeAnaerobicGaugeState(batch);

  // Needle sweeps from -115° (Day 0) -> ~0° (Day 2.5 target) -> +115° (Day 4+ danger)
  const clamped = Math.max(0, Math.min(4.5, batch.daysActive));
  const angleDeg = -115 + (clamped / 4.5) * 230;

  return (
    <div className="flex flex-col items-center rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] p-3">
      <svg viewBox="0 0 180 106" className="h-24 w-44" aria-hidden="true">
        {/* Dial background */}
        <path
          d="M 24 88 A 66 66 0 1 1 156 88"
          fill="none"
          stroke="#E5D5B5"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Building zone (Day 0-1) */}
        <path
          d="M 24 88 A 66 66 0 0 1 62 28"
          fill="none"
          stroke="#D7A74C"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Green Exotic Micro-Lot sweet spot (Day 2-3) */}
        <path
          d="M 65 27 A 66 66 0 0 1 124 31"
          fill="none"
          stroke="#3E8E52"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Red Over-Ferment danger zone (Day 4+) */}
        <path
          d="M 128 34 A 66 66 0 0 1 156 88"
          fill="none"
          stroke="#C84632"
          strokeWidth="14"
          strokeLinecap="round"
        />
        {/* Needle */}
        <g transform={`translate(90 82) rotate(${angleDeg})`}>
          <line x1="0" y1="0" x2="0" y2="-50" stroke="#2B1B17" strokeWidth="4" strokeLinecap="round" />
          <circle cx="0" cy="0" r="6" fill="#C4512D" stroke="#2B1B17" strokeWidth="2.2" />
        </g>
        <text x="16" y="102" fontSize="10" fontWeight="800" fill="#6E4730">
          0d
        </text>
        <text x="72" y="14" fontSize="10" fontWeight="800" fill="#1C5D49">
          ★ 2–3d
        </text>
        <text x="148" y="102" fontSize="10" fontWeight="800" fill="#A43322">
          4d+
        </text>
      </svg>

      <div
        data-testid="anaerobic-gauge-label"
        className={`mt-1 rounded-lg border border-[#2B1B17] px-2.5 py-0.5 text-xs font-extrabold ${
          gauge.zone === 'target'
            ? 'bg-[#D6E8C8] text-[#1C5D49]'
            : gauge.zone === 'overferment'
              ? 'bg-[#F8CEC6] text-[#9A281A]'
              : 'bg-[#FAF0D1] text-[#7D5308]'
        }`}
      >
        {gauge.label}
      </div>
    </div>
  );
}

export function WetMillModal() {
  const activeStation = useGameStore((s) => s.activeWetMillStation);
  const setActiveStation = useGameStore((s) => s.setActiveWetMillStation);
  const machineTiers = useGameStore((s) => s.machineTiers);
  const wetMill = useGameStore((s) => s.wetMillStations);
  const backpackSlots = useGameStore((s) => s.backpackSlots);
  const chests = useGameStore((s) => s.chests);
  const storageContainers = useGameStore((s) => s.storageContainers);

  const runDepulper = useGameStore((s) => s.runDepulper);
  const collectDepulper = useGameStore((s) => s.collectDepulper);
  const loadFermenter = useGameStore((s) => s.loadFermenter);
  const collectFermenter = useGameStore((s) => s.collectFermenter);
  const runHuller = useGameStore((s) => s.runHuller);
  const collectHuller = useGameStore((s) => s.collectHuller);

  const [varietal, setVarietal] = useState<VarietalId>('arabica');
  const [fermentMode, setFermentMode] = useState<'washed' | 'anaerobic'>('washed');

  if (!activeStation) return null;

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const tabs: Array<{ id: WetMillStationId; label: string; tier: number; ready: boolean }> = [
    {
      id: 'depulper',
      label: 'Depulper',
      tier: machineTiers.depulper,
      ready: wetMill.depulper.status === 'ready',
    },
    {
      id: 'fermenter',
      label: 'Fermenter',
      tier: machineTiers.fermenter,
      ready:
        wetMill.fermenter.status === 'ready' ||
        (wetMill.fermenter.status === 'active' &&
          wetMill.fermenter.mode === 'anaerobic' &&
          wetMill.fermenter.daysActive >= 2),
    },
    {
      id: 'huller',
      label: 'Huller',
      tier: machineTiers.huller,
      ready: wetMill.huller.status === 'ready',
    },
  ];

  const depCap = getDepulperCapacityForTier(machineTiers.depulper);
  const fermCap = machineTiers.fermenter >= 3 ? 8 : machineTiers.fermenter === 2 ? 6 : machineTiers.fermenter === 1 ? 4 : 0;
  const hullCap = machineTiers.huller >= 2 ? 12 : machineTiers.huller === 1 ? 6 : 0;

  const pools = { backpackSlots, chests, storageContainers };
  const cherryBreakdown = getGlobalItemBreakdown(pools, getCherryItemId(varietal));
  const pulpedBreakdown = getGlobalItemBreakdown(pools, getPulpedItemId(varietal));
  const parchmentBreakdown = getGlobalItemBreakdown(pools, getParchmentItemId(varietal));

  const cherryStock = cherryBreakdown.total;
  const pulpedStock = pulpedBreakdown.total;
  const parchmentStock = parchmentBreakdown.total;

  const renderVarietalPicker = (
    stockGetter: (v: VarietalId) => number,
    itemGetter: (v: VarietalId) => ReturnType<typeof getCherryItemId>
  ) => (
    <div className="grid grid-cols-3 gap-2">
      {VARIETALS.map((v) => {
        const qty = stockGetter(v);
        const active = varietal === v;
        return (
          <button
            key={v}
            type="button"
            data-testid={`wetmill-var-${v}`}
            onPointerDown={stopProp}
            onTouchStart={stopProp}
            onClick={() => setVarietal(v)}
            className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 px-2 py-2 text-xs font-extrabold transition-colors ${
              active
                ? 'border-[#C4512D] bg-[#FFF8EB] shadow-[0_2px_0_#C4512D]'
                : 'border-[#2B1B17] bg-[#F5E8CE] hover:bg-[#FFF8EB]'
            }`}
          >
            <ItemIcon itemId={itemGetter(v)} className="h-7 w-7" />
            <span className="mt-1">{VARIETAL_CONFIG[v].shortName}</span>
            <span className="font-mono-num text-[11px] text-[#5C4234]">{qty} kg</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <ModalFrame
      titleId="wet-mill-modal-title"
      title="Wet Mill Barn"
      subtitle="Honey, Washed & Sealed Anaerobic Processing Chain"
      dialogTestId="wet-mill-modal"
      maxWidthClass="max-w-xl"
      closeLabel="Close Wet Mill"
      closeTestId="wet-mill-close-btn"
      onClose={() => setActiveStation(null)}
    >
      <div
        onPointerDown={stopProp}
        onTouchStart={stopProp}
        className="flex flex-1 flex-col gap-3.5 overflow-y-auto"
      >
        {/* Station Tabs */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border-2 border-[#2B1B17] bg-[#E8D7B7] p-1">
          {tabs.map((tab) => {
            const active = activeStation === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`wetmill-tab-${tab.id}`}
                onClick={() => setActiveStation(tab.id)}
                className={`relative min-h-[42px] cursor-pointer rounded-lg px-2 py-1.5 text-xs font-extrabold transition-colors ${
                  active
                    ? 'border-2 border-[#2B1B17] bg-[#C4512D] text-[#FFF9ED]'
                    : 'border-2 border-transparent text-[#2B1B17] hover:bg-[#F5E8CE]'
                }`}
              >
                <div>{tab.label}</div>
                <div className="font-mono-num text-[10px] opacity-90">
                  {tab.tier > 0 ? `Tier ${tab.tier}` : 'Not Installed'}
                </div>
                {tab.ready && (
                  <span className="absolute top-1 right-1 h-2.5 w-2.5 rounded-full border border-[#2B1B17] bg-[#55B367]" />
                )}
              </button>
            );
          })}
        </div>

        {/* DEPULPER TAB */}
        {activeStation === 'depulper' && (
          <section className="space-y-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-4">
            {machineTiers.depulper === 0 ? (
              <div className="py-4 text-center">
                <h3 className="font-display text-base font-extrabold">Depulper Pad Empty</h3>
                <p className="mt-1 text-xs font-bold text-[#5C4234]">
                  Install a T1 Hand-Crank Depulper at Rowan&apos;s Farm Supply (Tools &amp; Hardware
                  tab) to start Honey &amp; Washed processing.
                </p>
              </div>
            ) : wetMill.depulper.status === 'ready' ? (
              <div className="space-y-3 text-center">
                <div className="flex justify-center">
                  <ItemIcon itemId={getPulpedItemId(wetMill.depulper.varietal)} className="h-12 w-12" />
                </div>
                <div className="font-display text-base font-extrabold text-[#1C5D49]">
                  +{wetMill.depulper.batchKg} kg {VARIETAL_CONFIG[wetMill.depulper.varietal].shortName}{' '}
                  Pulped Beans Ready!
                </div>
                <p className="text-xs font-bold text-[#5C4234]">
                  Dry directly on Raised Beds for <strong>Honey Process</strong>, or soak in the
                  Fermenter for <strong>Washed Process</strong>.
                </p>
                <button
                  type="button"
                  data-testid="wetmill-depulper-collect"
                  onClick={() => collectDepulper()}
                  className="terracotta-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold"
                >
                  Collect {wetMill.depulper.batchKg} kg Pulped Beans
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>
                    {machineTiers.depulper >= 2
                      ? 'T2 Cast-Iron Disc Depulper (0 Energy)'
                      : 'T1 Hand-Crank Depulper (4 Energy)'}
                  </span>
                  <span className="font-mono-num text-[#6E4730]">Max {depCap} kg/batch</span>
                </div>
                {renderVarietalPicker(
                  (v) => getGlobalItemBreakdown(pools, getCherryItemId(v)).total,
                  getCherryItemId
                )}
                {cherryBreakdown.storage > 0 && (
                  <p className="font-mono-num text-center text-[11px] font-bold text-[#255C46]">
                    Storage Pull Active: {cherryBreakdown.backpack} Pack + {cherryBreakdown.storage} Storage
                  </p>
                )}
                <button
                  type="button"
                  disabled={cherryStock <= 0}
                  data-testid="wetmill-depulper-run"
                  onClick={() => runDepulper(varietal, Math.min(depCap, cherryStock))}
                  className="terracotta-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {cherryStock > 0
                    ? `Depulp ${Math.min(depCap, cherryStock)} kg ${VARIETAL_CONFIG[varietal].shortName} Cherries`
                    : `No ${VARIETAL_CONFIG[varietal].shortName} Cherries in Pack or Storage`}
                </button>
              </>
            )}
          </section>
        )}

        {/* FERMENTER TAB */}
        {activeStation === 'fermenter' && (
          <section className="space-y-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-4">
            {machineTiers.fermenter === 0 ? (
              <div className="py-4 text-center">
                <h3 className="font-display text-base font-extrabold">Fermenter Pad Empty</h3>
                <p className="mt-1 text-xs font-bold text-[#5C4234]">
                  Install a T1 Cedar Wash Tank, T2 Ceramic Vat, or T3 Sealed Anaerobic Tank at
                  Rowan&apos;s Farm Supply.
                </p>
              </div>
            ) : wetMill.fermenter.status !== 'idle' ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>
                    {wetMill.fermenter.mode === 'anaerobic'
                      ? 'Sealed Anaerobic Lot'
                      : 'Washed Mucilage Soak'}{' '}
                    · {wetMill.fermenter.batchKg} kg{' '}
                    {VARIETAL_CONFIG[wetMill.fermenter.varietal].shortName}
                  </span>
                  <span className="font-mono-num text-[#6E4730]">
                    Day {wetMill.fermenter.daysActive}
                  </span>
                </div>

                {wetMill.fermenter.mode === 'anaerobic' ? (
                  <AnaerobicPressureGauge batch={wetMill.fermenter} />
                ) : (
                  <div className="rounded-xl border-2 border-[#2B1B17] bg-[#FBF3E2] p-3 text-center text-xs font-bold text-[#255C46]">
                    {wetMill.fermenter.status === 'ready'
                      ? 'Clean mucilage wash complete — ready to pull and dry!'
                      : 'Soaking in highland spring water — ready tomorrow morning (1d).'}
                  </div>
                )}

                <div className="flex items-center justify-center">
                  <ItemIcon
                    itemId={
                      wetMill.fermenter.mode === 'anaerobic'
                        ? getFermentedItemId(wetMill.fermenter.varietal)
                        : getWashedItemId(wetMill.fermenter.varietal)
                    }
                    className="h-10 w-10"
                  />
                </div>

                <button
                  type="button"
                  disabled={wetMill.fermenter.status !== 'ready'}
                  data-testid="wetmill-fermenter-collect"
                  onClick={() => collectFermenter()}
                  className="terracotta-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {wetMill.fermenter.mode === 'anaerobic'
                    ? wetMill.fermenter.daysActive >= 4
                      ? 'Pull Over-Fermented Lot (-1 Grade)'
                      : wetMill.fermenter.daysActive >= 2
                        ? '★ Pull Exotic Micro-Lot (+35% Value)'
                        : 'Pressurizing Overnight… (Ready Day 2)'
                    : wetMill.fermenter.status === 'ready'
                      ? `Collect ${wetMill.fermenter.batchKg} kg Washed Beans`
                      : 'Washing Overnight…'}
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>
                    {machineTiers.fermenter >= 3
                      ? 'T3 Sealed Anaerobic Tank'
                      : machineTiers.fermenter === 2
                        ? 'T2 Glazed Ceramic Vat (+1 Grade Clarity)'
                        : 'T1 Cedar Wash Tank'}
                  </span>
                  <span className="font-mono-num text-[#6E4730]">Max {fermCap} kg</span>
                </div>

                {/* Washed vs Anaerobic Mode Switch */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="wetmill-mode-washed"
                    onClick={() => setFermentMode('washed')}
                    className={`min-h-[44px] cursor-pointer rounded-xl border-2 px-3 py-2 text-xs font-extrabold ${
                      fermentMode === 'washed'
                        ? 'border-[#2B1B17] bg-[#3E7C8B] text-[#FFF9ED]'
                        : 'border-[#2B1B17] bg-[#FBF3E2] text-[#2B1B17]'
                    }`}
                  >
                    Washed Soak (Pulped · 1d)
                  </button>
                  <button
                    type="button"
                    disabled={machineTiers.fermenter < 3}
                    data-testid="wetmill-mode-anaerobic"
                    onClick={() => setFermentMode('anaerobic')}
                    className={`min-h-[44px] cursor-pointer rounded-xl border-2 px-3 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45 ${
                      fermentMode === 'anaerobic'
                        ? 'border-[#2B1B17] bg-[#8E4432] text-[#FFF9ED]'
                        : 'border-[#2B1B17] bg-[#FBF3E2] text-[#2B1B17]'
                    }`}
                  >
                    {machineTiers.fermenter >= 3
                      ? '★ Anaerobic (Cherries · 2–3d)'
                      : 'Anaerobic (Needs T3 Tank)'}
                  </button>
                </div>

                {fermentMode === 'anaerobic'
                  ? renderVarietalPicker(
                      (v) => getGlobalItemBreakdown(pools, getCherryItemId(v)).total,
                      getCherryItemId
                    )
                  : renderVarietalPicker(
                      (v) => getGlobalItemBreakdown(pools, getPulpedItemId(v)).total,
                      getPulpedItemId
                    )}
                {(fermentMode === 'anaerobic' ? cherryBreakdown.storage : pulpedBreakdown.storage) > 0 && (
                  <p className="font-mono-num text-center text-[11px] font-bold text-[#255C46]">
                    Storage Pull Active: Pack + Farm Storage
                  </p>
                )}

                <button
                  type="button"
                  disabled={(fermentMode === 'anaerobic' ? cherryStock : pulpedStock) <= 0}
                  data-testid="wetmill-fermenter-load"
                  onClick={() =>
                    loadFermenter(
                      fermentMode,
                      varietal,
                      Math.min(fermCap, fermentMode === 'anaerobic' ? cherryStock : pulpedStock)
                    )
                  }
                  className="terracotta-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {fermentMode === 'anaerobic'
                    ? cherryStock > 0
                      ? `Seal ${Math.min(fermCap, cherryStock)} kg Whole Cherries (Pull Day 2–3)`
                      : `No ${VARIETAL_CONFIG[varietal].shortName} Cherries`
                    : pulpedStock > 0
                      ? `Soak ${Math.min(fermCap, pulpedStock)} kg Pulped Beans (1d)`
                      : `No ${VARIETAL_CONFIG[varietal].shortName} Pulped Beans`}
                </button>
              </>
            )}
          </section>
        )}

        {/* HULLER TAB */}
        {activeStation === 'huller' && (
          <section className="space-y-3 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-4">
            {machineTiers.huller === 0 ? (
              <div className="py-4 text-center">
                <h3 className="font-display text-base font-extrabold">Parchment Huller Empty</h3>
                <p className="mt-1 text-xs font-bold text-[#5C4234]">
                  Install a T1 Wooden Hand Huller or T2 Brass Huller Mill at Rowan&apos;s Farm Supply
                  to strip dried parchment into roastable Green Beans.
                </p>
              </div>
            ) : wetMill.huller.status === 'ready' ? (
              <div className="space-y-3 text-center">
                <div className="font-display text-base font-extrabold text-[#1C5D49]">
                  +{wetMill.huller.batchKg} kg {VARIETAL_CONFIG[wetMill.huller.varietal].shortName}{' '}
                  Green Beans Hulled!
                </div>
                <p className="text-xs font-bold text-[#5C4234]">
                  Freshly hulled at Day 0 — ready for Drum Roasting or Oak Cask aging.
                </p>
                <button
                  type="button"
                  data-testid="wetmill-huller-collect"
                  onClick={() => collectHuller()}
                  className="terracotta-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold"
                >
                  Collect {wetMill.huller.batchKg} kg Green Beans
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <span>
                    {machineTiers.huller >= 2
                      ? 'T2 Brass Huller Mill (+10% Yield · 0 Energy)'
                      : 'T1 Wooden Hand Huller (4 Energy)'}
                  </span>
                  <span className="font-mono-num text-[#6E4730]">Max {hullCap} kg/batch</span>
                </div>
                {renderVarietalPicker(
                  (v) => getGlobalItemBreakdown(pools, getParchmentItemId(v)).total,
                  getParchmentItemId
                )}
                {parchmentBreakdown.storage > 0 && (
                  <p className="font-mono-num text-center text-[11px] font-bold text-[#255C46]">
                    Storage Pull Active: {parchmentBreakdown.backpack} Pack + {parchmentBreakdown.storage} Storage
                  </p>
                )}
                <button
                  type="button"
                  disabled={parchmentStock <= 0}
                  data-testid="wetmill-huller-run"
                  onClick={() => runHuller(varietal, Math.min(hullCap, parchmentStock))}
                  className="terracotta-btn min-h-[44px] w-full cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {parchmentStock > 0
                    ? `Hull ${Math.min(hullCap, parchmentStock)} kg ${VARIETAL_CONFIG[varietal].shortName} Parchment`
                    : `No ${VARIETAL_CONFIG[varietal].shortName} Dried Parchment in Pack or Storage`}
                </button>
              </>
            )}
          </section>
        )}
      </div>
    </ModalFrame>
  );
}
