/**
 * Headless Character Appearance Schema & Pure Mathematical Palette Derivation.
 * Zero imports of PixiJS, React, or DOM globals — safe for headless simulation,
 * plain-JSON save serialization (v3+), and future asset studio tooling.
 */

export type HairStyleId = 'bob' | 'twin_tails' | 'short_crop';
export type HatStyleId = 'beanie' | 'sun_hat' | 'none';
export type OutfitStyleId = 'roaster_apron' | 'work_vest';
export type PackStyleId = 'leather_pack' | 'none';

export const HAIR_STYLES: readonly HairStyleId[] = ['bob', 'twin_tails', 'short_crop'] as const;
export const HAT_STYLES: readonly HatStyleId[] = ['beanie', 'sun_hat', 'none'] as const;
export const OUTFIT_STYLES: readonly OutfitStyleId[] = ['roaster_apron', 'work_vest'] as const;
export const PACK_STYLES: readonly PackStyleId[] = ['leather_pack', 'none'] as const;

export interface CharacterAppearance {
  skinTone: number;
  hairStyle: HairStyleId;
  hairColor: number;
  outfitStyle: OutfitStyleId;
  outfitColor: number;
  hatStyle: HatStyleId;
  hatColor: number;
  packStyle: PackStyleId;
  packColor: number;
}

/** Curated highland starter swatches for character creator / studio previews. */
export const CHARACTER_COLOR_PRESETS = {
  skinTones: [0xfce0c5, 0xf2c8a2, 0xd9a375, 0xb3774c, 0x804f32] as readonly number[],
  hairColors: [0x5c3a29, 0x2c221e, 0x8f4e28, 0xc79546, 0x435163] as readonly number[],
  outfitColors: [0xc4512d, 0x4d6b47, 0x48627a, 0x99653a, 0x7b4a5e] as readonly number[],
  hatColors: [0xfbf1de, 0xd4a45a, 0xb95838, 0x5d7255, 0x506173] as readonly number[],
  packColors: [0xb98c58, 0x8c5c34, 0x5e6d52, 0x6c4c3e] as readonly number[],
} as const;

/** Classic Hearth & Roast barista default appearance. */
export const DEFAULT_CHARACTER_APPEARANCE: Readonly<CharacterAppearance> = Object.freeze({
  skinTone: 0xfce0c5,
  hairStyle: 'bob',
  hairColor: 0x5c3a29,
  outfitStyle: 'roaster_apron',
  outfitColor: 0xc4512d,
  hatStyle: 'beanie',
  hatColor: 0xfbf1de,
  packStyle: 'leather_pack',
  packColor: 0xb98c58,
});

export interface PartShadingPalette {
  base: number;
  highlight: number;
  midLight: number;
  shadow: number;
  deepShadow: number;
  strokeInner: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function normalizeHex(hex: number, fallback: number): number {
  if (typeof hex !== 'number' || !Number.isFinite(hex)) return fallback;
  return Math.max(0, Math.min(0xffffff, Math.floor(hex))) >>> 0;
}

function parseColorInput(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return normalizeHex(raw, fallback);
  }
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/^#|^0x/i, '');
    if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
      return parseInt(cleaned, 16) >>> 0;
    }
  }
  return fallback;
}

function blendHex(a: number, b: number, t: number): number {
  const c = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  return (
    (clampByte(ar + (br - ar) * c) << 16) |
    (clampByte(ag + (bg - ag) * c) << 8) |
    clampByte(ab + (bb - ab) * c)
  );
}

function scaleHex(hex: number, factor: number): number {
  const r = ((hex >> 16) & 0xff) * factor;
  const g = ((hex >> 8) & 0xff) * factor;
  const b = (hex & 0xff) * factor;
  return (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b);
}

/**
 * Mathematically derives cohesive top-left-lit tonal swatches from a single base hex color:
 * - Warm top-left highlight & sunlit mid-tone
 * - Cool-shifted bottom-right shadow & deep crevice shadow
 * - Darker Tier-2 interior detail stroke (`STROKE_INNER`)
 * Pure integer math — zero PixiJS or DOM dependencies.
 */
export function derivePartPalette(baseHex: number): PartShadingPalette {
  const base = normalizeHex(baseHex, 0x808080);
  const highlight = blendHex(base, 0xfff5e0, 0.34);
  const midLight = blendHex(base, 0xfff2d6, 0.14);
  const shadow = blendHex(scaleHex(base, 0.78), 0x26293d, 0.18);
  const deepShadow = blendHex(scaleHex(base, 0.62), 0x1e2133, 0.24);
  const strokeInner = blendHex(scaleHex(base, 0.56), 0x231613, 0.22);
  return { base, highlight, midLight, shadow, deepShadow, strokeInner };
}

/** Pure helper deriving a natural rosy cheek blush harmonized with any skin tone. */
export function deriveBlushHex(skinTone: number): number {
  const base = normalizeHex(skinTone, DEFAULT_CHARACTER_APPEARANCE.skinTone);
  return blendHex(base, 0xe8786e, 0.44);
}

export function cloneCharacterAppearance(a: CharacterAppearance): CharacterAppearance {
  return {
    skinTone: a.skinTone,
    hairStyle: a.hairStyle,
    hairColor: a.hairColor,
    outfitStyle: a.outfitStyle,
    outfitColor: a.outfitColor,
    hatStyle: a.hatStyle,
    hatColor: a.hatColor,
    packStyle: a.packStyle,
    packColor: a.packColor,
  };
}

export function appearanceEquals(a: CharacterAppearance, b: CharacterAppearance): boolean {
  return (
    a.skinTone === b.skinTone &&
    a.hairStyle === b.hairStyle &&
    a.hairColor === b.hairColor &&
    a.outfitStyle === b.outfitStyle &&
    a.outfitColor === b.outfitColor &&
    a.hatStyle === b.hatStyle &&
    a.hatColor === b.hatColor &&
    a.packStyle === b.packStyle &&
    a.packColor === b.packColor
  );
}

/** Validates & sanitizes plain-JSON appearance payloads (used on save load & customization edits). */
export function sanitizeCharacterAppearance(raw: unknown): CharacterAppearance {
  if (!raw || typeof raw !== 'object') {
    return cloneCharacterAppearance(DEFAULT_CHARACTER_APPEARANCE);
  }
  const obj = raw as Record<string, unknown>;
  const hairStyle: HairStyleId =
    typeof obj.hairStyle === 'string' && (HAIR_STYLES as readonly string[]).includes(obj.hairStyle)
      ? (obj.hairStyle as HairStyleId)
      : DEFAULT_CHARACTER_APPEARANCE.hairStyle;
  const hatStyle: HatStyleId =
    typeof obj.hatStyle === 'string' && (HAT_STYLES as readonly string[]).includes(obj.hatStyle)
      ? (obj.hatStyle as HatStyleId)
      : DEFAULT_CHARACTER_APPEARANCE.hatStyle;
  const outfitStyle: OutfitStyleId =
    typeof obj.outfitStyle === 'string' &&
    (OUTFIT_STYLES as readonly string[]).includes(obj.outfitStyle)
      ? (obj.outfitStyle as OutfitStyleId)
      : DEFAULT_CHARACTER_APPEARANCE.outfitStyle;
  const packStyle: PackStyleId =
    typeof obj.packStyle === 'string' && (PACK_STYLES as readonly string[]).includes(obj.packStyle)
      ? (obj.packStyle as PackStyleId)
      : DEFAULT_CHARACTER_APPEARANCE.packStyle;

  return {
    skinTone: parseColorInput(obj.skinTone, DEFAULT_CHARACTER_APPEARANCE.skinTone),
    hairStyle,
    hairColor: parseColorInput(obj.hairColor, DEFAULT_CHARACTER_APPEARANCE.hairColor),
    outfitStyle,
    outfitColor: parseColorInput(obj.outfitColor, DEFAULT_CHARACTER_APPEARANCE.outfitColor),
    hatStyle,
    hatColor: parseColorInput(obj.hatColor, DEFAULT_CHARACTER_APPEARANCE.hatColor),
    packStyle,
    packColor: parseColorInput(obj.packColor, DEFAULT_CHARACTER_APPEARANCE.packColor),
  };
}
