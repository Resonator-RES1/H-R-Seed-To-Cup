import React, { useState } from 'react';
import titleSceneryUrl from '../assets/images/title_scenery_ingame_style_1798864226874.jpg';

export const TITLE_SCENERY_PAN_SEC = 5.4;

interface TitleSceneryProps {
  /** True once the panoramic opening glide has settled (or been skipped / reduced-motion). */
  settled: boolean;
  /** True during the brief initial sunrise fade-in from dark espresso. */
  entered: boolean;
  /** True when user prefers reduced motion. */
  reducedMotion: boolean;
}

const SMOKE_PUFFS = [
  { id: 0, delay: '0s', duration: '6.2s', driftX: '20px', size: 22 },
  { id: 1, delay: '1.55s', duration: '6.2s', driftX: '34px', size: 28 },
  { id: 2, delay: '3.1s', duration: '6.2s', driftX: '26px', size: 26 },
  { id: 3, delay: '4.65s', duration: '6.2s', driftX: '40px', size: 32 },
];

const WATERFALL_MIST = [
  { id: 0, left: '22.8%', top: '68.5%', w: '13%', h: '10%', delay: '0s', duration: '4.4s' },
  { id: 1, left: '19.5%', top: '42.0%', w: '8%', h: '7%', delay: '1.6s', duration: '5.0s' },
  { id: 2, left: '26.5%', top: '72.0%', w: '9%', h: '7%', delay: '2.7s', duration: '4.2s' },
];

const WINDOW_GLOWS = [
  { id: 0, left: '82.4%', top: '39.2%', w: '4.4%', h: '7.6%', delay: '0s' },
  { id: 1, left: '79.6%', top: '50.0%', w: '4.8%', h: '8.0%', delay: '1.2s' },
  { id: 2, left: '90.8%', top: '50.8%', w: '4.8%', h: '8.4%', delay: '0.6s' },
  { id: 3, left: '95.0%', top: '49.0%', w: '4.4%', h: '7.6%', delay: '1.8s' },
];

const DAWN_MOTES = [
  { id: 0, left: '22%', top: '58%', size: 5, delay: '0.2s', duration: '7.4s' },
  { id: 1, left: '31%', top: '49%', size: 4, delay: '1.6s', duration: '8.2s' },
  { id: 2, left: '41%', top: '63%', size: 5, delay: '2.8s', duration: '9.0s' },
  { id: 3, left: '50%', top: '56%', size: 4, delay: '0.8s', duration: '7.8s' },
  { id: 4, left: '59%', top: '68%', size: 5, delay: '3.5s', duration: '8.6s' },
  { id: 5, left: '68%', top: '54%', size: 4, delay: '2.1s', duration: '7.2s' },
  { id: 6, left: '77%', top: '62%', size: 5, delay: '4.2s', duration: '8.8s' },
  { id: 7, left: '46%', top: '38%', size: 4, delay: '3.0s', duration: '8.0s' },
  { id: 8, left: '64%', top: '41%', size: 4, delay: '0.5s', duration: '7.6s' },
];

const SKY_BIRDS = [
  { id: 0, top: '16%', scale: 0.95, duration: '24s', delay: '-4s' },
  { id: 1, top: '19%', scale: 0.72, duration: '24s', delay: '-2.6s' },
  { id: 2, top: '13%', scale: 0.62, duration: '29s', delay: '-14s' },
];

const VALLEY_MIST = [
  { id: 0, top: '42%', left: '30%', w: '40%', h: '14%', delay: '0s', duration: '18s' },
  { id: 1, top: '48%', left: '40%', w: '34%', h: '11%', delay: '-9s', duration: '22s' },
];

export function TitleScenery({ settled, entered, reducedMotion }: TitleSceneryProps) {
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <div
      aria-hidden="true"
      data-testid="title-scenery"
      className="pointer-events-none fixed inset-0 overflow-hidden bg-[#2B1B17]"
    >
      {/* Aspect-locked 16:9 stage so anchored effects stay locked to exact painted pixels at every screen size */}
      <div
        className={`scenery-camera-frame absolute top-1/2 left-1/2 min-h-full min-w-full aspect-video ${
          !reducedMotion && !settled ? 'scenery-pan-active' : ''
        } ${!reducedMotion && settled ? 'scenery-gentle-drift' : ''}`}
        style={{
          width: 'max(100vw, 177.78vh)',
          height: 'max(100vh, 56.25vw)',
          transform: 'translate(-50%, -50%) scale(1.04)',
          transformOrigin: 'center center',
        }}
      >
        <div className="relative h-full w-full">
          {!imageFailed ? (
            <img
              src={titleSceneryUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setImageFailed(true)}
              className="h-full w-full object-cover select-none"
              draggable={false}
            />
          ) : (
            <div
              className="h-full w-full"
              style={{
                background:
                  'linear-gradient(180deg, #DCEEF5 0%, #FBF1DE 38%, #9BB068 62%, #2D7D5E 85%, #1C5D49 100%)',
              }}
            />
          )}

          {/* Soft golden diagonal morning light sweep */}
          <div
            className="scenery-sunbeams absolute inset-0"
            style={{
              background:
                'linear-gradient(116deg, rgba(255, 241, 198, 0.22) 0%, rgba(255, 241, 198, 0.06) 26%, rgba(255, 241, 198, 0) 48%)',
            }}
          />

          {/* Soft flat valley mist drifting between the distant teal ridges */}
          {VALLEY_MIST.map((mist) => (
            <div
              key={mist.id}
              className="scenery-mist absolute rounded-full"
              style={{
                top: mist.top,
                left: mist.left,
                width: mist.w,
                height: mist.h,
                background:
                  'radial-gradient(ellipse at 50% 50%, rgba(251, 241, 222, 0.56) 0%, rgba(231, 246, 252, 0.22) 55%, rgba(231, 246, 252, 0) 80%)',
                animationDelay: mist.delay,
                animationDuration: mist.duration,
              }}
            />
          ))}

          {/* Bright cel-shaded waterfall spray & foam shimmer */}
          {WATERFALL_MIST.map((m) => (
            <div
              key={m.id}
              className="scenery-waterfall-mist absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: m.left,
                top: m.top,
                width: m.w,
                height: m.h,
                background:
                  'radial-gradient(ellipse at 50% 55%, rgba(231, 246, 252, 0.82) 0%, rgba(140, 199, 232, 0.34) 50%, rgba(140, 199, 232, 0) 80%)',
                animationDelay: m.delay,
                animationDuration: m.duration,
              }}
            />
          ))}

          {/* Cozy breathing amber glow on the cabin windows */}
          {WINDOW_GLOWS.map((win) => (
            <div
              key={win.id}
              className="scenery-window-glow absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{
                left: win.left,
                top: win.top,
                width: win.w,
                height: win.h,
                animationDelay: win.delay,
                background:
                  'radial-gradient(circle, rgba(255, 225, 118, 0.52) 0%, rgba(232, 185, 49, 0.2) 48%, rgba(232, 185, 49, 0) 76%)',
              }}
            />
          ))}

          {/* Clean flat-inked storybook smoke puffs rising from the stone chimney */}
          <div className="absolute" style={{ left: '92.2%', top: '26.2%' }}>
            {SMOKE_PUFFS.map((puff) => (
              <span
                key={puff.id}
                className="scenery-smoke-puff absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={
                  {
                    width: `${puff.size}px`,
                    height: `${puff.size * 0.84}px`,
                    backgroundColor: '#FBF1DE',
                    border: '2px solid rgba(43, 27, 23, 0.55)',
                    '--smoke-drift-x': puff.driftX,
                    animationDelay: puff.delay,
                    animationDuration: puff.duration,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          {/* Crisp ink-stroked highland birds gliding across the clean morning sky */}
          {SKY_BIRDS.map((bird) => (
            <div
              key={bird.id}
              className="scenery-bird-track absolute left-0"
              style={{
                top: bird.top,
                animationDuration: bird.duration,
                animationDelay: bird.delay,
              }}
            >
              <svg
                width="36"
                height="16"
                viewBox="0 0 36 16"
                fill="none"
                className="scenery-bird-flap"
                style={{ transform: `scale(${bird.scale})` }}
              >
                <path
                  d="M2 11C7.5 3.8 13 3.8 18 10.5C23 3.8 28.5 3.8 34 11"
                  stroke="#2B1B17"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          ))}

          {/* Soft golden sunlit pollen specks drifting across the sage hills */}
          {DAWN_MOTES.map((mote) => (
            <span
              key={mote.id}
              className="scenery-mote absolute rounded-full border border-[#2B1B17]/20"
              style={{
                left: mote.left,
                top: mote.top,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                backgroundColor: '#FFF4C2',
                animationDelay: mote.delay,
                animationDuration: mote.duration,
              }}
            />
          ))}
        </div>
      </div>

      {/* Gentle framing vignette keeping focus clean without darkening the cheerful palette */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 88% 82% at 50% 44%, rgba(43, 27, 23, 0) 56%, rgba(43, 27, 23, 0.24) 100%)',
        }}
      />

      {/* Initial dawn curtain reveal */}
      <div
        className={`pointer-events-none fixed inset-0 bg-[#2B1B17] transition-opacity duration-700 ease-out ${
          entered ? 'opacity-0' : 'opacity-100'
        }`}
      />
    </div>
  );
}
