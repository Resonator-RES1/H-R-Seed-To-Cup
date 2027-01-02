import React, { useState } from 'react';
import { formatClock } from '../engine/simulation';
import { formatSeasonName } from '../engine/worldConfig';
import { formatSavedBadge } from '../state/saveManager';
import { useGameStore } from '../state/gameStore';
import {
  CheckSealIcon,
  ChevronIcon,
  DoorExitIcon,
  KeyboardIcon,
  PlayIcon,
  SaveQuillIcon,
  SparkClockIcon,
  SpeakerIcon,
  SproutIcon,
} from './MenuIcons';
import { ModalFrame } from './ModalFrame';

export const SHORTCUTS = [
  { keys: 'WASD / Arrows', action: 'Move Farmer' },
  { keys: 'Space / E / Click', action: 'Use Equipped Item / Interact / Place' },
  { keys: '1–9, 0 / Wheel', action: 'Select Hotbar Slot (10 Slots)' },
  { keys: 'Tab / Shift+Tab', action: 'Cycle Hotbar Rows (Row I / II)' },
  { keys: 'I / B', action: 'Open Field Journal & Crafting' },
  { keys: 'Q', action: 'Jump to Next Carried Seed Pouch' },
  { keys: 'Esc / Right-Click', action: 'Close Modal / Cancel Place / Pause' },
  { keys: '+ / − / Scroll', action: 'Zoom Camera' },
  { keys: 'M', action: 'Open Estate & Village Map' },
  { keys: 'Shift+M', action: 'Mute / Unmute Audio' },
];

export function PauseModal() {
  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const timeMinutes = useGameStore((s) => s.timeMinutes);
  const weather = useGameStore((s) => s.weather);
  const soundVolume = useGameStore((s) => s.soundVolume);
  const muted = useGameStore((s) => s.muted);
  const animationTimingMode = useGameStore((s) => s.animationTimingMode);
  const smartTapEnabled = useGameStore((s) => s.smartTapEnabled);
  const lastSavedMeta = useGameStore((s) => s.lastSavedMeta);

  const setGamePhase = useGameStore((s) => s.setGamePhase);
  const saveGameNow = useGameStore((s) => s.saveGameNow);
  const setSoundVolume = useGameStore((s) => s.setSoundVolume);
  const setAnimationTimingMode = useGameStore((s) => s.setAnimationTimingMode);
  const setSmartTapEnabled = useGameStore((s) => s.setSmartTapEnabled);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const resetFarm = useGameStore((s) => s.resetFarm);

  const [showControls, setShowControls] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const savedBadgeText = formatSavedBadge(lastSavedMeta);
  const volumePct = muted ? 0 : Math.round(soundVolume * 100);
  const weatherLabel = weather[0].toUpperCase() + weather.slice(1);

  return (
    <ModalFrame
      titleId="pause-modal-title"
      title="Game Paused"
      subtitle={`${formatSeasonName(season)} · Day ${seasonDay} · ${formatClock(timeMinutes)} · ${weatherLabel}`}
      dialogTestId="pause-modal"
      maxWidthClass="max-w-md"
      onClose={() => setGamePhase('playing')}
      closeLabel="Resume Farm"
    >
      {/* Save status line */}
      <div
        data-testid="pause-save-badge"
        className="mb-3.5 flex items-center justify-center gap-1.5 text-xs font-bold text-[#1C5D49]"
      >
        <CheckSealIcon className="h-4 w-4 shrink-0" />
        <span>{savedBadgeText}</span>
      </div>

      {/* Primary actions */}
      <div className="flex flex-col gap-2">
        <button
          type="button"
          data-testid="pause-resume-btn"
          onClick={() => setGamePhase('playing')}
          className="terracotta-btn font-display flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2 text-base font-bold tracking-wide whitespace-nowrap"
        >
          <PlayIcon className="h-4 w-4 shrink-0" />
          <span>Resume Farm</span>
        </button>

        <button
          type="button"
          data-testid="pause-save-btn"
          onClick={() => saveGameNow('manual')}
          className="journal-btn flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-extrabold whitespace-nowrap"
        >
          <SaveQuillIcon className="h-4 w-4 shrink-0" />
          <span>Save Game Now</span>
        </button>
      </div>

      <div className="journal-divider my-4" />

      {/* Audio & Animation Timing Controls (clean open rows, zero nested borders) */}
      <div className="flex flex-col gap-3.5">
        <div>
          <div className="flex items-center justify-between text-xs font-extrabold text-[#2B1B17]">
            <label htmlFor="pause-volume-input" className="flex items-center gap-2">
              <SpeakerIcon muted={muted} className="h-4 w-4 shrink-0" />
              <span>Sound Volume</span>
            </label>
            <div className="flex items-center gap-2.5">
              <span className="font-mono-num text-[#5C4234]">{volumePct}%</span>
              <button
                type="button"
                onClick={() => toggleMute()}
                className="journal-btn min-h-[30px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap"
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
            className="mt-2 h-2 w-full cursor-pointer accent-[#C4512D]"
          />
        </div>

        <div data-testid="pause-animation-timing">
          <div className="flex items-center justify-between text-xs font-extrabold text-[#2B1B17]">
            <span className="flex items-center gap-2">
              <SparkClockIcon className="h-4 w-4 shrink-0" />
              <span>Animation Style</span>
            </span>
            <span className="text-[11px] font-semibold text-[#5C4234]">
              Sprites only · Always 60 FPS
            </span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="timing-mode-stepped"
              onClick={() => setAnimationTimingMode('stepped')}
              className={`min-h-[40px] cursor-pointer rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                animationTimingMode === 'stepped'
                  ? 'border-[#2B1B17] bg-[#C4512D] text-[#FFF9ED] shadow-[0_2px_0_#2B1B17]'
                  : 'border-[#2B1B17]/40 bg-[#FFF9ED] text-[#4B362C] hover:bg-white'
              }`}
            >
              Storybook
            </button>
            <button
              type="button"
              data-testid="timing-mode-smooth"
              onClick={() => setAnimationTimingMode('smooth')}
              className={`min-h-[40px] cursor-pointer rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                animationTimingMode === 'smooth'
                  ? 'border-[#2B1B17] bg-[#C4512D] text-[#FFF9ED] shadow-[0_2px_0_#2B1B17]'
                  : 'border-[#2B1B17]/40 bg-[#FFF9ED] text-[#4B362C] hover:bg-white'
              }`}
            >
              Fluid
            </button>
          </div>
        </div>

        {/* Smart Tap Tool Toggle (Phase 8A-3) */}
        <div data-testid="pause-smart-tap-section">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold text-[#2B1B17]">Smart Tap Tool</div>
              <p className="mt-0.5 text-[11px] font-semibold text-[#5C4234]">
                Auto-equips owned tool on clutter, dry soil &amp; ripe bushes · walks on meadow
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={smartTapEnabled}
              data-testid="pause-smart-tap-toggle"
              onClick={() => setSmartTapEnabled(!smartTapEnabled)}
              className={`min-h-[42px] min-w-[74px] shrink-0 cursor-pointer rounded-xl border-2 border-[#2B1B17] px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                smartTapEnabled
                  ? 'bg-[#2E6B4E] text-[#FFF9ED] shadow-[0_2px_0_#2B1B17]'
                  : 'bg-[#FFF9ED] text-[#5C4234] hover:bg-white'
              }`}
            >
              {smartTapEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div>
          <button
            type="button"
            data-testid="pause-controls-toggle"
            onClick={() => setShowControls((v) => !v)}
            className="flex min-h-[38px] w-full cursor-pointer items-center justify-between text-xs font-extrabold text-[#2B1B17]"
          >
            <span className="flex items-center gap-2">
              <KeyboardIcon className="h-4 w-4 shrink-0" />
              <span>Controls &amp; Shortcuts</span>
            </span>
            <ChevronIcon up={showControls} className="h-4 w-4 text-[#5C4234]" />
          </button>

          {showControls && (
            <div
              data-testid="pause-controls-sheet"
              className="mt-1.5 flex flex-col divide-y divide-[#D7C2A0]/60 text-[11px]"
            >
              {SHORTCUTS.map((s) => (
                <div key={s.keys} className="flex items-center justify-between gap-2 py-1.5">
                  <kbd className="rounded-md border border-[#2B1B17]/50 bg-[#FFF9ED] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2B1B17] whitespace-nowrap">
                    {s.keys}
                  </kbd>
                  <span className="text-right font-semibold text-[#4B362C]">{s.action}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="journal-divider my-4" />

      {/* Secondary Actions */}
      <div className="flex flex-col gap-2">
        {!confirmReset ? (
          <button
            type="button"
            data-testid="pause-reset-btn"
            onClick={() => setConfirmReset(true)}
            className="journal-btn flex min-h-[40px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold text-[#9E3C1E] whitespace-nowrap sm:text-sm"
          >
            <SproutIcon className="h-4 w-4 shrink-0" />
            <span>New Farm / Reset</span>
          </button>
        ) : (
          <div className="rounded-xl bg-[#F6DDD3] p-3 text-center">
            <p className="text-xs font-extrabold text-[#8B3A22]">
              Start a brand-new farm? This overwrites your saved farm.
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="journal-btn min-h-[38px] cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold"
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
                className="terracotta-btn min-h-[38px] cursor-pointer rounded-lg px-3 py-1.5 text-xs font-extrabold"
              >
                Confirm Reset
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => setGamePhase('title')}
          className="flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-extrabold text-[#5C4234] transition-colors hover:bg-[#EFE0C2] hover:text-[#2B1B17]"
        >
          <DoorExitIcon className="h-4 w-4 shrink-0" />
          <span>Return to Title Screen</span>
        </button>
      </div>
    </ModalFrame>
  );
}
