/**
 * Pure Headless Drum Roaster Sweet-Spot, Airflow Damper & First-Crack Curve Math.
 * Upgraded for Phase 8A-2:
 *  - T1 Wooden Rake (+8% sweet-spot) & T2 Brass Aerator Rake (+12% sweet-spot)
 *  - T2 Copper Double-Wall Roaster Airflow Damper ('low' | 'medium' | 'high') steering Body vs. Acidity
 *  - T3 Artisan Micro-Lot Roaster First-Crack Temperature Curve (°C) & Rate of Rise (°C/min)
 */

import type { CoffeeGrade, SensoryProfile } from '../sim/freshness';
import type { ProcessingMethod, RoastProfile, RoastQuality, VarietalId } from './worldConfig';

export interface RoastZoneSpec {
  profile: RoastProfile;
  label: string;
  start: number;
  end: number;
  color: string;
}

export const ROAST_ZONES: readonly RoastZoneSpec[] = [
  { profile: 'light', label: 'Light', start: 0, end: 0.34, color: '#D4A76A' },
  { profile: 'medium', label: 'Medium', start: 0.34, end: 0.68, color: '#A86234' },
  { profile: 'dark', label: 'Dark', start: 0.68, end: 1.0, color: '#4E2C1B' },
] as const;

/** Base Specialty Sweet-Spot width as a fraction of its zone (~18%). */
export const BASE_SWEET_SPOT_FRACTION = 0.18;
/** Bonus Sweet-Spot width fraction granted by T1 Wooden Rake (+8%). */
export const EVENLY_DRIED_SWEET_SPOT_BONUS = 0.08;
/** Bonus Sweet-Spot width fraction granted by T2 Brass Aerator Rake (+12%). */
export const BRASS_RAKE_SWEET_SPOT_BONUS = 0.12;

export type AirflowDamperSetting = 'low' | 'medium' | 'high';

export interface SweetSpotRange {
  profile: RoastProfile;
  start: number;
  end: number;
  center: number;
  width: number;
  zoneFraction: number;
}

export function getRoastZone(profile: RoastProfile): RoastZoneSpec {
  return ROAST_ZONES.find((z) => z.profile === profile) ?? ROAST_ZONES[1];
}

export function getProfileForProgress(progress: number): RoastProfile {
  const p = Math.max(0, Math.min(1, progress));
  if (p < ROAST_ZONES[0].end) return 'light';
  if (p < ROAST_ZONES[1].end) return 'medium';
  return 'dark';
}

/**
 * Returns the golden Specialty Sweet-Spot window (normalized 0..1 on the roast gauge)
 * centered inside the given roast zone.
 * - Wooden Rake evenly-dried beans widen the window by +8%.
 * - Brass Aerator Rake widens the window by +12%.
 */
export function getSweetSpotRange(
  profile: RoastProfile,
  evenlyDried = false,
  rakeTier: 0 | 1 | 2 = evenlyDried ? 1 : 0
): SweetSpotRange {
  const zone = getRoastZone(profile);
  const zoneSpan = zone.end - zone.start;
  const bonus =
    rakeTier >= 2
      ? BRASS_RAKE_SWEET_SPOT_BONUS
      : evenlyDried || rakeTier === 1
        ? EVENLY_DRIED_SWEET_SPOT_BONUS
        : 0;
  const fraction = BASE_SWEET_SPOT_FRACTION + bonus;
  const width = zoneSpan * fraction;
  const center = (zone.start + zone.end) / 2;
  return {
    profile,
    start: center - width / 2,
    end: center + width / 2,
    center,
    width,
    zoneFraction: fraction,
  };
}

export interface RoastDropEvaluation {
  profile: RoastProfile;
  quality: RoastQuality;
  grade: CoffeeGrade;
  inSweetSpot: boolean;
  airflowDamper: AirflowDamperSetting;
  instantCooled: boolean;
}

export function evaluateRoastDrop(
  progress: number,
  evenlyDried = false,
  options?: {
    rakeTier?: 0 | 1 | 2;
    airflowDamper?: AirflowDamperSetting;
    instantCooled?: boolean;
    sourceGrade?: CoffeeGrade;
  }
): RoastDropEvaluation {
  const p = Math.max(0, Math.min(1, progress));
  const profile = getProfileForProgress(p);
  const sweetSpot = getSweetSpotRange(profile, evenlyDried, options?.rakeTier);
  const inSweetSpot = p >= sweetSpot.start && p <= sweetSpot.end;
  const distFromCenter = Math.abs(p - sweetSpot.center);
  const nearSweetSpot = distFromCenter <= sweetSpot.width * 1.1;

  let grade: CoffeeGrade = inSweetSpot ? 'specialty' : nearSweetSpot ? 'fine' : 'standard';
  // If green input was already Stale, even a sweet-spot drop caps at Standard (no grade laundering)
  if (options?.sourceGrade === 'stale') {
    grade = inSweetSpot ? 'standard' : 'stale';
  }

  return {
    profile,
    quality: grade === 'specialty' ? 'specialty' : 'standard',
    grade,
    inSweetSpot,
    airflowDamper: options?.airflowDamper ?? 'medium',
    instantCooled: Boolean(options?.instantCooled),
  };
}

export type RoastCrackPhase = 'drying' | 'first_crack' | 'second_crack';

export function getRoastCrackPhase(progress: number): RoastCrackPhase {
  if (progress < 0.34) return 'drying';
  if (progress < 0.68) return 'first_crack';
  return 'second_crack';
}

export interface RoastCurveSample {
  tempC: number;
  rorCPerMin: number;
  inFirstCrackSweetSpot: boolean;
  firstCrackHeard: boolean;
}

/**
 * Computes deterministic T3 Artisan Micro-Lot Roaster temperature (°C) and Rate-of-Rise (°C/min)
 * from normalized roast progress `0..1` and Airflow Damper position.
 */
export function sampleRoastTemperatureCurve(
  progress: number,
  damper: AirflowDamperSetting = 'medium'
): RoastCurveSample {
  const p = Math.max(0, Math.min(1, progress));
  // Realistic S-curve from 115°C turning point through 194°C first crack to 224°C dark
  const damperDelta = damper === 'high' ? -2.5 : damper === 'low' ? 3.0 : 0;
  const curve = 115 + 108 * Math.pow(p, 0.84) + Math.sin(p * Math.PI) * 7 + damperDelta;
  const tempC = Math.round(curve * 10) / 10;
  const rorBase = 16.5 - p * 9.5 + (damper === 'low' ? 1.4 : damper === 'high' ? -1.2 : 0);
  const rorCPerMin = Math.round(Math.max(3.5, rorBase) * 10) / 10;
  const firstCrackHeard = tempC >= 192;
  const inFirstCrackSweetSpot = tempC >= 192 && tempC <= 202;
  return { tempC, rorCPerMin, inFirstCrackSweetSpot, firstCrackHeard };
}

/**
 * Derives a deterministic 0..10 sensory profile for any roasted single-origin lot
 * combining Varietal, Process Method, Roast Profile, Airflow Damper, and special tags.
 */
export function computeRoastedSensoryProfile(opts: {
  varietal: VarietalId;
  processMethod: ProcessingMethod;
  profile: RoastProfile;
  airflowDamper?: AirflowDamperSetting;
  grade?: CoffeeGrade;
  barrelAged?: boolean;
  exoticMicroLot?: boolean;
}): { sensory: SensoryProfile; tastingNotes: string[] } {
  const clamp = (n: number) => Math.round(Math.max(2.0, Math.min(10.0, n)) * 10) / 10;

  let body = 6.5;
  let acidity = 6.5;
  let sweetness = 6.8;
  let aroma = 6.8;
  const notes: string[] = [];

  // Varietal base
  if (opts.varietal === 'bourbon') {
    body += 0.6;
    sweetness += 1.0;
    aroma += 0.5;
    notes.push('Caramel');
  } else if (opts.varietal === 'geisha') {
    acidity += 1.2;
    sweetness += 0.8;
    aroma += 1.6;
    notes.push('Jasmine');
  } else {
    body += 0.4;
    sweetness += 0.4;
    notes.push('Toasted Almond');
  }

  // Process method signature
  if (opts.processMethod === 'natural') {
    body += 1.0;
    sweetness += 1.1;
    acidity -= 0.2;
    notes.push('Wild Berry');
  } else if (opts.processMethod === 'honey') {
    body += 0.6;
    sweetness += 1.2;
    acidity += 0.3;
    notes.push('Stone Fruit');
  } else if (opts.processMethod === 'washed') {
    acidity += 1.1;
    aroma += 0.8;
    body -= 0.3;
    notes.push('Bright Citrus');
  } else if (opts.processMethod === 'anaerobic') {
    aroma += 1.3;
    sweetness += 0.9;
    acidity += 0.7;
    notes.push('Spiced Tropical');
  }

  // Roast profile shaping
  if (opts.profile === 'light') {
    acidity += 0.8;
    aroma += 0.6;
    body -= 0.5;
  } else if (opts.profile === 'dark') {
    body += 1.1;
    acidity -= 1.0;
    notes.push('Dark Cocoa');
  } else {
    sweetness += 0.4;
    body += 0.3;
  }

  // T2 Copper Double-Wall Airflow Damper steering
  if (opts.airflowDamper === 'high') {
    acidity += 0.9;
    aroma += 0.4;
    body -= 0.4;
  } else if (opts.airflowDamper === 'low') {
    body += 0.9;
    sweetness += 0.4;
    acidity -= 0.4;
  }

  // Grade & special tags
  if (opts.grade === 'specialty') {
    body += 0.4;
    acidity += 0.4;
    sweetness += 0.5;
    aroma += 0.5;
  } else if (opts.grade === 'stale') {
    acidity -= 1.6;
    aroma -= 1.8;
    sweetness -= 1.2;
  }

  if (opts.barrelAged) {
    body += 0.8;
    aroma += 0.9;
    notes.push('Oak Vanilla');
  }
  if (opts.exoticMicroLot) {
    aroma += 0.9;
    sweetness += 0.7;
    notes.push('Winey Blossom');
  }

  return {
    sensory: {
      body: clamp(body),
      acidity: clamp(acidity),
      sweetness: clamp(sweetness),
      aroma: clamp(aroma),
    },
    tastingNotes: Array.from(new Set(notes)).slice(0, 4),
  };
}
