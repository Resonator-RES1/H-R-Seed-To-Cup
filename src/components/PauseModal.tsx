import React, { useState } from 'react';
import { formatClock } from '../engine/simulation';
import { formatSeasonName } from '../engine/worldConfig';
import { formatSavedBadge } from '../state/saveManager';
import { useGameStore } from '../state/gameStore';

const SHORTCUTS = [
  { keys: 'WASD / Arrows', action: 'Move Farmer' },
  { keys: 'Space / E / Click', action: 'Use Equipped Item / Interact / Place' },
  { keys: '1–9, 0 / Wheel', action: 'Select Hotbar Slot (10 Slots)' },
  { keys: 'Tab / Shift+Tab', action: 'Cycle Hotbar Rows (Row I / II)' },
  { keys: 'I / B', action: 'Open Field Journal & Crafting' },
  { keys: 'Q', action: 'Jump to Next Carried Seed Pouch' },
  { keys: 'Esc / Right-Click', action: 'Close Modal / Cancel Place / Pause' },
  { keys: '+ / − / Scroll', action: 'Zoom Camera' },
  { keys: 'M', action: 'Mute / Unmute Audio' },
];

export function PauseModal() {
  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const timeMinutes = useGameStore((s) => s.timeMinutes);
  const weather = useGameStore((s) => s.weather);
  const soundVolume = useGameStore((s) => s.soundVolume);
  const muted = useGameStore((s) => s.muted);
  const lastSavedMeta = useGameStore((s) => s.lastSavedMeta);

  const setGamePhase = useGameStore((s) => s.setGamePhase);
  const saveGameNow = useGameStore((s) => s.saveGameNow);
  const setSoundVolume = useGameStore((s) => s.setSoundVolume);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const resetFarm = useGameStore((s) => s.resetFarm);

  const [showControls, setShowControls] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const savedBadgeText = formatSavedBadge(lastSavedMeta);
  const volumePct = muted ? 0 : Math.round(soundVolume * 100);
  const weatherLabel = weather[0].toUpperCase() + weather.slice(1);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      data-testid="pause-modal"
      className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#2B1B17]/55 p-3 sm:p-4"
    >
      <div className="journal-sheet flex max-h-[92vh] w-full max-w-md flex-col overflow-y-auto rounded-2xl p-4 text-[#2B1B17] sm:p-5">
        <div className="text-center">
          <h2 id="pause-modal-title" className="font-display text-2xl font-extrabold tracking-wide">
            GAME PAUSED
          </h2>
          <p className="font-mono-num mt-0.5 text-xs font-bold text-[#5C4234]">
            {formatSeasonName(season)} · Day {seasonDay} · {formatClock(timeMinutes)} ·{' '}
            {weatherLabel}
          </p>

          {/* Auto-Save Status Line */}
          <div
            data-testid="pause-save-badge"
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#255C46]"
          >
            <span>✓</span>
            <span>{savedBadgeText}</span>
          </div>
        </div>

        {/* Primary Action Stack */}
        <div className="mt-3.5 flex flex-col gap-2">
          <button
            type="button"
            data-testid="pause-resume-btn"
            onClick={() => setGamePhase('playing')}
            className="terracotta-btn w-full cursor-pointer rounded-xl py-2 text-sm font-extrabold tracking-wide"
          >
            RESUME FARM
          </button>

          <button
            type="button"
            data-testid="pause-save-btn"
            onClick={() => saveGameNow('manual')}
            className="journal-btn w-full cursor-pointer rounded-xl py-2 text-sm font-extrabold"
          >
            SAVE GAME NOW
          </button>

          <button
            type="button"
            data-testid="pause-controls-toggle"
            onClick={() => setShowControls((v) => !v)}
            className="journal-btn flex w-full cursor-pointer items-center justify-between rounded-xl px-4 py-2 text-sm font-extrabold"
          >
            <span>CONTROLS &amp; SHORTCUTS</span>
            <span>{showControls ? '▲' : '▼'}</span>
          </button>

          {showControls && (
            <div
              data-testid="pause-controls-sheet"
              className="grid grid-cols-1 gap-1 rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] px-3 py-2 text-[11px]"
            >
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-2">
                  <kbd className="rounded border border-[#2B1B17] bg-[#FBF1DE] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#2B1B17]">
                    {s.keys}
                  </kbd>
                  <span className="text-right font-bold text-[#4B362C]">{s.action}</span>
                </div>
              ))}
            </div>
          )}

          {/* Sound Volume Control */}
          <div className="rounded-xl border-2 border-[#2B1B17] bg-[#F5E8CE] px-3.5 py-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <label htmlFor="pause-volume-input">SOUND VOLUME</label>
              <div className="flex items-center gap-2">
                <span className="tabular-nums text-[#5B4136]">{volumePct}%</span>
                <button
                  type="button"
                  onClick={() => toggleMute()}
                  className="cursor-pointer rounded-md border border-[#2B1B17] bg-[#FBF1DE] px-2 py-0.5 text-[10px] font-extrabold"
                >
                  {muted ? 'Unmute' : 'Mute'}
                </button>
              </div>
            </div>
            <input
              id="pause-volume-input"
              data-testid="pause-volume-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={volumePct}
              onChange={(e) => setSoundVolume(Number(e.target.value) / 100)}
              className="mt-1.5 h-2 w-full cursor-pointer accent-[#C4512D]"
            />
          </div>

          {/* New Farm / Reset with Confirmation Step */}
          {!confirmReset ? (
            <button
              type="button"
              data-testid="pause-reset-btn"
              onClick={() => setConfirmReset(true)}
              className="journal-btn w-full cursor-pointer rounded-xl py-2 text-sm font-extrabold text-[#8B3A22]"
            >
              NEW FARM / RESET
            </button>
          ) : (
            <div className="rounded-xl border-2 border-[#C4512D] bg-[#FBE7E0] p-3 text-center">
              <p className="text-xs font-extrabold text-[#8B3A22]">
                Start a brand-new farm? This overwrites your saved farm.
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="journal-btn cursor-pointer rounded-lg py-1.5 text-xs font-extrabold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="pause-reset-confirm-btn"
                  onClick={() => {
                    setConfirmReset(false);
                    resetFarm();
                  }}
                  className="terracotta-btn cursor-pointer rounded-lg py-1.5 text-xs font-extrabold"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setGamePhase('title')}
            className="mt-1 cursor-pointer py-1 text-center text-xs font-extrabold text-[#5B4136] hover:text-[#2B1B17]"
          >
            Return to Title Screen
          </button>
        </div>
      </div>
    </div>
  );
}
