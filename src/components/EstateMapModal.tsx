import React, { useMemo } from 'react';
import {
  CONSTRUCTIBLE_BUILDING_IDS,
  ESTATE_BUILDING_BLUEPRINTS,
} from '../data/estateBuildings';
import { getWorldMap } from '../data/maps/mapRegistry';
import { REGULARS_CATALOG, REGULAR_IDS } from '../data/regulars';
import { TILE_SIZE } from '../engine/coords';
import { evaluateRegularPosition } from '../engine/regularSchedules';
import { formatClock } from '../engine/simulation';
import {
  VARIETAL_CONFIG,
  WorldMapId,
  formatSeasonName,
} from '../engine/worldConfig';
import { OAK_CASK_AGING_DAYS } from '../sim/freshness';
import { computeAnaerobicGaugeState } from '../sim/wetMill';
import { getLivePlayerPosition, useGameStore } from '../state/gameStore';
import { SaveQuillIcon } from './MenuIcons';
import { ModalFrame } from './ModalFrame';

interface MapPanelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  cols: number;
  rows: number;
}

const PANEL_TERRACE: MapPanelRect = { x: 18, y: 54, w: 184, h: 150, cols: 32, rows: 20 };
const PANEL_FARM: MapPanelRect = { x: 222, y: 66, w: 152, h: 126, cols: 24, rows: 16 };
const PANEL_VILLAGE: MapPanelRect = { x: 394, y: 38, w: 228, h: 184, cols: 48, rows: 36 };

function projectTile(panel: MapPanelRect, tx: number, ty: number): { x: number; y: number } {
  const nx = Math.max(0.04, Math.min(0.96, (tx + 0.5) / panel.cols));
  const ny = Math.max(0.05, Math.min(0.95, (ty + 0.5) / panel.rows));
  return {
    x: panel.x + nx * panel.w,
    y: panel.y + ny * panel.h,
  };
}

function resolveFarmerOverviewPin(
  activeMapId: WorldMapId
): { x: number; y: number; zoneNote: string } {
  const live = getLivePlayerPosition();
  const map = getWorldMap(activeMapId);

  if (activeMapId === 'processing_terrace') {
    const tx = live ? live.x / TILE_SIZE : map.spawnTile.tx;
    const ty = live ? live.y / TILE_SIZE : map.spawnTile.ty;
    return { ...projectTile(PANEL_TERRACE, tx, ty), zoneNote: 'West Processing Terrace' };
  }
  if (activeMapId === 'hillside_farm') {
    const tx = live ? live.x / TILE_SIZE : map.spawnTile.tx;
    const ty = live ? live.y / TILE_SIZE : map.spawnTile.ty;
    return { ...projectTile(PANEL_FARM, tx, ty), zoneNote: 'Hillside Coffee Farm' };
  }
  if (activeMapId === 'highland_town') {
    const tx = live ? live.x / TILE_SIZE : map.spawnTile.tx;
    const ty = live ? live.y / TILE_SIZE : map.spawnTile.ty;
    return { ...projectTile(PANEL_VILLAGE, tx, ty), zoneNote: 'Highland Village' };
  }
  if (activeMapId === 'cabin_interior') {
    return { ...projectTile(PANEL_FARM, 12, 3.5), zoneNote: 'Inside Farmhouse Cabin' };
  }
  if (activeMapId === 'wet_mill_interior') {
    return { ...projectTile(PANEL_TERRACE, 22, 5.5), zoneNote: 'Inside Wet Mill Barn' };
  }
  if (activeMapId === 'glasshouse_interior') {
    return { ...projectTile(PANEL_TERRACE, 9.5, 11.5), zoneNote: 'Inside Highland Glasshouse' };
  }
  return { ...projectTile(PANEL_TERRACE, 20.5, 13.5), zoneNote: 'Inside Roastery & Cupping Shed' };
}

export function EstateMapModal() {
  const activeMapId = useGameStore((s) => s.activeMapId);
  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const timeMinutes = useGameStore((s) => s.timeMinutes);
  const buildingsState = useGameStore((s) => s.buildingsState);
  const dryingRack = useGameStore((s) => s.dryingRack);
  const extraDryingRacks = useGameStore((s) => s.extraDryingRacks);
  const wetMillStations = useGameStore((s) => s.wetMillStations);
  const storageContainers = useGameStore((s) => s.storageContainers);
  const setMapModalOpen = useGameStore((s) => s.setMapModalOpen);
  const saveGameNow = useGameStore((s) => s.saveGameNow);

  const farmerPin = resolveFarmerOverviewPin(activeMapId);

  const regularMarkers = useMemo(
    () =>
      REGULAR_IDS.map((id) => {
        const def = REGULARS_CATALOG[id];
        const pose = evaluateRegularPosition(def, timeMinutes);
        const pt = projectTile(PANEL_VILLAGE, pose.tx, pose.ty);
        return {
          id,
          name: def.name,
          initial: def.name.charAt(0),
          color: def.portraitPalette.outfit,
          accent: def.portraitPalette.accent,
          locationLabel: pose.locationLabel,
          x: pt.x,
          y: pt.y,
        };
      }),
    [timeMinutes]
  );

  // Collect concise live station alerts across all 7 maps
  const stationAlerts = useMemo(() => {
    const items: Array<{ label: string; detail: string; urgent?: boolean }> = [];

    if (dryingRack.status === 'ready') {
      items.push({
        label: 'Main Drying Rack',
        detail: `${dryingRack.batchKg} kg ${VARIETAL_CONFIG[dryingRack.varietal].shortName} Ready!`,
        urgent: true,
      });
    } else if (dryingRack.status === 'drying') {
      items.push({
        label: 'Main Drying Rack',
        detail: `${dryingRack.daysRemaining}d left · ${VARIETAL_CONFIG[dryingRack.varietal].shortName}`,
      });
    }

    const extraReady = Object.values(extraDryingRacks).filter((r) => r.status === 'ready').length;
    const extraDrying = Object.values(extraDryingRacks).filter((r) => r.status === 'drying').length;
    if (extraReady > 0) {
      items.push({
        label: 'Extra Drying Beds',
        detail: `${extraReady} batch${extraReady > 1 ? 'es' : ''} Ready!`,
        urgent: true,
      });
    } else if (extraDrying > 0) {
      items.push({
        label: 'Extra Drying Beds',
        detail: `${extraDrying} bed${extraDrying > 1 ? 's' : ''} curing`,
      });
    }

    if (wetMillStations.depulper.status === 'ready') {
      items.push({
        label: 'Wet Mill Depulper',
        detail: `${wetMillStations.depulper.batchKg} kg Pulped Ready!`,
        urgent: true,
      });
    }

    const ferm = wetMillStations.fermenter;
    if (ferm.status !== 'idle' && ferm.batchKg > 0) {
      if (ferm.mode === 'anaerobic') {
        const g = computeAnaerobicGaugeState(ferm);
        items.push({
          label: 'Anaerobic Tank',
          detail:
            g.zone === 'target'
              ? `Day ${ferm.daysActive}/${ferm.targetMaxDays} · ★ Pull Now!`
              : g.zone === 'overferment'
                ? `Day ${ferm.daysActive} · Over-Fermented!`
                : `Day ${ferm.daysActive}/${ferm.targetMinDays} · Pressurizing`,
          urgent: g.zone === 'target' || g.zone === 'overferment',
        });
      } else {
        items.push({
          label: 'Wash Fermenter',
          detail: ferm.status === 'ready' ? 'Washed Beans Ready!' : `Soaking · Day ${ferm.daysActive}/1`,
          urgent: ferm.status === 'ready',
        });
      }
    }

    if (wetMillStations.huller.status === 'ready') {
      items.push({
        label: 'Parchment Huller',
        detail: `${wetMillStations.huller.batchKg} kg Green Ready!`,
        urgent: true,
      });
    }

    const casks = storageContainers.oakCask.filter((s) => s && s.qty > 0);
    if (casks.length > 0) {
      const agedReady = casks.filter(
        (s) => s && (s.barrelAged || (s.caskDays ?? 0) >= OAK_CASK_AGING_DAYS)
      ).length;
      const maxCaskDays = Math.max(...casks.map((s) => s?.caskDays ?? 0));
      items.push({
        label: 'Roastery Oak Casks',
        detail:
          agedReady > 0
            ? `${agedReady} Barrel-Aged Lot${agedReady > 1 ? 's' : ''} Ready!`
            : `${casks.length} aging · Day ${maxCaskDays}/${OAK_CASK_AGING_DAYS}`,
        urgent: agedReady > 0,
      });
    }

    return items;
  }, [dryingRack, extraDryingRacks, storageContainers.oakCask, wetMillStations]);

  const lotVisual = (id: 'wet_mill' | 'glasshouse' | 'roastery') => {
    const prog = buildingsState[id];
    if (prog.status === 'built') {
      return {
        fill: id === 'glasshouse' ? '#CBE4E8' : id === 'wet_mill' ? '#C78A5B' : '#B86647',
        stroke: '#2B1B17',
        dash: undefined,
        statusText: 'Built',
      };
    }
    if (prog.status === 'constructing') {
      return {
        fill: '#F3D79B',
        stroke: '#8A4717',
        dash: '4 3',
        statusText: `${prog.daysRemaining}d`,
      };
    }
    return {
      fill: '#E5D5B6',
      stroke: '#7B6450',
      dash: '3 3',
      statusText: 'Lot',
    };
  };

  const wetMillVis = lotVisual('wet_mill');
  const glasshouseVis = lotVisual('glasshouse');
  const roasteryVis = lotVisual('roastery');

  return (
    <ModalFrame
      titleId="estate-map-title"
      title="Estate & Village Map"
      subtitle={`${formatSeasonName(season)} · Day ${seasonDay} · ${formatClock(timeMinutes)} · ${farmerPin.zoneNote}`}
      dialogTestId="estate-map-modal"
      maxWidthClass="max-w-4xl"
      closeLabel="Close Estate Map"
      closeTestId="estate-map-close-btn"
      onClose={() => setMapModalOpen(false)}
      headerRight={
        <button
          type="button"
          data-testid="map-save-now-btn"
          onClick={() => saveGameNow('manual')}
          className="journal-btn flex min-h-[42px] cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap"
        >
          <SaveQuillIcon className="h-4 w-4 shrink-0" />
          <span>Save Now</span>
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT COLUMN: Active Works, Station Timers & Regulars */}
        <aside className="flex flex-col gap-3 lg:col-span-4">
          {/* Building Works */}
          <section className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
            <h3 className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Terrace Buildings
            </h3>
            <div className="mt-1.5 divide-y divide-[#D7C2A0]/80 text-xs">
              {CONSTRUCTIBLE_BUILDING_IDS.map((id) => {
                const bp = ESTATE_BUILDING_BLUEPRINTS[id];
                const prog = buildingsState[id];
                return (
                  <div key={id} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="font-bold text-[#2B1B17]">{bp.shortName}</span>
                    <span
                      className={`font-mono-num font-extrabold ${
                        prog.status === 'built'
                          ? 'text-[#1C5D49]'
                          : prog.status === 'constructing'
                            ? 'text-[#A04E18]'
                            : 'text-[#7C6350]'
                      }`}
                    >
                      {prog.status === 'built'
                        ? 'Built ✓'
                        : prog.status === 'constructing'
                          ? `Building · ${prog.daysRemaining}d left`
                          : 'Unbuilt Lot'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Station Timers & Alerts */}
          <section className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
            <h3 className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Station Timers
            </h3>
            {stationAlerts.length === 0 ? (
              <p className="mt-1.5 text-xs font-semibold text-[#5C4234]">
                All drying beds, wet mill tanks, and oak casks are idle.
              </p>
            ) : (
              <div className="mt-1.5 divide-y divide-[#D7C2A0]/80 text-xs">
                {stationAlerts.map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-2 py-1.5">
                    <span className="font-bold text-[#2B1B17]">{item.label}</span>
                    <span
                      className={`font-mono-num text-right font-extrabold ${
                        item.urgent ? 'text-[#C4512D]' : 'text-[#4B362C]'
                      }`}
                    >
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Village Regulars Live Whereabouts */}
          <section className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] p-3">
            <h3 className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Highland Regulars
            </h3>
            <div className="mt-1.5 divide-y divide-[#D7C2A0]/80 text-xs">
              {regularMarkers.map((reg) => (
                <div key={reg.id} className="flex items-center justify-between gap-2 py-1.5">
                  <span className="flex items-center gap-1.5 font-extrabold text-[#2B1B17]">
                    <span
                      style={{ backgroundColor: reg.color }}
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border border-[#2B1B17]"
                    />
                    {reg.name}
                  </span>
                  <span className="truncate text-right text-[11px] font-semibold text-[#5C4234]">
                    {reg.locationLabel}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </aside>

        {/* RIGHT COLUMN: Hand-Inked 3-Zone Valley Map SVG */}
        <section className="flex flex-col justify-between rounded-xl border-2 border-[#2B1B17] bg-[#EFE1C3] p-3 lg:col-span-8">
          <svg
            viewBox="0 0 640 264"
            className="h-auto w-full"
            role="img"
            aria-label="Three-zone highland valley map showing West Processing Terrace, Hillside Farm, and Highland Village"
          >
            {/* Subtle warm parchment backdrop & compass lines */}
            <rect x="4" y="4" width="632" height="256" rx="14" fill="#F7EBD1" stroke="#2B1B17" strokeWidth="2.2" />

            {/* West Bridge connector (Terrace <-> Farm) */}
            <g>
              <rect x="200" y="122" width="24" height="16" rx="3" fill="#B57E4C" stroke="#2B1B17" strokeWidth="2" />
              <line x1="206" y1="122" x2="206" y2="138" stroke="#5A3921" strokeWidth="1.4" />
              <line x1="212" y1="122" x2="212" y2="138" stroke="#5A3921" strokeWidth="1.4" />
              <line x1="218" y1="122" x2="218" y2="138" stroke="#5A3921" strokeWidth="1.4" />
            </g>

            {/* East Bridge connector (Farm <-> Village) */}
            <g>
              <rect x="372" y="122" width="24" height="16" rx="3" fill="#B57E4C" stroke="#2B1B17" strokeWidth="2" />
              <line x1="378" y1="122" x2="378" y2="138" stroke="#5A3921" strokeWidth="1.4" />
              <line x1="384" y1="122" x2="384" y2="138" stroke="#5A3921" strokeWidth="1.4" />
              <line x1="390" y1="122" x2="390" y2="138" stroke="#5A3921" strokeWidth="1.4" />
            </g>

            {/* ZONE 1: WEST PROCESSING TERRACE (32x20) */}
            <g>
              <rect
                x={PANEL_TERRACE.x}
                y={PANEL_TERRACE.y}
                width={PANEL_TERRACE.w}
                height={PANEL_TERRACE.h}
                rx="10"
                fill="#C4D49B"
                stroke="#2B1B17"
                strokeWidth="2.4"
              />
              {/* Creek branch along NE terrace */}
              <path
                d="M 136 56 Q 168 78 196 96"
                fill="none"
                stroke="#6BA9C7"
                strokeWidth="8"
                strokeLinecap="round"
              />
              {/* Terrace Cobblestone Paths */}
              <path
                d="M 196 130 H 112 V 92 M 112 130 V 162 H 146 M 112 130 H 64"
                fill="none"
                stroke="#D8C29D"
                strokeWidth="7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Wet Mill Barn Lot */}
              <rect
                x="128"
                y="72"
                width="44"
                height="32"
                rx="4"
                fill={wetMillVis.fill}
                stroke={wetMillVis.stroke}
                strokeWidth="2"
                strokeDasharray={wetMillVis.dash}
              />
              <text x="150" y="91" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#2B1B17">
                Wet Mill
              </text>
              {/* Highland Glasshouse Lot */}
              <rect
                x="34"
                y="112"
                width="52"
                height="36"
                rx="4"
                fill={glasshouseVis.fill}
                stroke={glasshouseVis.stroke}
                strokeWidth="2"
                strokeDasharray={glasshouseVis.dash}
              />
              <text x="60" y="133" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#2B1B17">
                Glasshouse
              </text>
              {/* Roastery & Cupping Shed Lot */}
              <rect
                x="118"
                y="148"
                width="50"
                height="34"
                rx="4"
                fill={roasteryVis.fill}
                stroke={roasteryVis.stroke}
                strokeWidth="2"
                strokeDasharray={roasteryVis.dash}
              />
              <text x="143" y="168" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#2B1B17">
                Roastery
              </text>
              <text
                x={PANEL_TERRACE.x + PANEL_TERRACE.w / 2}
                y="45"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#2B1B17"
              >
                West Terrace (32×20)
              </text>
            </g>

            {/* ZONE 2: HILLSIDE FARM (24x16) */}
            <g>
              <rect
                x={PANEL_FARM.x}
                y={PANEL_FARM.y}
                width={PANEL_FARM.w}
                height={PANEL_FARM.h}
                rx="10"
                fill="#B8CE8F"
                stroke="#2B1B17"
                strokeWidth="2.4"
              />
              {/* Stream */}
              <path
                d="M 244 68 Q 252 128 242 190"
                fill="none"
                stroke="#6BA9C7"
                strokeWidth="8"
                strokeLinecap="round"
              />
              {/* Farm Paths */}
              <path
                d="M 224 130 H 372 M 298 108 V 156"
                fill="none"
                stroke="#D8C29D"
                strokeWidth="7"
                strokeLinecap="round"
              />
              {/* Coffee Terrace Plot */}
              <rect x="266" y="138" width="68" height="36" rx="4" fill="#A98258" opacity="0.6" stroke="#5C4234" strokeWidth="1.4" />
              <text x="300" y="159" textAnchor="middle" fontSize="8" fontWeight="800" fill="#2B1B17">
                Coffee Rows
              </text>
              {/* Farmhouse Cabin */}
              <rect x="282" y="76" width="38" height="28" rx="4" fill="#C4512D" stroke="#2B1B17" strokeWidth="2" />
              <text x="301" y="93" textAnchor="middle" fontSize="8.5" fontWeight="800" fill="#FFF9ED">
                Cabin
              </text>
              {/* Drying Rack */}
              <rect x="330" y="88" width="28" height="18" rx="3" fill="#E2B96F" stroke="#2B1B17" strokeWidth="1.8" />
              <text x="344" y="100" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#2B1B17">
                Rack
              </text>
              <text
                x={PANEL_FARM.x + PANEL_FARM.w / 2}
                y="57"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#2B1B17"
              >
                Hillside Farm (24×16)
              </text>
            </g>

            {/* ZONE 3: HIGHLAND VILLAGE (48x36) */}
            <g>
              <rect
                x={PANEL_VILLAGE.x}
                y={PANEL_VILLAGE.y}
                width={PANEL_VILLAGE.w}
                height={PANEL_VILLAGE.h}
                rx="10"
                fill="#C8D69E"
                stroke="#2B1B17"
                strokeWidth="2.4"
              />
              {/* Village Roads & Market Square */}
              <path
                d="M 396 130 H 566 M 498 68 V 192"
                fill="none"
                stroke="#D8C29D"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <rect
                x="472"
                y="108"
                width="54"
                height="44"
                rx="6"
                fill="#E3D2B3"
                stroke="#7B6450"
                strokeWidth="1.6"
              />
              <text x="499" y="133" textAnchor="middle" fontSize="8" fontWeight="800" fill="#5C4234">
                Market Sq.
              </text>
              {/* Bakery & Supply Landmarks */}
              <rect x="448" y="68" width="42" height="24" rx="4" fill="#D98B4C" stroke="#2B1B17" strokeWidth="1.8" />
              <text x="469" y="83" textAnchor="middle" fontSize="8" fontWeight="800" fill="#2B1B17">
                Bakery
              </text>
              <rect x="514" y="68" width="46" height="24" rx="4" fill="#598265" stroke="#2B1B17" strokeWidth="1.8" />
              <text x="537" y="83" textAnchor="middle" fontSize="8" fontWeight="800" fill="#FFF9ED">
                Supply
              </text>
              <rect x="564" y="108" width="42" height="44" rx="5" fill="#DCE6D0" stroke="#5C7A58" strokeWidth="1.6" />
              <text x="585" y="133" textAnchor="middle" fontSize="7.5" fontWeight="800" fill="#3B563A">
                Overlook
              </text>
              <text
                x={PANEL_VILLAGE.x + PANEL_VILLAGE.w / 2}
                y="29"
                textAnchor="middle"
                fontSize="11"
                fontWeight="800"
                fill="#2B1B17"
              >
                Highland Village (48×36)
              </text>
            </g>

            {/* LIVE VILLAGE REGULARS PINS */}
            {regularMarkers.map((reg) => (
              <g key={reg.id} transform={`translate(${reg.x.toFixed(1)} ${reg.y.toFixed(1)})`}>
                <title>{`${reg.name} — ${reg.locationLabel}`}</title>
                <circle r="8.5" fill={reg.color} stroke="#2B1B17" strokeWidth="2" />
                <text
                  y="3"
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight="900"
                  fill="#FFF9ED"
                >
                  {reg.initial}
                </text>
              </g>
            ))}

            {/* LIVE FARMER (YOU) GOLD STAR PIN */}
            <g
              data-testid="estate-map-player-pin"
              transform={`translate(${farmerPin.x.toFixed(1)} ${farmerPin.y.toFixed(1)})`}
            >
              <title>{`You — ${farmerPin.zoneNote}`}</title>
              <circle r="11" fill="#E8B931" stroke="#2B1B17" strokeWidth="2.4" />
              <text y="4" textAnchor="middle" fontSize="11" fontWeight="900" fill="#2B1B17">
                ★
              </text>
            </g>

            {/* Bottom Valley Compass Caption */}
            <text x="320" y="247" textAnchor="middle" fontSize="10" fontWeight="800" fill="#5C4234">
              ← West Bridge (Terrace) · Center (Hillside Farm) · East Bridge (Highland Village) →
            </text>
          </svg>

          {/* Compact Unboxed Legend */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#D7C2A0] pt-2 text-[11px] font-bold text-[#5C4234]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[#2B1B17] bg-[#E8B931] text-[9px] font-black text-[#2B1B17]">
                  ★
                </span>
                You ({farmerPin.zoneNote})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded-full border border-[#2B1B17] bg-[#C4512D]" />
                Village Regulars
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-3 w-3 rounded border border-dashed border-[#8A4717] bg-[#F3D79B]" />
                Building Site
              </span>
            </div>
            <span className="font-mono-num text-[#6E4730]">Press M or Esc to close</span>
          </div>
        </section>
      </div>
    </ModalFrame>
  );
}
