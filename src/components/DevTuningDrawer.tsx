import React, { useEffect, useState, useSyncExternalStore } from 'react';
import {
  DEFAULT_TUNING,
  TUNING_SLIDER_SPECS,
  TuningKey,
  TuningSliderSpec,
  formatTuningAsTypeScript,
  getTuning,
  isDevTuningEnabled,
  resetTuning,
  setTuningValue,
  subscribeTuning,
} from '../config/tuning';
import { mapKeyCodeToAction } from '../engine/input';
import { useGameStore } from '../state/gameStore';

const SECTION_META: ReadonlyArray<{
  key: TuningSliderSpec['group'];
  title: string;
}> = [
  { key: 'locomotion', title: 'Locomotion & Gait' },
  { key: 'tool', title: 'Tool Feel & Reach' },
  { key: 'stepped', title: 'Stepped Animation Rates' },
  { key: 'camera', title: 'Camera & Zoom' },
];

function formatValue(spec: TuningSliderSpec, val: number): string {
  return `${val.toFixed(spec.decimals)}${spec.unit ? ` ${spec.unit}` : ''}`;
}

export function DevTuningDrawer() {
  const enabled = isDevTuningEnabled();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const tuning = useSyncExternalStore(subscribeTuning, getTuning, getTuning);

  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (mapKeyCodeToAction(e.code) === 'TOGGLE_DEV_TUNING') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enabled]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!enabled) return null;

  const isModified = (Object.keys(DEFAULT_TUNING) as TuningKey[]).some(
    (k) => Math.abs(tuning[k] - DEFAULT_TUNING[k]) > 1e-6
  );

  const handleCopyConfig = async () => {
    const code = formatTuningAsTypeScript(tuning);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(code);
        setCopied(true);
        return;
      }
    } catch {
      // Fallback below when iframe clipboard API rejects
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="pointer-events-none fixed bottom-24 left-2.5 z-40 flex flex-col items-start gap-2 sm:bottom-3.5 sm:left-4">
      {open && (
        <aside
          aria-label="Live Dev Tuning Drawer"
          data-testid="dev-tuning-drawer"
          onPointerDown={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
          className="journal-sheet pointer-events-auto flex max-h-[68vh] w-[296px] flex-col overflow-hidden rounded-2xl text-[#2B1B17] sm:w-[324px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#D7C2A0] bg-[#F1E3C6]/85 px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <span className="text-sm" aria-hidden="true">
                ⚙
              </span>
              <div>
                <h2 className="font-display text-xs font-extrabold tracking-wide text-[#2B1B17]">
                  Live Dev Tuning
                </h2>
                <p className="text-[10px] font-semibold text-[#6A4E3B]">
                  F9 Toggle · Saved to localStorage
                </p>
              </div>
            </div>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Close dev tuning drawer"
              onClick={() => setOpen(false)}
              className="journal-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-xs font-extrabold"
            >
              ✕
            </button>
          </div>

          {/* Sliders */}
          <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3">
            {SECTION_META.map((section) => {
              const specs = TUNING_SLIDER_SPECS.filter((s) => s.group === section.key);
              return (
                <section key={section.key} className="space-y-2">
                  <h3 className="text-[10px] font-extrabold tracking-wider text-[#7A563C] uppercase">
                    {section.title}
                  </h3>
                  <div className="space-y-2">
                    {specs.map((spec) => {
                      const val = tuning[spec.key];
                      const changed = Math.abs(val - DEFAULT_TUNING[spec.key]) > 1e-6;
                      return (
                        <div key={spec.key} className="space-y-0.5">
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <label
                              htmlFor={`tuning-${spec.key}`}
                              className="text-[#2B1B17]"
                            >
                              {spec.label}
                            </label>
                            <span
                              className={`font-mono-num text-[11px] font-extrabold ${
                                changed ? 'text-[#C4512D]' : 'text-[#5C4234]'
                              }`}
                            >
                              {formatValue(spec, val)}
                            </span>
                          </div>
                          <input
                            id={`tuning-${spec.key}`}
                            data-testid={`tuning-slider-${spec.key}`}
                            type="range"
                            min={spec.min}
                            max={spec.max}
                            step={spec.step}
                            value={val}
                            onChange={(e) => setTuningValue(spec.key, Number(e.target.value))}
                            className="h-1.5 w-full cursor-pointer accent-[#C4512D]"
                          />
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}

            {/* Phase 8A-1 Estate Testing Shortcuts */}
            <section className="space-y-2 border-t border-[#D7C2A0] pt-2.5">
              <h3 className="text-[10px] font-extrabold tracking-wider text-[#7A563C] uppercase">
                Estate Testing Shortcuts
              </h3>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="dev-unlock-all-buildings"
                  onClick={() => useGameStore.getState().unlockAllBuildingsDev()}
                  className="journal-btn w-full cursor-pointer rounded-xl px-3 py-1.5 text-left text-[11px] font-extrabold"
                >
                  Unlock All Buildings (Instant)
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="dev-grant-mature-shade-trees"
                  onClick={() => useGameStore.getState().grantAndMatureShadeTreesDev()}
                  className="journal-btn w-full cursor-pointer rounded-xl px-3 py-1.5 text-left text-[11px] font-extrabold"
                >
                  Grant &amp; Mature Shade Trees
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="dev-unlock-all-hardware"
                  onClick={() => useGameStore.getState().unlockAllHardwareDev()}
                  className="journal-btn w-full cursor-pointer rounded-xl px-3 py-1.5 text-left text-[11px] font-extrabold"
                >
                  Unlock All Tools &amp; Machines (Max Tier)
                </button>
                <button
                  type="button"
                  tabIndex={-1}
                  data-testid="dev-advance-freshness"
                  onClick={() => useGameStore.getState().advanceFreshnessDev()}
                  className="journal-btn w-full cursor-pointer rounded-xl px-3 py-1.5 text-left text-[11px] font-extrabold"
                >
                  Advance Freshness (+1 Day)
                </button>
              </div>
            </section>
          </div>

          {/* Actions Footer */}
          <div className="flex items-center gap-2 border-t border-[#D7C2A0] bg-[#F1E3C6]/85 px-3.5 py-2.5">
            <button
              type="button"
              tabIndex={-1}
              data-testid="tuning-copy-btn"
              onClick={handleCopyConfig}
              className="terracotta-btn flex-1 cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap"
            >
              {copied ? 'Copied TS Config ✓' : 'Copy TS Config'}
            </button>
            <button
              type="button"
              tabIndex={-1}
              data-testid="tuning-reset-btn"
              disabled={!isModified}
              onClick={() => resetTuning()}
              className="journal-btn cursor-pointer rounded-xl px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
            >
              Reset Defaults
            </button>
          </div>
        </aside>
      )}

      {/* Discreet Dev-Only Toggle Pill */}
      <button
        type="button"
        tabIndex={-1}
        data-testid="dev-tuning-toggle-pill"
        title="Toggle Live Dev Tuning Drawer (F9)"
        onClick={(e) => {
          e.currentTarget.blur();
          setOpen((prev) => !prev);
        }}
        className={`pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-xl border-2 border-[#2B1B17] px-2.5 py-1 text-[11px] font-extrabold shadow-[0_2px_0_#2B1B17] transition-colors ${
          open
            ? 'bg-[#C4512D] text-[#FFF9ED]'
            : 'bg-[#F6E9D0]/95 text-[#2B1B17] hover:bg-[#FFF9ED]'
        }`}
      >
        <span aria-hidden="true">⚙</span>
        <span>Tune</span>
        {isModified && !open && (
          <span
            aria-label="Modified from defaults"
            className="h-1.5 w-1.5 rounded-full bg-[#C4512D]"
          />
        )}
      </button>
    </div>
  );
}
