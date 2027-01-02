import React, { useCallback, useEffect, useRef, useState } from 'react';
import { formatClock } from '../engine/simulation';
import { formatSeasonName } from '../engine/worldConfig';
import { useGameStore } from '../state/gameStore';
import {
  ChevronIcon,
  DoorExitIcon,
  GearIcon,
  KeyboardIcon,
  PlayIcon,
  SparkClockIcon,
  SpeakerIcon,
  SproutIcon,
} from './MenuIcons';
import { ModalFrame } from './ModalFrame';
import { SHORTCUTS } from './PauseModal';
import { TITLE_SCENERY_PAN_SEC, TitleScenery } from './TitleScenery';
import { TitleBannerEmblem } from './ToolIcons';

type IntroStage = 'panning' | 'title' | 'menu';
type MenuSubview = 'main' | 'confirm-new' | 'settings' | 'exit';

const PAN_DURATION_MS = TITLE_SCENERY_PAN_SEC * 1000;
const TITLE_REVEAL_MS = Math.round(PAN_DURATION_MS * 0.58); // ~3.13s: crest glides into open sky
const MENU_REVEAL_MS = Math.round(PAN_DURATION_MS * 0.85); // ~4.59s: menu settles cleanly
const SKIP_HINT_DELAY_MS = 900;

function detectReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface TitleScreenProps {
  /** True during the brief crossfade dissolve into active gameplay. */
  exiting?: boolean;
}

export function TitleScreen({ exiting = false }: TitleScreenProps) {
  const hasSavedGame = useGameStore((s) => s.hasSavedGame);
  const lastSavedMeta = useGameStore((s) => s.lastSavedMeta);
  const season = useGameStore((s) => s.season);
  const seasonDay = useGameStore((s) => s.seasonDay);
  const timeMinutes = useGameStore((s) => s.timeMinutes);
  const soundVolume = useGameStore((s) => s.soundVolume);
  const muted = useGameStore((s) => s.muted);
  const animationTimingMode = useGameStore((s) => s.animationTimingMode);

  const continueGame = useGameStore((s) => s.continueGame);
  const resetFarm = useGameStore((s) => s.resetFarm);
  const setSoundVolume = useGameStore((s) => s.setSoundVolume);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setAnimationTimingMode = useGameStore((s) => s.setAnimationTimingMode);

  const [reducedMotion] = useState<boolean>(() => detectReducedMotion());
  const [entered, setEntered] = useState<boolean>(() => detectReducedMotion());
  const [introStage, setIntroStage] = useState<IntroStage>(() =>
    detectReducedMotion() ? 'menu' : 'panning'
  );
  const [showSkipHint, setShowSkipHint] = useState(false);
  const [subview, setSubview] = useState<MenuSubview>('main');
  const [showControls, setShowControls] = useState(false);

  const primaryActionRef = useRef<HTMLButtonElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);

  const skipToMenu = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setEntered(true);
    setShowSkipHint(false);
    setIntroStage('menu');
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setEntered(true);
      return;
    }
    const id = window.requestAnimationFrame(() => {
      setEntered(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, [reducedMotion]);

  useEffect(() => {
    if (reducedMotion) {
      setIntroStage('menu');
      setShowSkipHint(false);
      return;
    }

    startTimeRef.current = performance.now();
    let currentStage: IntroStage = 'panning';
    let hintShown = false;

    const step = (now: number) => {
      const elapsed = now - startTimeRef.current;

      if (!hintShown && elapsed >= SKIP_HINT_DELAY_MS && elapsed < MENU_REVEAL_MS) {
        hintShown = true;
        setShowSkipHint(true);
      }

      if (currentStage === 'panning' && elapsed >= TITLE_REVEAL_MS) {
        currentStage = 'title';
        setIntroStage('title');
      }

      if (elapsed >= MENU_REVEAL_MS) {
        currentStage = 'menu';
        setShowSkipHint(false);
        setIntroStage('menu');
        rafRef.current = null;
        return;
      }

      rafRef.current = window.requestAnimationFrame(step);
    };

    rafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (exiting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (introStage !== 'menu') {
        e.preventDefault();
        skipToMenu();
        return;
      }
      if (e.code === 'Escape' && subview !== 'main') {
        e.preventDefault();
        setSubview('main');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [exiting, introStage, subview, skipToMenu]);

  useEffect(() => {
    if (!exiting && introStage === 'menu' && subview === 'main') {
      const id = window.setTimeout(() => {
        primaryActionRef.current?.focus({ preventScroll: true });
      }, 120);
      return () => window.clearTimeout(id);
    }
  }, [exiting, introStage, subview]);

  const titleVisible = introStage === 'title' || introStage === 'menu';
  const menuVisible = introStage === 'menu';
  const volumePct = muted ? 0 : Math.round(soundVolume * 100);

  const saveSummaryText = hasSavedGame
    ? lastSavedMeta?.season && lastSavedMeta?.seasonDay
      ? `${formatSeasonName(lastSavedMeta.season)} · Day ${lastSavedMeta.seasonDay} · ${formatClock(lastSavedMeta.timeMinutes)}`
      : `${formatSeasonName(season)} · Day ${seasonDay} · ${formatClock(timeMinutes)}`
    : null;

  const handleBackdropClick = () => {
    if (!exiting && introStage !== 'menu') {
      skipToMenu();
    }
  };

  const handleContinue = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    if (!hasSavedGame) return;
    continueGame();
  };

  const handleNewGameClick = () => {
    if (hasSavedGame) {
      setSubview('confirm-new');
    } else {
      resetFarm();
    }
  };

  return (
    <div
      data-testid="title-screen"
      onClick={handleBackdropClick}
      className={`fixed inset-0 z-40 flex flex-col items-center justify-between px-4 py-6 transition-opacity duration-[580ms] ease-out sm:py-9 ${
        exiting
          ? 'pointer-events-none opacity-0'
          : menuVisible
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-auto cursor-pointer opacity-100'
      }`}
    >
      {/* Dedicated Standalone Flat-Cel Ligne Claire Valley Scenery */}
      <TitleScenery settled={menuVisible} entered={entered} reducedMotion={reducedMotion} />

      {/* Upper-Center Open Sky: Hand-inked Title Crest */}
      <div
        className={`title-reveal relative z-10 mt-1 flex w-full max-w-xl flex-col items-center sm:mt-4 ${
          titleVisible
            ? 'translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none translate-y-6 scale-[0.95] opacity-0'
        }`}
      >
        <div
          className={
            menuVisible
              ? 'title-crest-float flex w-full justify-center'
              : 'flex w-full justify-center'
          }
        >
          <TitleBannerEmblem className="w-[290px] sm:w-[410px] md:w-[460px] drop-shadow-[0_8px_0_rgba(43,27,23,0.28)]" />
        </div>
      </div>

      {/* Center-Lower Open Clearing: Carved Walnut & Parchment Main Menu */}
      <div className="relative z-10 mb-2 flex w-full max-w-md flex-col items-center sm:mb-5">
        {!menuVisible && (
          <p
            data-testid="title-skip-hint"
            className={`title-reveal select-none text-xs font-bold tracking-wide text-[#FBF3E2] drop-shadow-[0_2px_0_#2B1B17] sm:text-sm ${
              showSkipHint ? 'translate-y-0 opacity-95' : 'translate-y-2 opacity-0'
            }`}
          >
            Click or press any key to skip
          </p>
        )}

        {subview === 'main' && (
          <nav
            aria-label="Main Menu"
            data-testid="title-main-menu"
            className={`title-reveal walnut-tray relative w-full max-w-[292px] rounded-2xl p-3 sm:max-w-[312px] sm:p-3.5 ${
              menuVisible
                ? 'pointer-events-auto translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-5 opacity-0'
            }`}
          >
            {/* Brass corner rivets matching the in-game hotbar & crest */}
            <span aria-hidden="true" className="brass-pin absolute top-2 left-2 opacity-90" />
            <span aria-hidden="true" className="brass-pin absolute top-2 right-2 opacity-90" />
            <span aria-hidden="true" className="brass-pin absolute bottom-2 left-2 opacity-80" />
            <span aria-hidden="true" className="brass-pin absolute right-2 bottom-2 opacity-80" />

            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-1">
                <button
                  ref={hasSavedGame ? primaryActionRef : null}
                  type="button"
                  data-testid="title-continue-btn"
                  data-start={hasSavedGame ? 'true' : undefined}
                  disabled={!hasSavedGame}
                  onClick={handleContinue}
                  className={`font-display flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl px-5 py-2.5 text-base font-bold tracking-wide whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CF7A] ${
                    hasSavedGame
                      ? 'terracotta-btn cursor-pointer'
                      : 'cursor-not-allowed border-2 border-[#2B1B17]/60 bg-[#DCC8A6]/75 text-[#6E5647]'
                  }`}
                >
                  <PlayIcon className="h-4 w-4 shrink-0" />
                  <span>Continue</span>
                </button>
                {saveSummaryText && (
                  <p
                    data-testid="title-save-summary"
                    className="font-mono-num text-center text-[11px] font-semibold text-[#F1DEC0]"
                  >
                    {saveSummaryText}
                  </p>
                )}
              </div>

              <button
                ref={!hasSavedGame ? primaryActionRef : null}
                type="button"
                data-testid="title-new-game-btn"
                data-start={!hasSavedGame ? 'true' : undefined}
                onClick={handleNewGameClick}
                className={`font-display flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl px-5 py-2 text-base font-bold tracking-wide whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CF7A] ${
                  hasSavedGame ? 'journal-btn text-[#2B1B17]' : 'terracotta-btn'
                }`}
              >
                <SproutIcon className="h-[18px] w-[18px] shrink-0" />
                <span>New Game</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="title-settings-btn"
                  onClick={() => setSubview('settings')}
                  className="journal-btn flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold tracking-wide text-[#2B1B17] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CF7A] sm:text-sm"
                >
                  <GearIcon className="h-4 w-4 shrink-0" />
                  <span>Settings</span>
                </button>

                <button
                  type="button"
                  data-testid="title-exit-btn"
                  onClick={() => setSubview('exit')}
                  className="journal-btn flex min-h-[42px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold tracking-wide text-[#5C4234] whitespace-nowrap hover:text-[#2B1B17] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CF7A] sm:text-sm"
                >
                  <DoorExitIcon className="h-4 w-4 shrink-0" />
                  <span>Exit Game</span>
                </button>
              </div>
            </div>
          </nav>
        )}

        {/* Inline Confirmation when starting a New Game over an existing save */}
        {subview === 'confirm-new' && menuVisible && (
          <ModalFrame
            inline
            titleId="new-game-confirm-title"
            title="Start a New Game?"
            subtitle="Overwrite existing farm save"
            icon={<SproutIcon className="h-5 w-5" />}
            dialogTestId="title-new-game-confirm"
            maxWidthClass="max-w-sm"
            onClose={() => setSubview('main')}
          >
            <p className="text-center text-sm font-semibold leading-relaxed text-[#5C4234]">
              Starting fresh will replace your saved farm
              {saveSummaryText ? ` (${saveSummaryText})` : ''}. Are you sure you want to begin Day 1?
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSubview('main')}
                className="journal-btn min-h-[44px] cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                data-testid="title-new-game-confirm-btn"
                onClick={() => resetFarm()}
                className="terracotta-btn min-h-[44px] cursor-pointer rounded-xl px-4 py-2 text-sm font-extrabold whitespace-nowrap"
              >
                Start Fresh
              </button>
            </div>
          </ModalFrame>
        )}

        {/* Title Screen Settings Dialog */}
        {subview === 'settings' && menuVisible && (
          <ModalFrame
            inline
            titleId="title-settings-heading"
            title="Settings"
            subtitle="Audio, pacing, and controls"
            icon={<GearIcon className="h-5 w-5" />}
            dialogTestId="title-settings-panel"
            maxWidthClass="max-w-md"
            onClose={() => setSubview('main')}
          >
            <div className="flex flex-col gap-4">
              {/* Sound Volume */}
              <div>
                <div className="flex items-center justify-between text-xs font-extrabold text-[#2B1B17]">
                  <label htmlFor="title-volume-input" className="flex items-center gap-2">
                    <SpeakerIcon muted={muted} className="h-4 w-4 shrink-0" />
                    <span>Sound Volume</span>
                  </label>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono-num text-[#5C4234]">{volumePct}%</span>
                    <button
                      type="button"
                      onClick={() => toggleMute()}
                      className="journal-btn min-h-[32px] cursor-pointer rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold whitespace-nowrap"
                    >
                      {muted ? 'Unmute' : 'Mute'}
                    </button>
                  </div>
                </div>
                <input
                  id="title-volume-input"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={volumePct}
                  onChange={(e) => setSoundVolume(Number(e.target.value) / 100)}
                  className="mt-2 h-2 w-full cursor-pointer accent-[#C4512D]"
                />
              </div>

              <div className="journal-divider" />

              {/* Animation Timing */}
              <div>
                <div className="flex items-center justify-between text-xs font-extrabold text-[#2B1B17]">
                  <span className="flex items-center gap-2">
                    <SparkClockIcon className="h-4 w-4 shrink-0" />
                    <span>Animation Timing</span>
                  </span>
                  <span className="text-[11px] font-semibold text-[#5C4234]">
                    {animationTimingMode === 'stepped' ? 'On Twos' : 'Native 60 FPS'}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <button
                    type="button"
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
                    onClick={() => setAnimationTimingMode('smooth')}
                    className={`min-h-[40px] cursor-pointer rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold whitespace-nowrap transition-colors ${
                      animationTimingMode === 'smooth'
                        ? 'border-[#2B1B17] bg-[#C4512D] text-[#FFF9ED] shadow-[0_2px_0_#2B1B17]'
                        : 'border-[#2B1B17]/40 bg-[#FFF9ED] text-[#4B362C] hover:bg-white'
                    }`}
                  >
                    Smooth (60 FPS)
                  </button>
                </div>
              </div>

              <div className="journal-divider" />

              {/* Controls Reference */}
              <div>
                <button
                  type="button"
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
                  <div className="mt-2 flex flex-col divide-y divide-[#D7C2A0]/60 text-[11px]">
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
          </ModalFrame>
        )}

        {/* Graceful browser-safe Exit dialog */}
        {subview === 'exit' && menuVisible && (
          <ModalFrame
            inline
            titleId="title-exit-heading"
            title="See You Next Morning"
            subtitle="Progress saved locally"
            icon={<DoorExitIcon className="h-5 w-5" />}
            dialogTestId="title-exit-panel"
            maxWidthClass="max-w-sm"
            onClose={() => setSubview('main')}
          >
            <p className="text-center text-sm font-semibold leading-relaxed text-[#5C4234]">
              {hasSavedGame
                ? 'Your farm is safely stored in this browser. You may close this tab whenever you like.'
                : 'Thanks for stopping by Hillside Farm. You may close this tab whenever you like.'}
            </p>
            <button
              type="button"
              onClick={() => setSubview('main')}
              className="terracotta-btn mt-5 min-h-[44px] w-full cursor-pointer rounded-xl px-5 py-2 text-sm font-extrabold whitespace-nowrap"
            >
              Return to Menu
            </button>
          </ModalFrame>
        )}
      </div>
    </div>
  );
}
