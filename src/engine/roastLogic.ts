import { RoastProfile, RoastQuality } from './worldConfig';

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
/** Bonus Sweet-Spot width fraction granted by raked, evenly-dried green beans (+8%). */
export const EVENLY_DRIED_SWEET_SPOT_BONUS = 0.08;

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
 * centered inside the given roast zone. Raked evenly-dried beans widen the window by +8%.
 */
export function getSweetSpotRange(
  profile: RoastProfile,
  evenlyDried = false
): SweetSpotRange {
  const zone = getRoastZone(profile);
  const zoneSpan = zone.end - zone.start;
  const fraction =
    BASE_SWEET_SPOT_FRACTION + (evenlyDried ? EVENLY_DRIED_SWEET_SPOT_BONUS : 0);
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
  inSweetSpot: boolean;
}

export function evaluateRoastDrop(
  progress: number,
  evenlyDried = false
): RoastDropEvaluation {
  const p = Math.max(0, Math.min(1, progress));
  const profile = getProfileForProgress(p);
  const sweetSpot = getSweetSpotRange(profile, evenlyDried);
  const inSweetSpot = p >= sweetSpot.start && p <= sweetSpot.end;
  return {
    profile,
    quality: inSweetSpot ? 'specialty' : 'standard',
    inSweetSpot,
  };
}

export type RoastCrackPhase = 'drying' | 'first_crack' | 'second_crack';

export function getRoastCrackPhase(progress: number): RoastCrackPhase {
  if (progress < 0.34) return 'drying';
  if (progress < 0.68) return 'first_crack';
  return 'second_crack';
}
