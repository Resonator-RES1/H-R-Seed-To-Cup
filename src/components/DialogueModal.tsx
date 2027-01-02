import React, { useEffect, useState } from 'react';
import { ITEM_REGISTRY, isRoastedCoffeeItem } from '../data/items';
import {
  REGULARS_CATALOG,
  RegularDefinition,
  evaluateRegularCoffeeMatch,
  getRegularGreeting,
} from '../data/regulars';
import {
  REGULAR_MAX_FRIENDSHIP,
  RegularId,
  formatProcessingMethod,
} from '../engine/worldConfig';
import { describeFreshnessBadge, resolveCoffeeGrade } from '../sim/freshness';
import { canDismissActiveModal, useGameStore } from '../state/gameStore';
import { ItemIcon } from './ItemIcons';

const INK = '#2B1B17';

/** Hand-inked Roast & Glow SVG portrait matched to each regular's cast palette & silhouette. */
function RegularPortrait({ def }: { def: RegularDefinition }) {
  const { skin, hair, hat, outfit, accent } = def.portraitPalette;
  return (
    <svg
      viewBox="0 0 88 88"
      className="h-20 w-20 shrink-0 rounded-xl border-2 border-[#2B1B17] bg-[#F5E7CA] shadow-[0_2px_0_#2B1B17]"
      aria-hidden="true"
    >
      {/* Subtle botanical backdrop wash */}
      <circle cx="44" cy="44" r="36" fill="#EAD7B3" opacity="0.65" />

      {/* Shoulders & outfit */}
      <path
        d="M14 86C16 68 27 60 44 60C61 60 72 68 74 86Z"
        fill={outfit}
        stroke={INK}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Apron / scarf / cardigan lapel */}
      <path
        d="M32 62L44 74L56 62V86H32Z"
        fill={accent}
        stroke={INK}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />

      {/* Back hair volume for Sora, Maren, Tamsin */}
      {(def.id === 'sora' || def.id === 'maren' || def.id === 'tamsin') && (
        <ellipse cx="44" cy="45" rx="22" ry="20" fill={hair} stroke={INK} strokeWidth="2.2" />
      )}
      {def.id === 'tamsin' && (
        /* Woven side braid over right shoulder */
        <path
          d="M60 50C64 58 63 67 60 76"
          stroke={hair}
          strokeWidth="7.5"
          strokeLinecap="round"
        />
      )}

      {/* Neck & chin shadow */}
      <rect x="38" y="54" width="12" height="10" rx="4" fill={skin} stroke={INK} strokeWidth="1.8" />
      <path d="M39 58Q44 61 49 58" stroke="#9B6E4C" strokeWidth="2" opacity="0.45" fill="none" />

      {/* Head */}
      <ellipse cx="44" cy="41" rx="18.5" ry="18" fill={skin} stroke={INK} strokeWidth="2.4" />

      {/* Bangs / hair crest */}
      <path
        d="M25.5 39C26.5 26 35 22 44 22C53 22 61.5 26 62.5 39C57 32 50 30 44 31C38 30 31 32 25.5 39Z"
        fill={hair}
        stroke={INK}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />

      {/* Eyes, blush & friendly smile */}
      <circle cx="37.5" cy="42.5" r="2.2" fill={INK} />
      <circle cx="50.5" cy="42.5" r="2.2" fill={INK} />
      <circle cx="36.8" cy="41.7" r="0.7" fill="#FFFDF8" />
      <circle cx="49.8" cy="41.7" r="0.7" fill="#FFFDF8" />
      <ellipse cx="32.8" cy="46.5" rx="3.2" ry="1.8" fill="#E3907D" opacity="0.52" />
      <ellipse cx="55.2" cy="46.5" rx="3.2" ry="1.8" fill="#E3907D" opacity="0.52" />
      <path
        d="M40.5 49.2Q44 52.6 47.5 49.2"
        stroke={INK}
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />

      {/* Signature Cast Accessories */}
      {def.accessory === 'baker_beret' && (
        <g>
          <path
            d="M24 30C21 17 31 11 44 12C57 11 67 17 64 30Z"
            fill={hat}
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <rect x="26" y="27.5" width="36" height="5.5" rx="2.4" fill="#EFE4CE" stroke={INK} strokeWidth="2" />
        </g>
      )}
      {def.accessory === 'hiker_cap' && (
        <g>
          <path
            d="M25 32C26 19 35 15 44 15C53 15 62 19 63 32Z"
            fill={hat}
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path d="M23 31.5H67" stroke={INK} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M24 31.5H65" stroke={accent} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      )}
      {def.accessory === 'artist_beret' && (
        <g>
          <path
            d="M23 31C19 18 33 11 48 14C62 16 68 23 62 32Z"
            fill={hat}
            stroke={INK}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path d="M44 13L46 8" stroke={INK} strokeWidth="2.3" strokeLinecap="round" />
        </g>
      )}
      {def.accessory === 'old_roaster_beard' && (
        <g>
          {/* Round brass spectacles */}
          <circle cx="37.5" cy="42.5" r="5.3" fill="none" stroke="#8C6239" strokeWidth="2.1" />
          <circle cx="50.5" cy="42.5" r="5.3" fill="none" stroke="#8C6239" strokeWidth="2.1" />
          <line x1="42.8" y1="42.5" x2="45.2" y2="42.5" stroke="#8C6239" strokeWidth="1.9" />
          {/* Fluffy white roaster beard */}
          <path
            d="M28 47C29 60 36 65 44 65C52 65 59 60 60 47C55 51 50 51 44 51C38 51 33 51 28 47Z"
            fill={hair}
            stroke={INK}
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
        </g>
      )}
      {def.accessory === 'supply_braid' && (
        <g>
          {/* Woven headband */}
          <path
            d="M26 32.5Q44 26 62 32.5"
            stroke={hat}
            strokeWidth="5.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M26 32.5Q44 26 62 32.5"
            stroke={INK}
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      )}
    </svg>
  );
}

export function DialogueModal() {
  const regularId = useGameStore((s) => s.activeDialogueRegularId);
  const source = useGameStore((s) => s.activeDialogueSource);
  const timeMinutes = useGameStore((s) => s.timeMinutes);
  const regularsState = useGameStore((s) => s.regularsState);
  const backpackSlots = useGameStore((s) => s.backpackSlots);

  const deliverCoffeeToRegular = useGameStore((s) => s.deliverCoffeeToRegular);
  const setActiveDialogueRegularId = useGameStore((s) => s.setActiveDialogueRegularId);

  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(null);
  const [lastReaction, setLastReaction] = useState<string | null>(null);

  const coffeeBags = backpackSlots
    .map((slot, idx) => ({ slot, idx }))
    .filter(
      (entry): entry is { slot: NonNullable<(typeof backpackSlots)[number]>; idx: number } =>
        entry.slot !== null && entry.slot.qty > 0 && isRoastedCoffeeItem(entry.slot.itemId)
    );

  useEffect(() => {
    setLastReaction(null);
    if (coffeeBags.length > 0) {
      setSelectedSlotIdx(coffeeBags[0].idx);
    } else {
      setSelectedSlotIdx(null);
    }
    // Reset default selection whenever opening a different regular
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regularId]);

  if (!regularId) return null;

  const def = REGULARS_CATALOG[regularId as RegularId];
  const progress = regularsState[regularId] ?? {
    friendship: 0,
    giftedToday: false,
  };

  const activeBag =
    coffeeBags.find((b) => b.idx === selectedSlotIdx) ?? coffeeBags[0] ?? null;
  const activeMatch = activeBag
    ? evaluateRegularCoffeeMatch(regularId, activeBag.slot)
    : null;

  const sourceLabel =
    source === 'mailbox'
      ? 'Doorstep Mailbox'
      : source === 'window'
        ? 'Bakery Serving Window'
        : 'In Person';

  const speechLine =
    lastReaction ??
    (progress.giftedToday
      ? def.deliveryLines.alreadyGifted
      : getRegularGreeting(regularId, timeMinutes, progress.friendship));

  const handleDeliver = () => {
    if (!activeBag || progress.giftedToday) return;
    const previewReaction = activeMatch?.reactionLine ?? def.deliveryLines.appreciated;
    const ok = deliverCoffeeToRegular(regularId, activeBag.idx);
    if (ok) {
      setLastReaction(previewReaction);
    }
  };

  const stopProp = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dialogue-modal-title"
      data-testid="dialogue-modal"
      onPointerDown={stopProp}
      onTouchStart={stopProp}
      className="pointer-events-auto fixed inset-0 z-30 flex items-end justify-center bg-[#2B1B17]/45 p-3 sm:items-center sm:p-4"
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          canDismissActiveModal(useGameStore.getState().modalOpenedAtMs)
        ) {
          setActiveDialogueRegularId(null);
        }
      }}
    >
      <div className="journal-sheet flex max-h-[88vh] w-full max-w-lg flex-col rounded-2xl p-4 text-[#2B1B17] sm:p-5">
        {/* Header: Portrait + Name + Friendship Hearts */}
        <div className="flex items-start gap-3.5">
          <RegularPortrait def={def} />
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2
                  id="dialogue-modal-title"
                  className="font-display text-xl leading-tight font-extrabold text-[#2B1B17]"
                >
                  {def.name}
                </h2>
                <p className="mt-0.5 text-xs font-bold text-[#5C4234]">
                  {def.role} · {sourceLabel}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Dialogue"
                data-testid="dialogue-close-btn"
                onClick={() => setActiveDialogueRegularId(null)}
                className="journal-btn flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-sm font-extrabold"
              >
                ✕
              </button>
            </div>

            {/* 5-Heart Friendship Meter */}
            <div
              data-testid="dialogue-hearts"
              className="mt-2 flex items-center gap-1 text-base leading-none"
              aria-label={`Friendship ${progress.friendship} of ${REGULAR_MAX_FRIENDSHIP} hearts`}
            >
              {Array.from({ length: REGULAR_MAX_FRIENDSHIP }, (_, i) => (
                <span
                  key={i}
                  className={i < progress.friendship ? 'text-[#C4512D]' : 'text-[#C7B293]'}
                >
                  {i < progress.friendship ? '♥' : '♡'}
                </span>
              ))}
              <span className="font-mono-num ml-1.5 text-[11px] font-bold text-[#5C4234]">
                {progress.friendship}/{REGULAR_MAX_FRIENDSHIP}
              </span>
            </div>
          </div>
        </div>

        {/* Speech Box */}
        <blockquote
          data-testid="dialogue-speech"
          className="mt-3.5 rounded-xl border-2 border-[#2B1B17] bg-[#FFF9ED] px-3.5 py-2.5 text-sm leading-relaxed font-semibold text-[#2B1B17]"
        >
          “{speechLine}”
        </blockquote>

        {/* Favorite Hint */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#5C4234]">
          <span>
            Favorite: <strong className="text-[#2B1B17]">{def.favoriteSummary}</strong>
          </span>
          {def.preferredProcess && (
            <span className="text-[#255C46]">
              Prefers {formatProcessingMethod(def.preferredProcess)} Process
            </span>
          )}
        </div>

        <div className="journal-divider my-3" />

        {/* Coffee Delivery Picker */}
        {progress.giftedToday ? (
          <div
            data-testid="dialogue-already-delivered"
            className="flex items-center justify-between rounded-xl border-2 border-[#2B1B17] bg-[#D6E8C8] px-3.5 py-2.5 text-xs font-extrabold text-[#1C5D49]"
          >
            <span>Delivered today ✓ · Come back tomorrow!</span>
            <button
              type="button"
              onClick={() => setActiveDialogueRegularId(null)}
              className="journal-btn cursor-pointer rounded-lg px-3 py-1 text-xs font-extrabold text-[#2B1B17]"
            >
              Done
            </button>
          </div>
        ) : coffeeBags.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-[#2B1B17]/40 bg-[#F1E3C6]/80 px-3.5 py-3 text-xs font-bold text-[#5C4234]">
            No roasted coffee or House Blend in your pack right now. Roast green beans back at
            Hillside Farm to deliver a 1 kg bag!
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="text-[11px] font-extrabold tracking-wider text-[#6E4730] uppercase">
              Select 1 kg Bag to Deliver
            </div>
            <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-2">
              {coffeeBags.map(({ slot, idx }) => {
                const itemDef = ITEM_REGISTRY[slot.itemId];
                const match = evaluateRegularCoffeeMatch(regularId, slot);
                const selected = activeBag?.idx === idx;
                const freshBadge = describeFreshnessBadge(
                  'roasted',
                  {
                    grade: resolveCoffeeGrade(slot.grade, slot.quality),
                    ageDays: slot.ageDays ?? 0,
                    barrelAged: slot.barrelAged,
                    exoticMicroLot: slot.exoticMicroLot,
                    vacuumLocked: slot.vacuumLocked,
                  },
                  'backpack'
                );
                return (
                  <button
                    key={idx}
                    type="button"
                    data-testid={`dialogue-bag-${slot.itemId}`}
                    onClick={() => setSelectedSlotIdx(idx)}
                    className={`flex min-h-[48px] cursor-pointer items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 text-left transition-colors ${
                      selected
                        ? 'border-[#C4512D] bg-[#FFF4E0] shadow-[0_2px_0_#C4512D]'
                        : 'border-[#2B1B17] bg-[#F1E3C6] hover:bg-[#FFF9ED]'
                    }`}
                  >
                    <ItemIcon itemId={slot.itemId} className="h-8 w-8 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-extrabold text-[#2B1B17]">
                        {slot.quality === 'specialty' || slot.grade === 'specialty' ? '★ ' : ''}
                        {slot.customBlendName ?? itemDef.shortName}
                      </div>
                      <div className="font-mono-num truncate text-[10px] font-bold text-[#5C4234]">
                        {slot.qty} kg · +{match.payoutCoins}c
                        {match.isFavorite ? ' · ★ Fav' : ''}
                      </div>
                      {(freshBadge || slot.barrelAged || slot.exoticMicroLot) && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[9px] font-extrabold">
                          {freshBadge && (
                            <span
                              className={
                                freshBadge.isPeakRested ? 'text-[#C4512D]' : 'text-[#6A4E3B]'
                              }
                            >
                              {freshBadge.label}
                            </span>
                          )}
                          {slot.barrelAged && (
                            <span className="text-[#8E650C]">· Barrel-Aged</span>
                          )}
                          {slot.exoticMicroLot && (
                            <span className="text-[#6E345A]">· Exotic</span>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {activeBag && activeMatch && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="text-xs font-bold text-[#5C4234]">
                  Payout:{' '}
                  <strong className="font-mono-num text-[#2B1B17]">
                    +{activeMatch.payoutCoins}c
                  </strong>{' '}
                  · ♥ +1 · +1 Rep
                  {activeMatch.matchedReasons.length > 0 && (
                    <span className="ml-1.5 text-[#255C46]">
                      ({activeMatch.matchedReasons.join(' · ')})
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="dialogue-deliver-btn"
                  onClick={handleDeliver}
                  className="terracotta-btn min-h-[44px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold whitespace-nowrap sm:text-sm"
                >
                  Deliver Coffee (1 kg)
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
