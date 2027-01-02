import React from 'react';
import {
  CONSTRUCTIBLE_BUILDING_IDS,
  ESTATE_BUILDING_BLUEPRINTS,
  HIGHLAND_INGA_MATURE_DAYS,
  computeShadeTreeStage,
} from '../data/estateBuildings';
import { getWorldMap } from '../data/maps/mapRegistry';
import { useGameStore } from '../state/gameStore';
import { ModalFrame } from './ModalFrame';

export function FieldJournalModal() {
  const buildingsState = useGameStore((s) => s.buildingsState);
  const shadeTrees = useGameStore((s) => s.shadeTrees);
  const locations = useGameStore((s) => s.locations);
  const day = useGameStore((s) => s.day);
  const season = useGameStore((s) => s.season);
  const reputation = useGameStore((s) => s.reputation);
  const setJournalModalOpen = useGameStore((s) => s.setJournalModalOpen);

  const glasshouseTiles = locations.glasshouse_interior?.tiles ?? [];
  let glasshouseTotalBeds = 0;
  let glasshousePlanted = 0;
  for (let ty = 0; ty < glasshouseTiles.length; ty++) {
    for (let tx = 0; tx < glasshouseTiles[ty].length; tx++) {
      const t = glasshouseTiles[ty][tx];
      if (t.plantable) {
        glasshouseTotalBeds++;
        if (t.cropStage !== null) glasshousePlanted++;
      }
    }
  }

  return (
    <ModalFrame
      titleId="field-journal-title"
      title="Highland Field Journal"
      subtitle={`Estate Ledger · Day ${day} (${season}) · ${reputation} Rep`}
      dialogTestId="field-journal-modal"
      maxWidthClass="max-w-xl"
      closeLabel="Close Field Journal"
      closeTestId="journal-close-btn"
      onClose={() => setJournalModalOpen(false)}
    >
      <div className="flex-1 space-y-4 overflow-y-auto pr-0.5 text-[#2B1B17]">
        {/* West Processing Terrace Buildings */}
        <section className="space-y-2">
          <div className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
            West Processing Terrace Buildings
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {CONSTRUCTIBLE_BUILDING_IDS.map((id) => {
              const bp = ESTATE_BUILDING_BLUEPRINTS[id];
              const prog = buildingsState[id];
              return (
                <div
                  key={id}
                  data-testid={`journal-building-${id}`}
                  className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3"
                >
                  <div className="font-display text-sm font-extrabold text-[#2B1B17]">
                    {bp.name}
                  </div>
                  <div className="mt-1 text-[11px] font-bold text-[#5C4234]">
                    {prog.status === 'built' ? (
                      <span className="text-[#1C5D49]">Complete ✓ · Enterable</span>
                    ) : prog.status === 'constructing' ? (
                      <span className="text-[#B8541A]">
                        Building · {prog.daysRemaining}{' '}
                        {prog.daysRemaining === 1 ? 'day' : 'days'} left
                      </span>
                    ) : (
                      <span>
                        Unbuilt · {bp.costCoins}c / {bp.costWood}W / {bp.costStone}S
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Glasshouse Climate Summary */}
        <section className="rounded-xl border-2 border-[#2B1B17] bg-[#EDF3E4] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-extrabold text-[#2B1B17]">
              Highland Glasshouse Beds
            </h3>
            <span className="font-mono-num text-xs font-extrabold text-[#2E5A38]">
              {glasshousePlanted} / {glasshouseTotalBeds} planted
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-[#485E43]">
            Climate-controlled year-round growing sheltered from outdoor rain. Refill your watering
            can at the north limestone trough.
          </p>
        </section>

        {/* Agroforestry Shade Canopy */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Highland Inga Shade Canopy ({shadeTrees.length})
            </div>
            <span className="text-[11px] font-bold text-[#6A4E3B]">
              Matures in {HIGHLAND_INGA_MATURE_DAYS} days · 3×3 shade ring
            </span>
          </div>

          {shadeTrees.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-[#B79A73] bg-[#F7ECDA]/70 p-3 text-xs font-bold text-[#6A4E3B]">
              No Highland Inga shade trees planted yet. Purchase saplings from Tamsin’s Farm Supply
              (Buildings &amp; Trees tab) to create dappled agroforestry shade around coffee rows.
            </div>
          ) : (
            <div className="space-y-1.5">
              {shadeTrees.map((tree) => {
                const stage = computeShadeTreeStage(tree.daysGrown);
                const mapName = getWorldMap(tree.mapId).name;
                return (
                  <div
                    key={tree.id}
                    className="flex items-center justify-between rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] px-3 py-2 text-xs font-bold"
                  >
                    <span>
                      {mapName} ({tree.tx}, {tree.ty})
                    </span>
                    <span
                      className={
                        stage === 'mature' ? 'font-extrabold text-[#1C5D49]' : 'text-[#7A563C]'
                      }
                    >
                      {stage === 'mature'
                        ? 'Mature Canopy · 3×3 Shade Active ✓'
                        : `${stage === 'young' ? 'Young Tree' : 'Sapling'} · Day ${tree.daysGrown}/${HIGHLAND_INGA_MATURE_DAYS}`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Varietal Quick Reference */}
        <section className="rounded-xl border-2 border-[#2B1B17] bg-[#FAF1DF] p-3">
          <div className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
            Highland Varietal Reference
          </div>
          <ul className="mt-1.5 space-y-1 text-xs font-semibold text-[#5C4234]">
            <li>
              <strong className="text-[#2B1B17]">Arabica:</strong> 6 watered days · 3d regrow ·
              balanced daily staple.
            </li>
            <li>
              <strong className="text-[#2B1B17]">Yellow Bourbon:</strong> 9 watered days · 4d
              regrow · 1.6× order value.
            </li>
            <li>
              <strong className="text-[#2B1B17]">Highland Geisha:</strong> 12 watered days · 5d
              regrow · 2.2× floral reserve.
            </li>
          </ul>
        </section>
      </div>
    </ModalFrame>
  );
}
