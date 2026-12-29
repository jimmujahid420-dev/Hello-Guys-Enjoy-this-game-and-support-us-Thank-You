import { DriverProfile, RouteDirection, TimeOfDay } from './types';

const PROFILE_KEY = 'dhaka_mrt_driver_profile_v1';
const SETTINGS_KEY = 'dhaka_mrt_settings_v1';

export interface SavedSettings {
  muted: boolean;
  quality: 'low' | 'medium' | 'high';
  autoCycleTime: boolean;
}

export function loadDriverProfile(): DriverProfile | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DriverProfile>;
    if (!parsed.name || !parsed.driverId) return null;
    return {
      name: String(parsed.name).slice(0, 32),
      driverId: String(parsed.driverId).slice(0, 16),
      isGuest: Boolean(parsed.isGuest),
      preferredRoute:
        parsed.preferredRoute === 'motijheel-uttara'
          ? 'motijheel-uttara'
          : 'uttara-motijheel',
      preferredTime:
        parsed.preferredTime === 'sunset' || parsed.preferredTime === 'night'
          ? parsed.preferredTime
          : 'day',
      totalTrips: Number(parsed.totalTrips) || 0,
      highScore: Number(parsed.highScore) || 0,
      bestOnTime: Number(parsed.bestOnTime) || 0,
      lastPlayed: Number(parsed.lastPlayed) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveDriverProfile(profile: DriverProfile): void {
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function createProfile(
  name: string,
  driverId: string,
  preferredRoute: RouteDirection,
  preferredTime: TimeOfDay,
  isGuest: boolean,
  existing?: DriverProfile | null,
): DriverProfile {
  const sameDriver =
    existing &&
    !isGuest &&
    existing.driverId.trim().toLowerCase() === driverId.trim().toLowerCase();
  const profile: DriverProfile = {
    name: name.trim() || (isGuest ? 'Guest Driver' : 'MRT Operator'),
    driverId: driverId.trim().toUpperCase() || 'MRT-104',
    isGuest,
    preferredRoute,
    preferredTime,
    totalTrips: sameDriver ? existing.totalTrips : 0,
    highScore: sameDriver ? existing.highScore : 0,
    bestOnTime: sameDriver ? existing.bestOnTime : 0,
    lastPlayed: Date.now(),
  };
  saveDriverProfile(profile);
  return profile;
}

export function recordTripResult(
  profile: DriverProfile,
  score: number,
  onTimeRating: number,
): { updated: DriverProfile; isNewHighScore: boolean } {
  const isNewHighScore = score > profile.highScore;
  const updated: DriverProfile = {
    ...profile,
    totalTrips: profile.totalTrips + 1,
    highScore: Math.max(profile.highScore, score),
    bestOnTime: Math.max(profile.bestOnTime, onTimeRating),
    lastPlayed: Date.now(),
  };
  saveDriverProfile(updated);
  return { updated, isNewHighScore };
}

export function loadSavedSettings(): SavedSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { muted: false, quality: 'medium', autoCycleTime: false };
    const parsed = JSON.parse(raw) as Partial<SavedSettings>;
    return {
      muted: Boolean(parsed.muted),
      quality:
        parsed.quality === 'low' || parsed.quality === 'high'
          ? parsed.quality
          : 'medium',
      autoCycleTime: Boolean(parsed.autoCycleTime),
    };
  } catch {
    return { muted: false, quality: 'medium', autoCycleTime: false };
  }
}

export function saveSettings(settings: SavedSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
