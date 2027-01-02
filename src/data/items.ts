import {
  FarmUpgrades,
  ProcessingMethod,
  RoastProfile,
  RoastQuality,
  RoastedStock,
  VarietalId,
} from '../engine/worldConfig';

export type ToolItemId =
  | 'tool_pickaxe'
  | 'tool_hoe'
  | 'tool_watering_can'
  | 'tool_basket'
  | 'tool_shears';

export type CoreToolKind = 'pickaxe' | 'hoe' | 'watering_can' | 'harvest_basket' | 'shears';

export type ItemId =
  | ToolItemId
  | 'arabica_cherries'
  | 'bourbon_cherries'
  | 'geisha_cherries'
  | 'green_beans'
  | 'bourbon_green_beans'
  | 'geisha_green_beans'
  | 'roast_light'
  | 'roast_medium'
  | 'roast_dark'
  | 'bourbon_roast_light'
  | 'bourbon_roast_medium'
  | 'bourbon_roast_dark'
  | 'geisha_roast_light'
  | 'geisha_roast_medium'
  | 'geisha_roast_dark'
  | 'house_blend'
  | 'wood'
  | 'stone'
  | 'fiber'
  | 'arabica_seeds'
  | 'bourbon_seeds'
  | 'geisha_seeds'
  | 'storage_chest'
  | 'extra_drying_rack'
  | 'stone_path';

export type ItemCategory = 'tool' | 'coffee' | 'material' | 'seed' | 'placeable';
export type ItemUnit = 'kg' | 'count';
export type PlacedObjectKind = 'storage_chest' | 'extra_drying_rack' | 'stone_path';

export interface PlaceableSpec {
  kind: PlacedObjectKind;
  width: 1 | 2;
  height: 1;
  walkable: boolean;
  layer: 'entity' | 'terrain';
}

export interface ItemDefinition {
  id: ItemId;
  itemNo: string;
  name: string;
  shortName: string;
  subtitle: string;
  category: ItemCategory;
  unit: ItemUnit;
  maxStack: number;
  description: string;
  usageHint: string;
  sellValue: number;
  energyCost?: number;
  toolKind?: CoreToolKind;
  roastProfile?: RoastProfile;
  varietal?: VarietalId;
  placeable?: PlaceableSpec;
}

export interface ItemStackMeta {
  quality?: RoastQuality;
  evenlyDried?: boolean;
  processMethod?: ProcessingMethod;
  blendId?: string;
}

export interface ItemStack {
  itemId: ItemId;
  qty: number;
  quality?: RoastQuality;
  evenlyDried?: boolean;
  processMethod?: ProcessingMethod;
  blendId?: string;
}

export type InventorySlot = ItemStack | null;

export interface CraftingRecipe {
  id: 'storage_chest' | 'extra_drying_rack' | 'stone_path';
  outputItemId: ItemId;
  outputQty: number;
  name: string;
  subtitle: string;
  ingredients: Array<{ itemId: ItemId; qty: number }>;
}

export const CORE_TOOL_ITEM_IDS: readonly ToolItemId[] = [
  'tool_pickaxe',
  'tool_hoe',
  'tool_watering_can',
  'tool_basket',
  'tool_shears',
] as const;

export const ITEM_REGISTRY: Record<ItemId, ItemDefinition> = {
  tool_pickaxe: {
    id: 'tool_pickaxe',
    itemNo: '00a',
    name: 'Field Pickaxe',
    shortName: 'Pickaxe',
    subtitle: 'Farm Tool · -4 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Forged iron highland pickaxe balanced for breaking mossy granite boulders.',
    usageHint: 'Strike boulders to clear planting plots and gather +2 Field Stone.',
    sellValue: 0,
    energyCost: 4,
    toolKind: 'pickaxe',
  },
  tool_hoe: {
    id: 'tool_hoe',
    itemNo: '00b',
    name: 'Garden Hoe',
    shortName: 'Hoe',
    subtitle: 'Farm Tool · -3 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Broad-blade cedar-handled hoe for turning open hillside turf into coffee beds.',
    usageHint: 'Till clear meadow soil before planting Arabica, Bourbon, or Geisha seeds.',
    sellValue: 0,
    energyCost: 3,
    toolKind: 'hoe',
  },
  tool_watering_can: {
    id: 'tool_watering_can',
    itemNo: '00c',
    name: 'Watering Can',
    shortName: 'Water Can',
    subtitle: 'Farm Tool · -2 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Spouted homestead watering can; refills freely along the western stream.',
    usageHint: 'Water tilled beds daily so saplings grow. Upgrade to Copper for 1×3 rows.',
    sellValue: 0,
    energyCost: 2,
    toolKind: 'watering_can',
  },
  tool_basket: {
    id: 'tool_basket',
    itemNo: '00d',
    name: 'Harvest Basket',
    shortName: 'Basket',
    subtitle: 'Farm Tool · 0 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Hand-woven willow picking basket lined to bruise-free cradle ripe coffee cherries.',
    usageHint: 'Pick ripe Stage 3 coffee bushes (+2 kg cherries); bushes regrow perennially.',
    sellValue: 0,
    energyCost: 0,
    toolKind: 'harvest_basket',
  },
  tool_shears: {
    id: 'tool_shears',
    itemNo: '00e',
    name: 'Pruning Shears',
    shortName: 'Shears',
    subtitle: 'Farm Tool · -3 Energy',
    category: 'tool',
    unit: 'count',
    maxStack: 1,
    description: 'Sharp orchard clippers built for trimming wild weeds and chopping fallen logs.',
    usageHint: 'Clear weeds (+2 Fiber) and fallen timber (+4 Wood) to open planting space.',
    sellValue: 0,
    energyCost: 3,
    toolKind: 'shears',
  },
  arabica_cherries: {
    id: 'arabica_cherries',
    itemNo: '01',
    name: 'Arabica Cherries',
    shortName: 'Arabica',
    subtitle: 'Fresh Harvest',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Sweet ruby highland cherries freshly picked from Arabica bushes.',
    usageHint: 'Load onto a Drying Rack to cure into Green Beans.',
    sellValue: 18,
    varietal: 'arabica',
  },
  bourbon_cherries: {
    id: 'bourbon_cherries',
    itemNo: '02',
    name: 'Yellow Bourbon Cherries',
    shortName: 'Bourbon',
    subtitle: 'Specialty Harvest',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Honeyed golden coffee cherries prized by specialty city roasters.',
    usageHint: 'Cure on a Drying Rack for 1.6× higher café contract payouts.',
    sellValue: 28,
    varietal: 'bourbon',
  },
  geisha_cherries: {
    id: 'geisha_cherries',
    itemNo: '03',
    name: 'Geisha Cherries',
    shortName: 'Geisha',
    subtitle: 'Ultra-Premium Harvest',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Rare pale-blush pearl cherries bursting with bergamot and jasmine.',
    usageHint: 'Cure on a Drying Rack for 2.2× ultra-premium café payouts.',
    sellValue: 40,
    varietal: 'geisha',
  },
  green_beans: {
    id: 'green_beans',
    itemNo: '04',
    name: 'Arabica Green Beans',
    shortName: 'Green Beans',
    subtitle: 'Sun-Cured',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Sun-dried parchment coffee beans ready for the Drum Roaster.',
    usageHint: 'Roast at the Drum Roaster (2 kg minimum) to Light, Medium, or Dark.',
    sellValue: 24,
    varietal: 'arabica',
  },
  bourbon_green_beans: {
    id: 'bourbon_green_beans',
    itemNo: '05',
    name: 'Bourbon Green Beans',
    shortName: 'Bourbon Green',
    subtitle: 'Specialty Sun-Cured',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Golden cured Yellow Bourbon beans bursting with caramel aroma.',
    usageHint: 'Roast at the Drum Roaster for premium specialty café orders.',
    sellValue: 38,
    varietal: 'bourbon',
  },
  geisha_green_beans: {
    id: 'geisha_green_beans',
    itemNo: '06',
    name: 'Geisha Green Beans',
    shortName: 'Geisha Green',
    subtitle: 'Pearl Sun-Cured',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Delicate pearl-washed Highland Geisha parchment beans.',
    usageHint: 'Roast in the Drum Roaster sweet-spot for massive Tier 2+ payouts.',
    sellValue: 54,
    varietal: 'geisha',
  },
  roast_light: {
    id: 'roast_light',
    itemNo: '07',
    name: 'Light Roast Coffee',
    shortName: 'Light Roast',
    subtitle: 'Arabica · Floral & Bright',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Bright citrus and jasmine notes roasted to first crack.',
    usageHint: 'Brew at Cabin (+45 Energy & +25% Speed) or deliver to City Cafés.',
    sellValue: 35,
    roastProfile: 'light',
    varietal: 'arabica',
  },
  roast_medium: {
    id: 'roast_medium',
    itemNo: '08',
    name: 'Medium Roast Coffee',
    shortName: 'Medium Roast',
    subtitle: 'Arabica · Balanced & Sweet',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Toasted hazelnut and brown sugar sweetness with velvety body.',
    usageHint: 'Brew at Cabin (+45 Energy & +25% Speed) or deliver to City Cafés.',
    sellValue: 40,
    roastProfile: 'medium',
    varietal: 'arabica',
  },
  roast_dark: {
    id: 'roast_dark',
    itemNo: '09',
    name: 'Dark Roast Coffee',
    shortName: 'Dark Roast',
    subtitle: 'Arabica · Rich & Smoky',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Deep bittersweet cocoa finish built for espresso bars.',
    usageHint: 'Brew at Cabin (+45 Energy & +25% Speed) or deliver to City Cafés.',
    sellValue: 45,
    roastProfile: 'dark',
    varietal: 'arabica',
  },
  bourbon_roast_light: {
    id: 'bourbon_roast_light',
    itemNo: '10',
    name: 'Bourbon Light Roast',
    shortName: 'Bourbon L',
    subtitle: 'Yellow Bourbon · Apricot',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Delicate stone-fruit and honey aroma from single-estate Bourbon.',
    usageHint: 'Fulfills Bourbon orders (1.6×) or adds +40% bonus on standard orders.',
    sellValue: 56,
    roastProfile: 'light',
    varietal: 'bourbon',
  },
  bourbon_roast_medium: {
    id: 'bourbon_roast_medium',
    itemNo: '11',
    name: 'Bourbon Medium Roast',
    shortName: 'Bourbon M',
    subtitle: 'Yellow Bourbon · Caramel',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Silky milk-chocolate and golden caramel roast of rare clarity.',
    usageHint: 'Brew at Cabin or deliver to City Cafés for specialty bonuses.',
    sellValue: 64,
    roastProfile: 'medium',
    varietal: 'bourbon',
  },
  bourbon_roast_dark: {
    id: 'bourbon_roast_dark',
    itemNo: '12',
    name: 'Bourbon Dark Roast',
    shortName: 'Bourbon D',
    subtitle: 'Yellow Bourbon · Molasses',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Opulent dark-chocolate espresso roast with syrupy crema.',
    usageHint: 'Brew at Cabin or deliver to City Cafés for specialty bonuses.',
    sellValue: 72,
    roastProfile: 'dark',
    varietal: 'bourbon',
  },
  geisha_roast_light: {
    id: 'geisha_roast_light',
    itemNo: '13',
    name: 'Geisha Light Roast',
    shortName: 'Geisha L',
    subtitle: 'Highland Geisha · Jasmine Tea',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Luminous bergamot, white peach, and floral perfume prized by master baristas.',
    usageHint: 'Fulfills Geisha contracts (2.2×) for massive coins & Reputation.',
    sellValue: 77,
    roastProfile: 'light',
    varietal: 'geisha',
  },
  geisha_roast_medium: {
    id: 'geisha_roast_medium',
    itemNo: '14',
    name: 'Geisha Medium Roast',
    shortName: 'Geisha M',
    subtitle: 'Highland Geisha · Honey Blossom',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Velvety mandarin honey and toasted almond clarity.',
    usageHint: 'Fulfills Geisha contracts (2.2×) for massive coins & Reputation.',
    sellValue: 88,
    roastProfile: 'medium',
    varietal: 'geisha',
  },
  geisha_roast_dark: {
    id: 'geisha_roast_dark',
    itemNo: '15',
    name: 'Geisha Dark Roast',
    shortName: 'Geisha D',
    subtitle: 'Highland Geisha · Velvety Cocoa',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description: 'Lush dark cherry and silky cacao finish from ultra-rare beans.',
    usageHint: 'Fulfills Geisha contracts (2.2×) for massive coins & Reputation.',
    sellValue: 99,
    roastProfile: 'dark',
    varietal: 'geisha',
  },
  house_blend: {
    id: 'house_blend',
    itemNo: '15b',
    name: 'Highland House Blend',
    shortName: 'House Blend',
    subtitle: 'Signature Artisanal Blend',
    category: 'coffee',
    unit: 'kg',
    maxStack: 99,
    description:
      'Balanced signature blend marrying bright highland acidity with caramelized sweetness.',
    usageHint: 'Craft from any 2 kg Roasted Coffee · Sora’s favorite village delivery!',
    sellValue: 54,
    roastProfile: 'medium',
    varietal: 'arabica',
  },
  wood: {
    id: 'wood',
    itemNo: '16',
    name: 'Highland Timber',
    shortName: 'Wood',
    subtitle: 'Crafting Material',
    category: 'material',
    unit: 'count',
    maxStack: 99,
    description: 'Seasoned cedar logs gathered by clearing fallen timber with Shears.',
    usageHint: 'Craft Storage Chests (12 Wood) and Extra Drying Racks (10 Wood).',
    sellValue: 5,
  },
  stone: {
    id: 'stone',
    itemNo: '17',
    name: 'Field Stone',
    shortName: 'Stone',
    subtitle: 'Crafting Material',
    category: 'material',
    unit: 'count',
    maxStack: 99,
    description: 'Sturdy mossy granite chipped from clearing hillside boulders.',
    usageHint: 'Craft Extra Drying Racks (6 Stone) and Stone Paths (4 Stone).',
    sellValue: 6,
  },
  fiber: {
    id: 'fiber',
    itemNo: '18',
    name: 'Wild Grass Fiber',
    shortName: 'Fiber',
    subtitle: 'Foraged Material',
    category: 'material',
    unit: 'count',
    maxStack: 99,
    description: 'Pliable meadow reeds bundled while trimming overgrown weeds.',
    usageHint: 'Useful natural farm resource kept neatly stacked in your pack.',
    sellValue: 3,
  },
  arabica_seeds: {
    id: 'arabica_seeds',
    itemNo: '19',
    name: 'Arabica Seeds',
    shortName: 'Arabica',
    subtitle: 'Coffee Seed Packet',
    category: 'seed',
    unit: 'count',
    maxStack: 99,
    description: 'Starter highland coffee saplings; 6 watered days to red cherries.',
    usageHint: 'Select Tool 5 (Seeds) and click tilled soil to plant.',
    sellValue: 5,
    varietal: 'arabica',
  },
  bourbon_seeds: {
    id: 'bourbon_seeds',
    itemNo: '20',
    name: 'Yellow Bourbon Seeds',
    shortName: '★ Bourbon',
    subtitle: 'Specialty Seed Packet',
    category: 'seed',
    unit: 'count',
    maxStack: 99,
    description: 'Rare golden varietal; 9 watered days to 1.6× value cherries.',
    usageHint: 'Press Q to toggle Seed Tool to Bourbon, then click tilled soil.',
    sellValue: 9,
    varietal: 'bourbon',
  },
  geisha_seeds: {
    id: 'geisha_seeds',
    itemNo: '21',
    name: 'Geisha Seeds',
    shortName: '✦ Geisha',
    subtitle: 'Tier 2 Ultra-Premium Seeds',
    category: 'seed',
    unit: 'count',
    maxStack: 99,
    description: 'Ultra-premium high-altitude varietal; 12 watered days (5d regrow) to 2.2× pearl cherries.',
    usageHint: 'Press Q to switch Seed Tool to Geisha, then plant on tilled soil.',
    sellValue: 15,
    varietal: 'geisha',
  },
  storage_chest: {
    id: 'storage_chest',
    itemNo: '22',
    name: 'Storage Chest',
    shortName: 'Chest',
    subtitle: 'Placeable · 1×1 Tile',
    category: 'placeable',
    unit: 'count',
    maxStack: 20,
    description: 'Hand-built cedar storage trunk holding 16 extra inventory stacks.',
    usageHint: 'Click to enter Placement Mode, then place on open farm ground.',
    sellValue: 30,
    placeable: {
      kind: 'storage_chest',
      width: 1,
      height: 1,
      walkable: false,
      layer: 'entity',
    },
  },
  extra_drying_rack: {
    id: 'extra_drying_rack',
    itemNo: '23',
    name: 'Extra Drying Rack',
    shortName: 'Drying Rack',
    subtitle: 'Placeable · 2×1 Tiles',
    category: 'placeable',
    unit: 'count',
    maxStack: 10,
    description: 'Additional 2×1 sun-drying table with independent curing timer.',
    usageHint: 'Click to enter Placement Mode and expand your sun-drying capacity.',
    sellValue: 45,
    placeable: {
      kind: 'extra_drying_rack',
      width: 2,
      height: 1,
      walkable: false,
      layer: 'entity',
    },
  },
  stone_path: {
    id: 'stone_path',
    itemNo: '24',
    name: 'Stone Path',
    shortName: 'Stone Path',
    subtitle: 'Placeable · 1×1 Walkable',
    category: 'placeable',
    unit: 'count',
    maxStack: 99,
    description: 'Hand-laid mossy highland flagstones for custom farm walkways.',
    usageHint: 'Click to enter Placement Mode; place multiple walkable tiles.',
    sellValue: 4,
    placeable: {
      kind: 'stone_path',
      width: 1,
      height: 1,
      walkable: true,
      layer: 'terrain',
    },
  },
};

export const CRAFTING_RECIPES: readonly CraftingRecipe[] = [
  {
    id: 'storage_chest',
    outputItemId: 'storage_chest',
    outputQty: 1,
    name: 'Storage Chest',
    subtitle: 'Stores 16 extra stacks · 1×1 tile',
    ingredients: [{ itemId: 'wood', qty: 12 }],
  },
  {
    id: 'extra_drying_rack',
    outputItemId: 'extra_drying_rack',
    outputQty: 1,
    name: 'Extra Drying Rack',
    subtitle: 'Placeable 2×1 independent rack',
    ingredients: [
      { itemId: 'wood', qty: 10 },
      { itemId: 'stone', qty: 6 },
    ],
  },
  {
    id: 'stone_path',
    outputItemId: 'stone_path',
    outputQty: 4,
    name: 'Stone Path (×4)',
    subtitle: 'Walkable custom ground tile',
    ingredients: [{ itemId: 'stone', qty: 4 }],
  },
] as const;

export const ROASTED_ITEM_IDS: readonly ItemId[] = [
  'roast_light',
  'roast_medium',
  'roast_dark',
  'bourbon_roast_light',
  'bourbon_roast_medium',
  'bourbon_roast_dark',
  'geisha_roast_light',
  'geisha_roast_medium',
  'geisha_roast_dark',
  'house_blend',
] as const;

export function isRoastedCoffeeItem(itemId: ItemId | null | undefined): boolean {
  return Boolean(itemId && ROASTED_ITEM_IDS.includes(itemId));
}

export function isValidProcessingMethod(val: unknown): val is ProcessingMethod {
  return val === 'natural' || val === 'washed' || val === 'honey';
}

export function isItemId(val: unknown): val is ItemId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(ITEM_REGISTRY, val);
}

export function isToolItem(itemId: ItemId | null | undefined): itemId is ToolItemId {
  return Boolean(itemId && ITEM_REGISTRY[itemId]?.category === 'tool');
}

export function getToolKindForItem(itemId: ItemId | null | undefined): CoreToolKind | null {
  if (!itemId) return null;
  return ITEM_REGISTRY[itemId]?.toolKind ?? null;
}

export function isSeedItem(itemId: ItemId | null | undefined): boolean {
  return Boolean(itemId && ITEM_REGISTRY[itemId]?.category === 'seed');
}

export function getVarietalForSeedItem(itemId: ItemId | null | undefined): VarietalId | null {
  if (!itemId || !isSeedItem(itemId)) return null;
  return ITEM_REGISTRY[itemId]?.varietal ?? null;
}

export function isPlaceableItem(itemId: ItemId | null | undefined): boolean {
  return Boolean(itemId && ITEM_REGISTRY[itemId]?.placeable);
}

export function getCherryItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'bourbon_cherries';
  if (varietal === 'geisha') return 'geisha_cherries';
  return 'arabica_cherries';
}

export function getGreenBeansItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'bourbon_green_beans';
  if (varietal === 'geisha') return 'geisha_green_beans';
  return 'green_beans';
}

export function getSeedItemId(varietal: VarietalId): ItemId {
  if (varietal === 'bourbon') return 'bourbon_seeds';
  if (varietal === 'geisha') return 'geisha_seeds';
  return 'arabica_seeds';
}

export function getRoastedItemId(varietal: VarietalId, profile: RoastProfile): ItemId {
  if (varietal === 'bourbon') {
    if (profile === 'light') return 'bourbon_roast_light';
    if (profile === 'medium') return 'bourbon_roast_medium';
    return 'bourbon_roast_dark';
  }
  if (varietal === 'geisha') {
    if (profile === 'light') return 'geisha_roast_light';
    if (profile === 'medium') return 'geisha_roast_medium';
    return 'geisha_roast_dark';
  }
  if (profile === 'light') return 'roast_light';
  if (profile === 'medium') return 'roast_medium';
  return 'roast_dark';
}

export function formatItemQty(itemId: ItemId, qty: number): string {
  const def = ITEM_REGISTRY[itemId];
  return def.unit === 'kg' ? `${qty} kg` : `${qty}`;
}

function normQuality(q?: RoastQuality): RoastQuality {
  return q === 'specialty' ? 'specialty' : 'standard';
}

function sameStackMeta(a: ItemStackMeta | ItemStack, b?: ItemStackMeta): boolean {
  const qa = normQuality(a.quality);
  const qb = normQuality(b?.quality);
  const ea = Boolean(a.evenlyDried);
  const eb = Boolean(b?.evenlyDried);
  const pa = a.processMethod ?? '';
  const pb = b?.processMethod ?? '';
  const ba = a.blendId ?? '';
  const bb = b?.blendId ?? '';
  return qa === qb && ea === eb && pa === pb && ba === bb;
}

function matchesMetaFilter(slot: ItemStack, filter?: ItemStackMeta): boolean {
  if (!filter) return true;
  if (filter.quality !== undefined && normQuality(slot.quality) !== normQuality(filter.quality)) {
    return false;
  }
  if (filter.evenlyDried !== undefined && Boolean(slot.evenlyDried) !== Boolean(filter.evenlyDried)) {
    return false;
  }
  if (filter.processMethod !== undefined && slot.processMethod !== filter.processMethod) {
    return false;
  }
  if (filter.blendId !== undefined && slot.blendId !== filter.blendId) {
    return false;
  }
  return true;
}

function buildStack(itemId: ItemId, qty: number, meta?: ItemStackMeta): ItemStack {
  const stack: ItemStack = { itemId, qty };
  if (meta?.quality === 'specialty') stack.quality = 'specialty';
  if (meta?.evenlyDried) stack.evenlyDried = true;
  if (meta?.processMethod && isValidProcessingMethod(meta.processMethod)) {
    stack.processMethod = meta.processMethod;
  }
  if (meta?.blendId && meta.blendId.trim().length > 0) {
    stack.blendId = meta.blendId.trim();
  }
  return stack;
}

export function createEmptySlots(capacity: number): InventorySlot[] {
  return Array.from({ length: capacity }, () => null);
}

export function resizeSlots(slots: InventorySlot[], targetCapacity: number): InventorySlot[] {
  const next = slots.slice(0, targetCapacity).map((s) => (s ? { ...s } : null));
  while (next.length < targetCapacity) {
    next.push(null);
  }
  return next;
}

export function getSlotItemCount(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  metaFilter?: ItemStackMeta
): number {
  let total = 0;
  for (const slot of slots) {
    if (slot && slot.itemId === itemId && matchesMetaFilter(slot, metaFilter)) {
      total += slot.qty;
    }
  }
  return total;
}

export function getUsedSlotCount(slots: readonly InventorySlot[]): number {
  let used = 0;
  for (const slot of slots) {
    if (slot && slot.qty > 0) used++;
  }
  return used;
}

export function canFitItemInSlots(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  qty: number,
  meta?: ItemStackMeta
): boolean {
  if (qty <= 0) return true;
  const maxStack = ITEM_REGISTRY[itemId].maxStack;
  let remaining = qty;
  for (const slot of slots) {
    if (slot && slot.itemId === itemId && sameStackMeta(slot, meta) && slot.qty < maxStack) {
      remaining -= maxStack - slot.qty;
      if (remaining <= 0) return true;
    }
  }
  for (const slot of slots) {
    if (!slot) {
      remaining -= maxStack;
      if (remaining <= 0) return true;
    }
  }
  return false;
}

export function addItemToSlots(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  qty: number,
  meta?: ItemStackMeta
): { slots: InventorySlot[]; added: number; overflow: number } {
  if (qty <= 0) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), added: 0, overflow: 0 };
  }
  const maxStack = ITEM_REGISTRY[itemId].maxStack;
  const next = slots.map((s) => (s ? { ...s } : null));
  let remaining = qty;

  // Fill existing matching stacks first (exact same itemId + quality + evenlyDried)
  for (let i = 0; i < next.length && remaining > 0; i++) {
    const cur = next[i];
    if (cur && cur.itemId === itemId && sameStackMeta(cur, meta) && cur.qty < maxStack) {
      const take = Math.min(remaining, maxStack - cur.qty);
      cur.qty += take;
      remaining -= take;
    }
  }

  // Place remainder into empty slots
  for (let i = 0; i < next.length && remaining > 0; i++) {
    if (next[i] === null) {
      const take = Math.min(remaining, maxStack);
      next[i] = buildStack(itemId, take, meta);
      remaining -= take;
    }
  }

  return {
    slots: next,
    added: qty - remaining,
    overflow: remaining,
  };
}

export function removeItemFromSlots(
  slots: readonly InventorySlot[],
  itemId: ItemId,
  qty: number,
  metaFilter?: ItemStackMeta
): { slots: InventorySlot[]; ok: boolean } {
  if (qty <= 0) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: true };
  }
  if (getSlotItemCount(slots, itemId, metaFilter) < qty) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false };
  }

  const next = slots.map((s) => (s ? { ...s } : null));
  let remaining = qty;

  // When removing without a quality filter, drain standard stacks first so specialty stacks are preserved!
  const passes: Array<(s: ItemStack) => boolean> = metaFilter
    ? [(s) => matchesMetaFilter(s, metaFilter)]
    : [
        (s) => normQuality(s.quality) === 'standard' && !s.evenlyDried,
        () => true,
      ];

  for (const predicate of passes) {
    for (let i = next.length - 1; i >= 0 && remaining > 0; i--) {
      const cur = next[i];
      if (cur && cur.itemId === itemId && predicate(cur)) {
        const take = Math.min(remaining, cur.qty);
        cur.qty -= take;
        remaining -= take;
        if (cur.qty <= 0) {
          next[i] = null;
        }
      }
    }
  }

  return { slots: next, ok: true };
}

const CATEGORY_SORT_ORDER: Record<ItemCategory, number> = {
  tool: 0,
  seed: 1,
  coffee: 2,
  material: 3,
  placeable: 4,
};

export interface SortSlotsOptions {
  /** Number of leading slots to leave untouched (e.g. 10 to protect Row 1 Hotbar). */
  protectedPrefixCount?: number;
}

/**
 * Groups items by category, registry order, and quality/curing tags; merges matching stacks.
 * Optionally protects leading hotbar slots (`protectedPrefixCount`) so curated tool loadouts never scramble.
 */
export function sortItemSlots(
  slots: readonly InventorySlot[],
  options?: SortSlotsOptions
): InventorySlot[] {
  const prefixCount = Math.max(
    0,
    Math.min(slots.length, Math.floor(options?.protectedPrefixCount ?? 0))
  );
  const protectedPrefix = slots.slice(0, prefixCount).map((s) => (s ? { ...s } : null));
  const sortableSlice = slots.slice(prefixCount);

  interface GroupEntry {
    itemId: ItemId;
    meta: ItemStackMeta;
    qty: number;
  }
  const groups = new Map<string, GroupEntry>();
  for (const slot of sortableSlice) {
    if (slot && slot.qty > 0) {
      const q = normQuality(slot.quality);
      const ed = Boolean(slot.evenlyDried);
      const pm = slot.processMethod ?? '';
      const bi = slot.blendId ?? '';
      const key = `${slot.itemId}|${q}|${ed ? '1' : '0'}|${pm}|${bi}`;
      const existing = groups.get(key);
      if (existing) {
        existing.qty += slot.qty;
      } else {
        groups.set(key, {
          itemId: slot.itemId,
          meta: {
            quality: q === 'specialty' ? 'specialty' : undefined,
            evenlyDried: ed ? true : undefined,
            processMethod: slot.processMethod,
            blendId: slot.blendId,
          },
          qty: slot.qty,
        });
      }
    }
  }

  const sortedEntries = Array.from(groups.values()).sort((a, b) => {
    const da = ITEM_REGISTRY[a.itemId];
    const db = ITEM_REGISTRY[b.itemId];
    const catDiff = CATEGORY_SORT_ORDER[da.category] - CATEGORY_SORT_ORDER[db.category];
    if (catDiff !== 0) return catDiff;
    const noDiff = da.itemNo.localeCompare(db.itemNo);
    if (noDiff !== 0) return noDiff;
    const qa = a.meta.quality === 'specialty' ? 1 : 0;
    const qb = b.meta.quality === 'specialty' ? 1 : 0;
    if (qa !== qb) return qb - qa;
    const ea = a.meta.evenlyDried ? 1 : 0;
    const eb = b.meta.evenlyDried ? 1 : 0;
    return eb - ea;
  });

  const sortedTail = createEmptySlots(sortableSlice.length);
  let cursor = 0;
  for (const entry of sortedEntries) {
    let qty = entry.qty;
    const maxStack = ITEM_REGISTRY[entry.itemId].maxStack;
    while (qty > 0 && cursor < sortedTail.length) {
      const chunk = Math.min(qty, maxStack);
      sortedTail[cursor++] = buildStack(entry.itemId, chunk, entry.meta);
      qty -= chunk;
    }
  }
  return [...protectedPrefix, ...sortedTail];
}

/**
 * Swaps two inventory slots, or merges matching stacks up to maxStack when identical.
 */
export function swapOrMergeSlots(
  slots: readonly InventorySlot[],
  fromIndex: number,
  toIndex: number
): InventorySlot[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= slots.length ||
    toIndex >= slots.length
  ) {
    return slots.map((s) => (s ? { ...s } : null));
  }
  const next = slots.map((s) => (s ? { ...s } : null));
  const a = next[fromIndex];
  const b = next[toIndex];

  if (a && b && a.itemId === b.itemId && sameStackMeta(a, b)) {
    const maxStack = ITEM_REGISTRY[a.itemId].maxStack;
    if (b.qty < maxStack) {
      const move = Math.min(a.qty, maxStack - b.qty);
      b.qty += move;
      a.qty -= move;
      if (a.qty <= 0) next[fromIndex] = null;
      return next;
    }
  }

  next[fromIndex] = b;
  next[toIndex] = a;
  return next;
}

/**
 * Splits a multi-unit stack into two halves, placing the split half into the first open slot
 * (or into an explicit target slot index if empty). Returns ok=false if stack cannot split.
 */
export function splitSlotStack(
  slots: readonly InventorySlot[],
  sourceIndex: number,
  targetIndex?: number
): { slots: InventorySlot[]; ok: boolean; splitSlotIndex: number } {
  if (sourceIndex < 0 || sourceIndex >= slots.length) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false, splitSlotIndex: -1 };
  }
  const source = slots[sourceIndex];
  if (!source || source.qty < 2 || isToolItem(source.itemId)) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false, splitSlotIndex: -1 };
  }

  const destIdx =
    targetIndex !== undefined &&
    targetIndex >= 0 &&
    targetIndex < slots.length &&
    slots[targetIndex] === null
      ? targetIndex
      : slots.findIndex((s) => s === null);

  if (destIdx < 0) {
    return { slots: slots.map((s) => (s ? { ...s } : null)), ok: false, splitSlotIndex: -1 };
  }

  const takeQty = Math.floor(source.qty / 2);
  const remainQty = source.qty - takeQty;
  const next = slots.map((s) => (s ? { ...s } : null));
  const meta: ItemStackMeta = {
    quality: source.quality,
    evenlyDried: source.evenlyDried,
    processMethod: source.processMethod,
    blendId: source.blendId,
  };
  next[sourceIndex] = buildStack(source.itemId, remainQty, meta);
  next[destIdx] = buildStack(source.itemId, takeQty, meta);
  return { slots: next, ok: true, splitSlotIndex: destIdx };
}

/**
 * Guarantees all 5 core farm tools exist once in a player's unified backpack.
 * Used for save migration (v1 -> v2) and sanity repair on load.
 */
export function ensureCoreToolsInSlots(
  slots: readonly InventorySlot[],
  minCapacity: number
): InventorySlot[] {
  const missingTools = CORE_TOOL_ITEM_IDS.filter(
    (toolId) => !slots.some((s) => s?.itemId === toolId)
  );
  if (missingTools.length === 0) {
    return resizeSlots(
      slots.map((s) => (s ? { ...s } : null)),
      Math.max(minCapacity, slots.length)
    );
  }

  // Place missing tools at the front of Row 1 and preserve all existing non-tool stacks behind them
  const existingStacks = slots.filter((s): s is ItemStack => s !== null && s.qty > 0).map((s) => ({ ...s }));
  const targetLen = Math.max(minCapacity, existingStacks.length + missingTools.length);
  const roundedLen = targetLen <= 10 ? 10 : Math.ceil(targetLen / 10) * 10;
  const next = createEmptySlots(roundedLen);
  let idx = 0;

  // Put all 5 tools in clean starter order first if none were present, else append missing ones cleanly
  const hadAnyTool = missingTools.length < CORE_TOOL_ITEM_IDS.length;
  if (!hadAnyTool) {
    for (const toolId of CORE_TOOL_ITEM_IDS) {
      next[idx++] = { itemId: toolId, qty: 1 };
    }
    for (const st of existingStacks) {
      if (idx < next.length) next[idx++] = st;
    }
    return next;
  }

  // Preserve existing slots verbatim and drop missing tools into first open slots
  for (let i = 0; i < slots.length && i < next.length; i++) {
    next[i] = slots[i] ? { ...slots[i]! } : null;
  }
  for (const toolId of missingTools) {
    const emptyIdx = next.findIndex((s) => s === null);
    if (emptyIdx >= 0) {
      next[emptyIdx] = { itemId: toolId, qty: 1 };
    }
  }
  return next;
}

/**
 * Transfers an entire stack (or partial qty) from `fromSlots[fromIndex]` into `toSlots`,
 * preserving quality and evenlyDried metadata cleanly.
 * By default (`allowTools = false`), core farm tools cannot be moved into external chests.
 */
export function transferSlotItem(
  fromSlots: readonly InventorySlot[],
  toSlots: readonly InventorySlot[],
  fromIndex: number,
  requestedQty?: number,
  options?: { allowTools?: boolean }
): { fromSlots: InventorySlot[]; toSlots: InventorySlot[]; moved: number } {
  const source = fromSlots[fromIndex];
  if (!source || source.qty <= 0) {
    return {
      fromSlots: fromSlots.map((s) => (s ? { ...s } : null)),
      toSlots: toSlots.map((s) => (s ? { ...s } : null)),
      moved: 0,
    };
  }
  if (!options?.allowTools && isToolItem(source.itemId)) {
    return {
      fromSlots: fromSlots.map((s) => (s ? { ...s } : null)),
      toSlots: toSlots.map((s) => (s ? { ...s } : null)),
      moved: 0,
    };
  }
  const meta: ItemStackMeta = {
    quality: source.quality,
    evenlyDried: source.evenlyDried,
    processMethod: source.processMethod,
    blendId: source.blendId,
  };
  const want = Math.max(1, Math.min(source.qty, requestedQty ?? source.qty));
  const addRes = addItemToSlots(toSlots, source.itemId, want, meta);
  if (addRes.added <= 0) {
    return {
      fromSlots: fromSlots.map((s) => (s ? { ...s } : null)),
      toSlots: toSlots.map((s) => (s ? { ...s } : null)),
      moved: 0,
    };
  }

  const nextFrom = fromSlots.map((s) => (s ? { ...s } : null));
  const left = source.qty - addRes.added;
  nextFrom[fromIndex] = left > 0 ? buildStack(source.itemId, left, meta) : null;

  return {
    fromSlots: nextFrom,
    toSlots: addRes.slots,
    moved: addRes.added,
  };
}

/**
 * Derived inventory summary computed from single-source-of-truth `backpackSlots`.
 */
export interface DerivedInventorySummary {
  arabicaSeeds: number;
  bourbonSeeds: number;
  geishaSeeds: number;
  cherriesKg: number;
  bourbonCherriesKg: number;
  geishaCherriesKg: number;
  greenBeansKg: number;
  bourbonGreenBeansKg: number;
  geishaGreenBeansKg: number;
  evenlyDriedGreen: Record<VarietalId, number>;
  roasted: RoastedStock;
  bourbonRoasted: RoastedStock;
  geishaRoasted: RoastedStock;
  specialtyRoasted: Record<VarietalId, RoastedStock>;
  wood: number;
  stone: number;
  fiber: number;
  upgrades: FarmUpgrades;
}

export function deriveInventoryFromSlots(
  slots: readonly InventorySlot[],
  upgrades: FarmUpgrades
): DerivedInventorySummary {
  const specFilter: ItemStackMeta = { quality: 'specialty' };
  const evenFilter: ItemStackMeta = { evenlyDried: true };

  return {
    arabicaSeeds: getSlotItemCount(slots, 'arabica_seeds'),
    bourbonSeeds: getSlotItemCount(slots, 'bourbon_seeds'),
    geishaSeeds: getSlotItemCount(slots, 'geisha_seeds'),
    cherriesKg: getSlotItemCount(slots, 'arabica_cherries'),
    bourbonCherriesKg: getSlotItemCount(slots, 'bourbon_cherries'),
    geishaCherriesKg: getSlotItemCount(slots, 'geisha_cherries'),
    greenBeansKg: getSlotItemCount(slots, 'green_beans'),
    bourbonGreenBeansKg: getSlotItemCount(slots, 'bourbon_green_beans'),
    geishaGreenBeansKg: getSlotItemCount(slots, 'geisha_green_beans'),
    evenlyDriedGreen: {
      arabica: getSlotItemCount(slots, 'green_beans', evenFilter),
      bourbon: getSlotItemCount(slots, 'bourbon_green_beans', evenFilter),
      geisha: getSlotItemCount(slots, 'geisha_green_beans', evenFilter),
    },
    roasted: {
      light: getSlotItemCount(slots, 'roast_light'),
      medium: getSlotItemCount(slots, 'roast_medium'),
      dark: getSlotItemCount(slots, 'roast_dark'),
    },
    bourbonRoasted: {
      light: getSlotItemCount(slots, 'bourbon_roast_light'),
      medium: getSlotItemCount(slots, 'bourbon_roast_medium'),
      dark: getSlotItemCount(slots, 'bourbon_roast_dark'),
    },
    geishaRoasted: {
      light: getSlotItemCount(slots, 'geisha_roast_light'),
      medium: getSlotItemCount(slots, 'geisha_roast_medium'),
      dark: getSlotItemCount(slots, 'geisha_roast_dark'),
    },
    specialtyRoasted: {
      arabica: {
        light: getSlotItemCount(slots, 'roast_light', specFilter),
        medium: getSlotItemCount(slots, 'roast_medium', specFilter),
        dark: getSlotItemCount(slots, 'roast_dark', specFilter),
      },
      bourbon: {
        light: getSlotItemCount(slots, 'bourbon_roast_light', specFilter),
        medium: getSlotItemCount(slots, 'bourbon_roast_medium', specFilter),
        dark: getSlotItemCount(slots, 'bourbon_roast_dark', specFilter),
      },
      geisha: {
        light: getSlotItemCount(slots, 'geisha_roast_light', specFilter),
        medium: getSlotItemCount(slots, 'geisha_roast_medium', specFilter),
        dark: getSlotItemCount(slots, 'geisha_roast_dark', specFilter),
      },
    },
    wood: getSlotItemCount(slots, 'wood'),
    stone: getSlotItemCount(slots, 'stone'),
    fiber: getSlotItemCount(slots, 'fiber'),
    upgrades: { ...upgrades },
  };
}
