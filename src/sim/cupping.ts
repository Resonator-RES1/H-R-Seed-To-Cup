/**
 * Pure Headless Cupping & Blending Table Engine (Phase 8A-2).
 * Zero PixiJS, React, or DOM imports.
 *
 * Guardrail #2 (House Blend Grade Integrity):
 * Computes `house_blend` grade strictly from the weighted average numeric score of its
 * component lots (`specialty=3, fine=2, standard=1, stale=0`, with `-1` penalty for
 * `overFermented` floored at `0`), using floor quantization so `Stale` or `Over-Fermented`
 * inputs can NEVER be laundered into `★ Specialty` blends!
 */

import {
  BlendComponentSpec,
  ITEM_REGISTRY,
  InventorySlot,
  ItemStack,
  addItemToSlots,
  isRoastedCoffeeItem,
} from '../data/items';
import { computeRoastedSensoryProfile } from '../engine/roastLogic';
import type { ProcessingMethod, VarietalId } from '../engine/worldConfig';
import {
  CoffeeGrade,
  SensoryProfile,
  gradeToLegacyQuality,
  gradeToNumericScore,
  numericScoreToGrade,
  resolveCoffeeGrade,
} from './freshness';

export interface CuppingLotSelection {
  slotIndex: number;
  kg: number;
}

export interface CuppingBlendPreview {
  valid: boolean;
  reason?: string;
  totalKg: number;
  grade: CoffeeGrade;
  weightedGradeScore: number;
  sensory: SensoryProfile;
  tastingNotes: string[];
  components: BlendComponentSpec[];
  dominantProcess: ProcessingMethod;
  barrelAged: boolean;
  exoticMicroLot: boolean;
  hasSynergyBonus: boolean;
}

function resolveSlotSensory(slot: ItemStack): { sensory: SensoryProfile; notes: string[] } {
  if (slot.sensory) {
    return {
      sensory: slot.sensory,
      notes: slot.tastingNotes && slot.tastingNotes.length > 0 ? slot.tastingNotes : ['Balanced Roast'],
    };
  }
  const def = ITEM_REGISTRY[slot.itemId];
  const computed = computeRoastedSensoryProfile({
    varietal: def.varietal ?? 'arabica',
    processMethod: slot.processMethod ?? 'natural',
    profile: def.roastProfile ?? 'medium',
    grade: resolveCoffeeGrade(slot.grade, slot.quality),
    barrelAged: slot.barrelAged,
    exoticMicroLot: slot.exoticMicroLot,
  });
  return { sensory: computed.sensory, notes: computed.tastingNotes };
}

/**
 * Evaluates 2-3 selected roasted lots into a deterministic House Blend preview.
 * Enforces Guardrail #2: weighted-average grade integrity with zero grade laundering.
 */
export function evaluateCuppingBlend(
  slots: readonly InventorySlot[],
  selections: readonly CuppingLotSelection[]
): CuppingBlendPreview {
  const active = selections.filter((s) => s.kg > 0);
  if (active.length < 2 || active.length > 3) {
    return {
      valid: false,
      reason: 'Select 2 to 3 roasted coffee lots to craft a House Blend.',
      totalKg: 0,
      grade: 'standard',
      weightedGradeScore: 1,
      sensory: { body: 0, acidity: 0, sweetness: 0, aroma: 0 },
      tastingNotes: [],
      components: [],
      dominantProcess: 'natural',
      barrelAged: false,
      exoticMicroLot: false,
      hasSynergyBonus: false,
    };
  }

  const seenSlots = new Set<number>();
  let totalKg = 0;
  let weightedGradeSum = 0;
  let bodySum = 0;
  let aciditySum = 0;
  let sweetnessSum = 0;
  let aromaSum = 0;
  let barrelKg = 0;
  let exoticKg = 0;
  let anyOverFermented = false;
  let anyStale = false;

  const distinctProcesses = new Set<ProcessingMethod>();
  const distinctVarietals = new Set<VarietalId>();
  const processWeight: Record<ProcessingMethod, number> = {
    natural: 0,
    honey: 0,
    washed: 0,
    anaerobic: 0,
  };
  const notesBag: string[] = [];
  const rawComponents: Array<{ varietal: VarietalId; process: ProcessingMethod; kg: number }> = [];

  for (const sel of active) {
    if (seenSlots.has(sel.slotIndex)) {
      return {
        valid: false,
        reason: 'Choose distinct inventory slots for each blend component.',
        totalKg: 0,
        grade: 'standard',
        weightedGradeScore: 1,
        sensory: { body: 0, acidity: 0, sweetness: 0, aroma: 0 },
        tastingNotes: [],
        components: [],
        dominantProcess: 'natural',
        barrelAged: false,
        exoticMicroLot: false,
        hasSynergyBonus: false,
      };
    }
    seenSlots.add(sel.slotIndex);

    const slot = slots[sel.slotIndex];
    if (!slot || !isRoastedCoffeeItem(slot.itemId) || slot.itemId === 'house_blend') {
      return {
        valid: false,
        reason: 'Only single-origin roasted coffee lots can be blended.',
        totalKg: 0,
        grade: 'standard',
        weightedGradeScore: 1,
        sensory: { body: 0, acidity: 0, sweetness: 0, aroma: 0 },
        tastingNotes: [],
        components: [],
        dominantProcess: 'natural',
        barrelAged: false,
        exoticMicroLot: false,
        hasSynergyBonus: false,
      };
    }

    const kg = Math.floor(sel.kg);
    if (kg <= 0 || kg > slot.qty) {
      return {
        valid: false,
        reason: `Insufficient quantity in slot (${slot.qty} kg available).`,
        totalKg: 0,
        grade: 'standard',
        weightedGradeScore: 1,
        sensory: { body: 0, acidity: 0, sweetness: 0, aroma: 0 },
        tastingNotes: [],
        components: [],
        dominantProcess: 'natural',
        barrelAged: false,
        exoticMicroLot: false,
        hasSynergyBonus: false,
      };
    }

    const def = ITEM_REGISTRY[slot.itemId];
    const varietal: VarietalId = def.varietal ?? 'arabica';
    const process: ProcessingMethod = slot.processMethod ?? 'natural';
    const grade = resolveCoffeeGrade(slot.grade, slot.quality);

    // Guardrail #2: Over-fermented inputs penalize grade score by -1 (floored at 0)
    let lotScore = gradeToNumericScore(grade);
    if (slot.overFermented) {
      lotScore = Math.max(0, lotScore - 1);
      anyOverFermented = true;
    }
    if (grade === 'stale') {
      anyStale = true;
    }

    const { sensory, notes } = resolveSlotSensory(slot);
    totalKg += kg;
    weightedGradeSum += lotScore * kg;
    bodySum += sensory.body * kg;
    aciditySum += sensory.acidity * kg;
    sweetnessSum += sensory.sweetness * kg;
    aromaSum += sensory.aroma * kg;

    if (slot.barrelAged) barrelKg += kg;
    if (slot.exoticMicroLot && !slot.overFermented) exoticKg += kg;

    distinctProcesses.add(process);
    distinctVarietals.add(varietal);
    processWeight[process] += kg;
    for (const n of notes) notesBag.push(n);
    rawComponents.push({ varietal, process, kg });
  }

  const weightedGradeScore = weightedGradeSum / Math.max(1, totalKg);
  let grade = numericScoreToGrade(weightedGradeScore);
  // Extra explicit Guardrail #2 clamp: Stale or Over-Fermented component can never yield ★ Specialty
  if ((anyStale || anyOverFermented) && grade === 'specialty') {
    grade = 'fine';
  }

  // Synergy bonus: blending complementary processes or varietals elevates aroma & sweetness cleanly
  const synergySteps =
    Math.max(0, distinctProcesses.size - 1) + Math.max(0, distinctVarietals.size - 1);
  const hasSynergyBonus = synergySteps > 0 && !anyStale && !anyOverFermented;
  const synergyBoost = hasSynergyBonus ? Math.min(0.8, synergySteps * 0.25) : 0;

  const clamp10 = (v: number) => Math.round(Math.max(1.0, Math.min(10.0, v)) * 10) / 10;
  const sensory: SensoryProfile = {
    body: clamp10(bodySum / totalKg + synergyBoost * 0.4),
    acidity: clamp10(aciditySum / totalKg + synergyBoost * 0.5),
    sweetness: clamp10(sweetnessSum / totalKg + synergyBoost * 0.8),
    aroma: clamp10(aromaSum / totalKg + synergyBoost),
  };

  let dominantProcess: ProcessingMethod = 'natural';
  let bestProcW = -1;
  for (const p of ['natural', 'honey', 'washed', 'anaerobic'] as const) {
    if (processWeight[p] > bestProcW) {
      bestProcW = processWeight[p];
      dominantProcess = p;
    }
  }

  const components: BlendComponentSpec[] = rawComponents.map((c) => ({
    varietal: c.varietal,
    process: c.process,
    ratio: Math.round((c.kg / totalKg) * 100) / 100,
  }));

  return {
    valid: true,
    totalKg,
    grade,
    weightedGradeScore: Math.round(weightedGradeScore * 100) / 100,
    sensory,
    tastingNotes: Array.from(new Set(notesBag)).slice(0, 4),
    components,
    dominantProcess,
    barrelAged: barrelKg >= totalKg * 0.5,
    exoticMicroLot: !anyOverFermented && exoticKg >= totalKg * 0.5,
    hasSynergyBonus,
  };
}

/**
 * Consumes the selected roasted lots and seals a named custom `house_blend` stack (`ageDays: 0`).
 */
export function craftCustomHouseBlendSlots(
  slots: readonly InventorySlot[],
  selections: readonly CuppingLotSelection[],
  rawBlendName: string
): {
  ok: boolean;
  reason?: string;
  nextSlots: InventorySlot[];
  preview: CuppingBlendPreview;
  blendName: string;
} {
  const preview = evaluateCuppingBlend(slots, selections);
  const blendName = rawBlendName.trim().slice(0, 32) || 'Highland House Blend';
  if (!preview.valid) {
    return {
      ok: false,
      reason: preview.reason,
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      preview,
      blendName,
    };
  }

  const next = slots.map((s) => (s ? { ...s } : null));
  for (const sel of selections) {
    if (sel.kg <= 0) continue;
    const slot = next[sel.slotIndex];
    if (!slot) continue;
    slot.qty -= Math.floor(sel.kg);
    if (slot.qty <= 0) next[sel.slotIndex] = null;
  }

  const blendId = `custom_${blendName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'blend'}`;
  const added = addItemToSlots(next, 'house_blend', preview.totalKg, {
    grade: preview.grade,
    quality: gradeToLegacyQuality(preview.grade),
    processMethod: preview.dominantProcess,
    ageDays: 0,
    barrelAged: preview.barrelAged || undefined,
    exoticMicroLot: preview.exoticMicroLot || undefined,
    blendId,
    customBlendName: blendName,
    sensory: preview.sensory,
    tastingNotes: preview.tastingNotes,
    blendComponents: preview.components,
  });

  if (added.added < preview.totalKg) {
    return {
      ok: false,
      reason: 'Not enough backpack space for the finished House Blend.',
      nextSlots: slots.map((s) => (s ? { ...s } : null)),
      preview,
      blendName,
    };
  }

  return {
    ok: true,
    nextSlots: added.slots,
    preview,
    blendName,
  };
}
