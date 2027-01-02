/**
 * Declarative Highland Village Regulars Cast, Coffee Preference Matcher & Daily Routines.
 * Pure headless TypeScript — ZERO PixiJS, React, or DOM imports.
 */

import { CharacterAppearance } from './characterAppearance';
import { ITEM_REGISTRY, ItemStack, isRoastedCoffeeItem } from './items';
import type { FacingDir } from '../engine/simulation';
import {
  BARREL_AGED_VALUE_BONUS,
  EXOTIC_MICROLOT_VALUE_BONUS,
  GRADE_VALUE_MULTIPLIER,
  PEAK_RESTED_VALUE_BONUS,
  isRoastedPeakRested,
  resolveCoffeeGrade,
} from '../sim/freshness';
import {
  ProcessingMethod,
  REGULAR_BASE_DELIVERY_COINS,
  REGULAR_FAVORITE_BONUS,
  REGULAR_PROCESS_BONUS,
  REGULAR_SPECIALTY_BONUS,
  RegularId,
  RegularProgressState,
  RoastProfile,
  VarietalId,
  formatProcessingMethod,
} from '../engine/worldConfig';

export const REGULAR_IDS: readonly RegularId[] = [
  'maren',
  'rowan',
  'sora',
  'gideon',
  'tamsin',
] as const;

export type RegularAccessoryKind =
  | 'baker_beret'
  | 'hiker_cap'
  | 'artist_beret'
  | 'old_roaster_beard'
  | 'supply_braid';

export interface RegularWaypoint {
  tx: number;
  ty: number;
}

export interface RegularScheduleLeg {
  /** In-game departure time in minutes from midnight (e.g., 10:40 = 640). */
  departMinutes: number;
  /** Walkable tile polyline from current stop to destination stop. */
  waypoints: readonly RegularWaypoint[];
  /** Resting facing direction upon arriving at the final waypoint. */
  arriveFacing: FacingDir;
  /** Human-readable routine label for subtle HUD / debug inspection. */
  destinationLabel: string;
}

export type NpcSoloEmoteKind = 'coffee' | 'sketch' | 'loaf' | 'leaf' | 'dots';
export type NpcEmoteKind = NpcSoloEmoteKind | 'chat_dots' | 'chat_smile';

export interface RegularPatrolStop {
  tx: number;
  ty: number;
  /** Logical POI orientation while paused at this stop. */
  pauseFacing: FacingDir;
}

export interface RegularPatrolBlock {
  /** Human-readable zone name for this time block. */
  zoneLabel: string;
  /** Ordered 2-4 walkable waypoints forming a clean corridor loop. Index 0 is the block hub. */
  stops: readonly RegularPatrolStop[];
}

export interface RegularDefinition {
  id: RegularId;
  name: string;
  role: string;
  homeLabel: string;
  favoriteSummary: string;
  appearance: CharacterAppearance;
  accessory: RegularAccessoryKind;
  portraitPalette: {
    skin: string;
    hair: string;
    hat: string;
    outfit: string;
    accent: string;
  };
  /** Optional preferred processing method for modular craft bonus. */
  preferredProcess?: ProcessingMethod;
  /** Resting tile & facing at 08:00 AM before the first leg departs. */
  morningStop: { tx: number; ty: number; facing: FacingDir };
  /** Ordered daily travel legs (morning -> plaza, plaza -> home). */
  scheduleLegs: readonly RegularScheduleLeg[];
  /** Schedule-scoped local waypoint loops [morning, midday, evening] along obstacle-free corridors. */
  patrolBlocks: readonly [RegularPatrolBlock, RegularPatrolBlock, RegularPatrolBlock];
  /** Signature solo pause emote icons shown occasionally while paused at POIs. */
  soloEmotes: readonly [NpcSoloEmoteKind, NpcSoloEmoteKind];
  /** Cozy greeting lines by time of day & friendship tier. */
  greetings: {
    morning: string;
    midday: string;
    evening: string;
    warmFriend: string;
  };
  /** Reaction lines after receiving a 1 kg coffee delivery. */
  deliveryLines: {
    favorite: string;
    appreciated: string;
    alreadyGifted: string;
  };
}

export interface RegularCoffeeMatchResult {
  valid: boolean;
  isFavorite: boolean;
  matchedProcessBonus: boolean;
  isSpecialty: boolean;
  matchedReasons: string[];
  payoutCoins: number;
  reactionLine: string;
}

export const REGULARS_CATALOG: Readonly<Record<RegularId, RegularDefinition>> = {
  maren: {
    id: 'maren',
    name: 'Maren',
    role: 'Local Baker · Bramble Bakery',
    homeLabel: 'Bramble Bakery & South Cottage',
    favoriteSummary: 'Natural Dark Roast or Bourbon Medium',
    accessory: 'baker_beret',
    appearance: {
      skinTone: 0xf4cfa8,
      hairStyle: 'bob',
      hairColor: 0x7b4229,
      outfitStyle: 'roaster_apron',
      outfitColor: 0x627c92,
      hatStyle: 'beanie',
      hatColor: 0xf7efe0,
      packStyle: 'none',
      packColor: 0x8c5c34,
    },
    portraitPalette: {
      skin: '#F4CFA8',
      hair: '#7B4229',
      hat: '#F7EFE0',
      outfit: '#627C92',
      accent: '#E8D5B4',
    },
    preferredProcess: 'natural',
    morningStop: { tx: 17, ty: 6, facing: 'down' },
    scheduleLegs: [
      {
        departMinutes: 10 * 60 + 40, // 10:40 AM -> arrives Market Square ~11:00 AM
        waypoints: [
          { tx: 17, ty: 6 },
          { tx: 17, ty: 8 },
          { tx: 21, ty: 8 },
          { tx: 21, ty: 14 },
          { tx: 19, ty: 14 },
        ],
        arriveFacing: 'down',
        destinationLabel: 'Market Square',
      },
      {
        departMinutes: 16 * 60 + 45, // 4:45 PM -> returns to Bramble Bakery ~5:05 PM
        waypoints: [
          { tx: 19, ty: 14 },
          { tx: 21, ty: 14 },
          { tx: 21, ty: 8 },
          { tx: 17, ty: 8 },
          { tx: 17, ty: 6 },
        ],
        arriveFacing: 'down',
        destinationLabel: 'Bramble Bakery',
      },
    ],
    patrolBlocks: [
      {
        zoneLabel: 'Bramble Bakery',
        stops: [
          { tx: 17, ty: 6, pauseFacing: 'down' },
          { tx: 17, ty: 7, pauseFacing: 'down' },
          { tx: 15, ty: 7, pauseFacing: 'up' },
          { tx: 19, ty: 7, pauseFacing: 'up' },
        ],
      },
      {
        zoneLabel: 'Market Square',
        stops: [
          { tx: 19, ty: 14, pauseFacing: 'down' },
          { tx: 17, ty: 14, pauseFacing: 'up' },
          { tx: 17, ty: 16, pauseFacing: 'right' },
          { tx: 20, ty: 16, pauseFacing: 'down' },
        ],
      },
      {
        zoneLabel: 'Bramble Bakery',
        stops: [
          { tx: 17, ty: 6, pauseFacing: 'down' },
          { tx: 17, ty: 7, pauseFacing: 'down' },
          { tx: 19, ty: 7, pauseFacing: 'up' },
        ],
      },
    ],
    soloEmotes: ['loaf', 'coffee'],
    greetings: {
      morning:
        'Morning! The sourdough loaves just came out—nothing pairs better than a rich cup from your hills.',
      midday:
        'I love picking up fresh berries and flour on the square before the afternoon bake.',
      evening:
        'Sweeping up the last of the cinnamon sugar. Drop a bag by the window anytime!',
      warmFriend:
        'My favorite roaster! I set aside a warm cardamom bun just in case you walked down from the ridge.',
    },
    deliveryLines: {
      favorite: 'Oh, that cocoa-sweet aroma! This will make tomorrow morning’s pastry pairing unforgettable.',
      appreciated: 'Fresh highland beans—thank you! I’ll brew a pot for the whole kitchen.',
      alreadyGifted: 'My pantry is already brimming with your roast today—come back tomorrow!',
    },
  },

  rowan: {
    id: 'rowan',
    name: 'Rowan',
    role: 'Highland Hiker',
    homeLabel: 'Northeast Sage Cottage',
    favoriteSummary: 'Washed Light Roast',
    accessory: 'hiker_cap',
    appearance: {
      skinTone: 0xe6b58a,
      hairStyle: 'short_crop',
      hairColor: 0x3b2a22,
      outfitStyle: 'work_vest',
      outfitColor: 0x3f6348,
      hatStyle: 'sun_hat',
      hatColor: 0x5c6d4e,
      packStyle: 'leather_pack',
      packColor: 0x8f5b34,
    },
    portraitPalette: {
      skin: '#E6B58A',
      hair: '#3B2A22',
      hat: '#5C6D4E',
      outfit: '#3F6348',
      accent: '#8F5B34',
    },
    preferredProcess: 'washed',
    morningStop: { tx: 39, ty: 7, facing: 'down' },
    scheduleLegs: [
      {
        departMinutes: 10 * 60 + 30, // 10:30 AM -> arrives Market Square ~11:00 AM
        waypoints: [
          { tx: 39, ty: 7 },
          { tx: 35, ty: 7 },
          { tx: 35, ty: 17 },
          { tx: 25, ty: 17 },
          { tx: 25, ty: 19 },
          { tx: 20, ty: 19 },
        ],
        arriveFacing: 'right',
        destinationLabel: 'Market Square',
      },
      {
        departMinutes: 16 * 60 + 35, // 4:35 PM -> returns to Sage Cottage ~5:05 PM
        waypoints: [
          { tx: 20, ty: 19 },
          { tx: 25, ty: 19 },
          { tx: 25, ty: 17 },
          { tx: 35, ty: 17 },
          { tx: 35, ty: 7 },
          { tx: 39, ty: 7 },
        ],
        arriveFacing: 'down',
        destinationLabel: 'Sage Cottage',
      },
    ],
    patrolBlocks: [
      {
        zoneLabel: 'Sage Cottage',
        stops: [
          { tx: 39, ty: 7, pauseFacing: 'down' },
          { tx: 37, ty: 7, pauseFacing: 'up' },
          { tx: 35, ty: 7, pauseFacing: 'left' },
          { tx: 35, ty: 9, pauseFacing: 'down' },
        ],
      },
      {
        zoneLabel: 'Market Square',
        stops: [
          { tx: 20, ty: 19, pauseFacing: 'right' },
          { tx: 20, ty: 17, pauseFacing: 'right' },
          { tx: 20, ty: 20, pauseFacing: 'up' },
          { tx: 22, ty: 20, pauseFacing: 'up' },
        ],
      },
      {
        zoneLabel: 'Sage Cottage',
        stops: [
          { tx: 39, ty: 7, pauseFacing: 'down' },
          { tx: 37, ty: 7, pauseFacing: 'up' },
          { tx: 35, ty: 7, pauseFacing: 'left' },
        ],
      },
    ],
    soloEmotes: ['leaf', 'coffee'],
    greetings: {
      morning:
        'Crisp air on the ridge today! I’m lacing up my boots and packing a thermos for the overlook trail.',
      midday:
        'Resting by the fountain after a six-mile loop. A crisp, floral light roast hits the spot after climbing.',
      evening:
        'Mud on the boots and pine needles in my cap—that means it was a good hike.',
      warmFriend:
        'Good seeing you! Your light roasts keep my trail thermos tasting brighter than mountain spring water.',
    },
    deliveryLines: {
      favorite: 'Bright, citrusy, and clean—exact trail fuel I was hoping for!',
      appreciated: 'Appreciate the fresh beans! They’ll keep the camp kettle busy tonight.',
      alreadyGifted: 'Thermos is already packed for today—catch me on the trail tomorrow!',
    },
  },

  sora: {
    id: 'sora',
    name: 'Sora',
    role: 'Trail Sketcher',
    homeLabel: 'East Ochre Studio Cottage',
    favoriteSummary: 'Any House Blend (or ★ Specialty Roast)',
    accessory: 'artist_beret',
    appearance: {
      skinTone: 0xfce0c5,
      hairStyle: 'bob',
      hairColor: 0x5c3626,
      outfitStyle: 'work_vest',
      outfitColor: 0xc2923c,
      hatStyle: 'beanie',
      hatColor: 0x8f333a,
      packStyle: 'leather_pack',
      packColor: 0xa67346,
    },
    portraitPalette: {
      skin: '#FCE0C5',
      hair: '#5C3626',
      hat: '#8F333A',
      outfit: '#C2923C',
      accent: '#E3B963',
    },
    morningStop: { tx: 41, ty: 15, facing: 'left' },
    scheduleLegs: [
      {
        departMinutes: 10 * 60 + 38, // 10:38 AM -> arrives Market Square ~11:00 AM
        waypoints: [
          { tx: 41, ty: 15 },
          { tx: 41, ty: 17 },
          { tx: 30, ty: 17 },
          { tx: 30, ty: 19 },
          { tx: 25, ty: 19 },
          { tx: 25, ty: 20 },
        ],
        arriveFacing: 'left',
        destinationLabel: 'Market Square',
      },
      {
        departMinutes: 16 * 60 + 42, // 4:42 PM -> returns to Ochre Cottage ~5:04 PM
        waypoints: [
          { tx: 25, ty: 20 },
          { tx: 25, ty: 19 },
          { tx: 30, ty: 19 },
          { tx: 30, ty: 17 },
          { tx: 41, ty: 17 },
          { tx: 41, ty: 15 },
        ],
        arriveFacing: 'left',
        destinationLabel: 'Ochre Studio Cottage',
      },
    ],
    patrolBlocks: [
      {
        zoneLabel: 'Ochre Studio Cottage',
        stops: [
          { tx: 41, ty: 15, pauseFacing: 'left' },
          { tx: 41, ty: 17, pauseFacing: 'left' },
          { tx: 38, ty: 17, pauseFacing: 'up' },
          { tx: 36, ty: 17, pauseFacing: 'left' },
        ],
      },
      {
        zoneLabel: 'Market Square',
        stops: [
          { tx: 25, ty: 20, pauseFacing: 'left' },
          { tx: 25, ty: 19, pauseFacing: 'left' },
          { tx: 25, ty: 16, pauseFacing: 'left' },
          { tx: 24, ty: 16, pauseFacing: 'down' },
        ],
      },
      {
        zoneLabel: 'Ochre Studio Cottage',
        stops: [
          { tx: 41, ty: 15, pauseFacing: 'left' },
          { tx: 41, ty: 17, pauseFacing: 'left' },
          { tx: 38, ty: 17, pauseFacing: 'up' },
        ],
      },
    ],
    soloEmotes: ['sketch', 'dots'],
    greetings: {
      morning:
        'The morning shadows on the terracotta roofs are gorgeous today—just sharpening my ink nibs.',
      midday:
        'Sketching the market awnings by the fountain. I love sipping a thoughtful House Blend while painting.',
      evening:
        'Golden hour washes everything in honey and umber. Leave a bag in my mailbox if I’m out sketching!',
      warmFriend:
        'Hey there! I painted your hillside cabin in my new watercolor notebook—stop by to see it sometime.',
    },
    deliveryLines: {
      favorite: 'A real House Blend! So layered and balanced—it’s pure inspiration in a mug.',
      appreciated: 'Lovely roast! I’ll brew a cup while my watercolors dry tonight.',
      alreadyGifted: 'I’ve already got a fresh bag next to my sketchbook today—thank you!',
    },
  },

  gideon: {
    id: 'gideon',
    name: 'Gideon',
    role: 'Old Roaster',
    homeLabel: 'Southeast Ochre Cottage',
    favoriteSummary: '★ Specialty Geisha or ★ Specialty Arabica',
    accessory: 'old_roaster_beard',
    appearance: {
      skinTone: 0xeac09c,
      hairStyle: 'short_crop',
      hairColor: 0xc9c6c0,
      outfitStyle: 'work_vest',
      outfitColor: 0x744d32,
      hatStyle: 'none',
      hatColor: 0x744d32,
      packStyle: 'none',
      packColor: 0x6c4c3e,
    },
    portraitPalette: {
      skin: '#EAC09C',
      hair: '#C9C6C0',
      hat: '#744D32',
      outfit: '#744D32',
      accent: '#D9A441',
    },
    morningStop: { tx: 41, ty: 23, facing: 'left' },
    scheduleLegs: [
      {
        departMinutes: 10 * 60 + 35, // 10:35 AM -> arrives Market Square ~11:00 AM
        waypoints: [
          { tx: 41, ty: 23 },
          { tx: 35, ty: 23 },
          { tx: 35, ty: 17 },
          { tx: 29, ty: 17 },
          { tx: 29, ty: 20 },
          { tx: 26, ty: 20 },
        ],
        arriveFacing: 'down',
        destinationLabel: 'Market Square',
      },
      {
        departMinutes: 16 * 60 + 40, // 4:40 PM -> returns to Ochre Cottage ~5:05 PM
        waypoints: [
          { tx: 26, ty: 20 },
          { tx: 29, ty: 20 },
          { tx: 29, ty: 17 },
          { tx: 35, ty: 17 },
          { tx: 35, ty: 23 },
          { tx: 41, ty: 23 },
        ],
        arriveFacing: 'left',
        destinationLabel: 'Roaster’s Cottage',
      },
    ],
    patrolBlocks: [
      {
        zoneLabel: 'Roaster’s Cottage',
        stops: [
          { tx: 41, ty: 23, pauseFacing: 'left' },
          { tx: 38, ty: 23, pauseFacing: 'down' },
          { tx: 36, ty: 23, pauseFacing: 'down' },
          { tx: 36, ty: 25, pauseFacing: 'down' },
        ],
      },
      {
        zoneLabel: 'Market Square',
        stops: [
          { tx: 26, ty: 20, pauseFacing: 'down' },
          { tx: 28, ty: 20, pauseFacing: 'down' },
          { tx: 26, ty: 20, pauseFacing: 'left' },
          { tx: 23, ty: 20, pauseFacing: 'up' },
        ],
      },
      {
        zoneLabel: 'Roaster’s Cottage',
        stops: [
          { tx: 41, ty: 23, pauseFacing: 'left' },
          { tx: 38, ty: 23, pauseFacing: 'down' },
          { tx: 36, ty: 23, pauseFacing: 'down' },
        ],
      },
    ],
    soloEmotes: ['coffee', 'dots'],
    greetings: {
      morning:
        'Listen closely for first crack, kid—that’s where the whole story of the harvest lives.',
      midday:
        'Looking over that reserved roaster pad on the square. Someday your sign belongs right there.',
      evening:
        'Nothing settles an old roaster’s bones like a clean ★ Specialty pour-over at dusk.',
      warmFriend:
        'You’ve got steady hands at the drum, friend. Best highland coffee I’ve tasted in twenty years.',
    },
    deliveryLines: {
      favorite: 'Now THAT is true specialty craftsmanship! Clean sweetness from first sip to last.',
      appreciated: 'Honest roast, well developed. Keep refining that sweet-spot timing!',
      alreadyGifted: 'One fine bag a day is plenty for these old bones—bring another batch tomorrow.',
    },
  },

  tamsin: {
    id: 'tamsin',
    name: 'Tamsin',
    role: 'Supply Keeper · Farm Supply Stall',
    homeLabel: 'Supply Keeper’s Shop',
    favoriteSummary: 'Medium Roast',
    accessory: 'supply_braid',
    appearance: {
      skinTone: 0xe3b892,
      hairStyle: 'twin_tails',
      hairColor: 0x4b2e20,
      outfitStyle: 'work_vest',
      outfitColor: 0x4b6e49,
      hatStyle: 'none',
      hatColor: 0x4b6e49,
      packStyle: 'none',
      packColor: 0x8c5c34,
    },
    portraitPalette: {
      skin: '#E3B892',
      hair: '#4B2E20',
      hat: '#4B6E49',
      outfit: '#4B6E49',
      accent: '#C99463',
    },
    morningStop: { tx: 28, ty: 6, facing: 'down' },
    scheduleLegs: [
      {
        departMinutes: 9 * 60 + 30, // 09:30 AM -> opens Farm Supply Stall on Market Square
        waypoints: [
          { tx: 28, ty: 6 },
          { tx: 28, ty: 8 },
          { tx: 25, ty: 8 },
          { tx: 25, ty: 14 },
          { tx: 28, ty: 14 },
        ],
        arriveFacing: 'down',
        destinationLabel: 'Farm Supply Stall',
      },
      {
        departMinutes: 17 * 60 + 0, // 5:00 PM -> walks back to Supply Shop
        waypoints: [
          { tx: 28, ty: 14 },
          { tx: 25, ty: 14 },
          { tx: 25, ty: 8 },
          { tx: 28, ty: 8 },
          { tx: 28, ty: 6 },
        ],
        arriveFacing: 'down',
        destinationLabel: 'Supply Keeper’s Shop',
      },
    ],
    patrolBlocks: [
      {
        zoneLabel: 'Supply Keeper’s Shop',
        stops: [
          { tx: 28, ty: 6, pauseFacing: 'down' },
          { tx: 28, ty: 8, pauseFacing: 'left' },
          { tx: 31, ty: 8, pauseFacing: 'up' },
          { tx: 26, ty: 8, pauseFacing: 'up' },
        ],
      },
      {
        zoneLabel: 'Farm Supply Stall',
        stops: [
          { tx: 28, ty: 14, pauseFacing: 'down' },
          { tx: 26, ty: 14, pauseFacing: 'down' },
          { tx: 26, ty: 16, pauseFacing: 'left' },
          { tx: 29, ty: 16, pauseFacing: 'up' },
        ],
      },
      {
        zoneLabel: 'Supply Keeper’s Shop',
        stops: [
          { tx: 28, ty: 6, pauseFacing: 'down' },
          { tx: 28, ty: 8, pauseFacing: 'left' },
          { tx: 31, ty: 8, pauseFacing: 'up' },
        ],
      },
    ],
    soloEmotes: ['leaf', 'dots'],
    greetings: {
      morning:
        'Counting seed packets before opening the stall! Drop by the green awning if you need Bourbon or gear.',
      midday:
        'Welcome to Farm Supply! A smooth Medium Roast keeps me sharp through all the ledger work.',
      evening:
        'Closing up the supply crates for the night. My doorstep mailbox is open if you’re dropping off beans!',
      warmFriend:
        'Always a joy seeing our hillside farm thriving—your Medium Roast is practically the village staple now.',
    },
    deliveryLines: {
      favorite: 'Balanced, nutty, and smooth—Medium Roast is my absolute favorite!',
      appreciated: 'Thanks for thinking of me! I’ll brew a carafe behind the counter tomorrow.',
      alreadyGifted: 'You already stocked my counter today—save the next bag for tomorrow!',
    },
  },
};

export function createInitialRegularsState(): Record<RegularId, RegularProgressState> {
  return {
    maren: { friendship: 0, giftedToday: false },
    rowan: { friendship: 0, giftedToday: false },
    sora: { friendship: 0, giftedToday: false },
    gideon: { friendship: 0, giftedToday: false },
    tamsin: { friendship: 0, giftedToday: false },
  };
}

export function isRegularId(val: unknown): val is RegularId {
  return typeof val === 'string' && (REGULAR_IDS as readonly string[]).includes(val);
}

/**
 * Evaluates how well a roasted coffee ItemStack matches a Regular's preferences.
 * Supports BOTH live roast profiles/varietals/specialty grade AND modular Processing Methods & House Blends.
 */
export function evaluateRegularCoffeeMatch(
  regularId: RegularId,
  stack: ItemStack
): RegularCoffeeMatchResult {
  const def = REGULARS_CATALOG[regularId];
  if (!isRoastedCoffeeItem(stack.itemId) || stack.qty <= 0) {
    return {
      valid: false,
      isFavorite: false,
      matchedProcessBonus: false,
      isSpecialty: false,
      matchedReasons: [],
      payoutCoins: 0,
      reactionLine: def.deliveryLines.appreciated,
    };
  }

  const itemDef = ITEM_REGISTRY[stack.itemId];
  const profile: RoastProfile | undefined = itemDef.roastProfile;
  const varietal: VarietalId | undefined = itemDef.varietal;
  const isSpecialty = stack.quality === 'specialty';
  const isBlend = stack.itemId === 'house_blend' || Boolean(stack.blendId);

  let isFavorite = false;
  let matchedProcessBonus = false;
  const matchedReasons: string[] = [];

  switch (regularId) {
    case 'maren': {
      const isDark = profile === 'dark';
      const isBourbonMedium = varietal === 'bourbon' && profile === 'medium';
      if (isDark || isBourbonMedium) {
        isFavorite = true;
        matchedReasons.push(isBourbonMedium ? 'Favorite: Bourbon Medium' : 'Favorite: Dark Roast');
      }
      if (stack.processMethod === 'natural') {
        matchedProcessBonus = true;
        matchedReasons.push(`${formatProcessingMethod('natural')} Process Bonus`);
      }
      break;
    }

    case 'rowan': {
      if (profile === 'light') {
        isFavorite = true;
        matchedReasons.push('Favorite: Light Roast');
      }
      if (stack.processMethod === 'washed') {
        matchedProcessBonus = true;
        matchedReasons.push(`${formatProcessingMethod('washed')} Process Bonus`);
      }
      break;
    }

    case 'sora': {
      if (isBlend) {
        isFavorite = true;
        matchedReasons.push('Favorite: House Blend');
      } else if (isSpecialty && (varietal === 'bourbon' || varietal === 'geisha')) {
        isFavorite = true;
        matchedReasons.push('Favorite: Artisanal ★ Specialty');
      }
      break;
    }

    case 'gideon': {
      if (stack.barrelAged) {
        isFavorite = true;
        matchedReasons.push('Favorite: Barrel-Aged Reserve');
      } else if (isSpecialty && (varietal === 'geisha' || varietal === 'arabica')) {
        isFavorite = true;
        matchedReasons.push(
          varietal === 'geisha' ? 'Favorite: ★ Specialty Geisha' : 'Favorite: ★ Specialty Arabica'
        );
      } else if (varietal === 'geisha') {
        isFavorite = true;
        matchedReasons.push('Favorite: Highland Geisha');
      }
      if (stack.processMethod === 'anaerobic') {
        matchedProcessBonus = true;
        matchedReasons.push(`${formatProcessingMethod('anaerobic')} Process Bonus`);
      }
      break;
    }

    case 'tamsin': {
      if (profile === 'medium') {
        isFavorite = true;
        matchedReasons.push('Favorite: Medium Roast');
      }
      if (stack.processMethod === 'honey') {
        matchedProcessBonus = true;
        matchedReasons.push(`${formatProcessingMethod('honey')} Process Bonus`);
      }
      break;
    }
  }

  const grade = resolveCoffeeGrade(stack.grade, stack.quality);
  const peakRested = isRoastedPeakRested(stack.ageDays ?? 0, 'backpack', Boolean(stack.vacuumLocked));

  if (isSpecialty) {
    matchedReasons.push('★ Specialty Grade');
  } else if (grade === 'fine') {
    matchedReasons.push('Fine Grade (+15%)');
  } else if (grade === 'stale') {
    matchedReasons.push('Stale Roast (-35%)');
  }

  if (peakRested) {
    matchedReasons.push('★ Peak Rested (+15%)');
  }
  if (stack.barrelAged) {
    matchedReasons.push('Barrel-Aged (+30%)');
  }
  if (stack.exoticMicroLot) {
    matchedReasons.push('Exotic Micro-Lot (+35%)');
  }

  const basePrice = Math.max(REGULAR_BASE_DELIVERY_COINS, itemDef.sellValue);
  let mult = 1.0;
  if (isFavorite) mult *= REGULAR_FAVORITE_BONUS;
  if (matchedProcessBonus) mult *= REGULAR_PROCESS_BONUS;
  if (isSpecialty) {
    mult *= REGULAR_SPECIALTY_BONUS;
  } else {
    mult *= GRADE_VALUE_MULTIPLIER[grade];
  }
  if (peakRested) mult *= PEAK_RESTED_VALUE_BONUS;
  if (stack.barrelAged) mult *= BARREL_AGED_VALUE_BONUS;
  if (stack.exoticMicroLot) mult *= EXOTIC_MICROLOT_VALUE_BONUS;

  const payoutCoins = Math.round(basePrice * mult);

  return {
    valid: true,
    isFavorite,
    matchedProcessBonus,
    isSpecialty,
    matchedReasons,
    payoutCoins,
    reactionLine: isFavorite ? def.deliveryLines.favorite : def.deliveryLines.appreciated,
  };
}

/** Selects the contextual cozy greeting line for a Regular given clock time & friendship hearts. */
export function getRegularGreeting(
  regularId: RegularId,
  timeMinutes: number,
  friendship: number
): string {
  const def = REGULARS_CATALOG[regularId];
  if (friendship >= 3 && timeMinutes >= 10 * 60 && timeMinutes < 17 * 60) {
    return def.greetings.warmFriend;
  }
  if (timeMinutes < 11 * 60) return def.greetings.morning;
  if (timeMinutes < 17 * 60) return def.greetings.midday;
  return def.greetings.evening;
}
