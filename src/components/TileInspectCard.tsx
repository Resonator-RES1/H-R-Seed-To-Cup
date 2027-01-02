import React from 'react';
import { useGameStore } from '../state/gameStore';

const TONE_DOT_CLASS: Record<
  'sage' | 'amber' | 'gold' | 'plum' | 'coral' | 'slate',
  string
> = {
  sage: 'bg-[#3E8E52]',
  amber: 'bg-[#D99124]',
  gold: 'bg-[#E8B931]',
  plum: 'bg-[#7D3C7A]',
  coral: 'bg-[#C4512D]',
  slate: 'bg-[#4E7A96]',
};

/**
 * Non-blocking Ligne Claire floating field inspect card (Phase 8A-3).
 * Displays live crop growth, shade canopy status, drying cure timers,
 * construction countdowns, and Anaerobic pressure windows on desktop hover
 * or touch tap without opening a modal or locking movement.
 */
export function TileInspectCard() {
  const activeInspectCard = useGameStore((s) => s.activeInspectCard);
  if (!activeInspectCard) return null;

  const { info, screenX, screenY } = activeInspectCard;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;

  const cardWidth = 236;
  const cardHeight = info.detail ? 74 : 56;
  const clampedX = Math.max(12, Math.min(vw - cardWidth - 12, Math.round(screenX - cardWidth / 2)));
  const preferredY = Math.round(screenY - cardHeight - 24);
  const clampedY =
    preferredY < 12 ? Math.min(vh - cardHeight - 12, Math.round(screenY + 26)) : preferredY;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="tile-inspect-card"
      style={{ transform: `translate3d(${clampedX}px, ${clampedY}px, 0)` }}
      className={`pointer-events-none fixed top-0 left-0 z-20 w-[236px] rounded-xl border-2 border-[#2B1B17] px-3 py-2 text-[#2B1B17] shadow-[0_3px_0_#2B1B17] ${
        info.urgent ? 'bg-[#FFF5D6]/96' : 'bg-[#FBF3E2]/95'
      }`}
    >
      <div className="flex items-center gap-1.5">
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 shrink-0 rounded-full border border-[#2B1B17] ${TONE_DOT_CLASS[info.tone]}`}
        />
        <span className="font-display truncate text-xs leading-tight font-extrabold text-[#2B1B17]">
          {info.title}
        </span>
      </div>
      <div className="font-mono-num mt-0.5 truncate text-[11px] font-bold text-[#4B362C]">
        {info.subtitle}
      </div>
      {info.detail && (
        <div className="mt-0.5 truncate text-[10px] font-semibold text-[#6E4730]">
          {info.detail}
        </div>
      )}
    </div>
  );
}
