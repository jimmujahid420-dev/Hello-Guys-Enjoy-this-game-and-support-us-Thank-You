import { StationDef } from './types';

export const TRACK_LENGTH = 3440;
export const TRACK_OFFSET = 2.15; // Twin track centerline offset from viaduct center
export const TRACK_GAUGE = 1.435; // Standard gauge

export const ROAD_Y = 0.0;
export const DECK_Y = 7.4; // Top of concrete viaduct slab
export const PLINTH_Y = 7.62;
export const RAIL_TOP_Y = 7.72;
export const PLATFORM_Y = 8.65; // Station platform surface height
export const CATENARY_Y = 12.6; // Overhead contact wire height
export const CANOPY_PEAK_Y = 15.8;

export const TRAIN_HALF_WIDTH = 1.48; // 2.96m total width
export const TRAIN_CAR_LENGTH = 17.6;
export const TRAIN_CAR_GAP = 0.9;
export const TRAIN_CAR_PITCH = TRAIN_CAR_LENGTH + TRAIN_CAR_GAP; // 18.5m
export const TRAIN_NUM_CARS = 4;
export const TRAIN_TOTAL_LENGTH =
  TRAIN_NUM_CARS * TRAIN_CAR_LENGTH + (TRAIN_NUM_CARS - 1) * TRAIN_CAR_GAP; // 73.1m

export const STATION_LENGTH = 118;
export const PSD_OFFSET_X = TRACK_OFFSET + TRAIN_HALF_WIDTH + 0.19; // 3.82m
export const PLATFORM_OUTER_X = 9.2;
export const PARAPET_OFFSET_X = 4.35;
export const ROAD_HALF_WIDTH = 15.5;

export const STATIONS: StationDef[] = [
  {
    id: 'uttara-north',
    name: 'Uttara North',
    nameBn: 'উত্তরা উত্তর',
    s: 160,
    district: 'outskirts',
    hasCrossoverBefore: false,
  },
  {
    id: 'mirpur-10',
    name: 'Mirpur-10',
    nameBn: 'মিরপুর-১০',
    s: 960,
    district: 'residential',
    hasCrossoverBefore: true,
  },
  {
    id: 'agargaon',
    name: 'Agargaon',
    nameBn: 'আগারগাঁও',
    s: 1740,
    district: 'civic',
    hasCrossoverBefore: true,
  },
  {
    id: 'karwan-bazar',
    name: 'Karwan Bazar',
    nameBn: 'কারওয়ান বাজার',
    s: 2520,
    district: 'commercial',
    hasCrossoverBefore: true,
  },
  {
    id: 'motijheel',
    name: 'Motijheel',
    nameBn: 'মতিঝিল',
    s: 3280,
    district: 'cbd',
    hasCrossoverBefore: false,
  },
];

export interface SignalDef {
  id: string;
  s: number;
  stationIndex: number; // Station this signal protects
  localX: number;
}

export const SIGNALS: SignalDef[] = [
  { id: 'sig-1', s: 700, stationIndex: 1, localX: 0.0 },
  { id: 'sig-2', s: 865, stationIndex: 1, localX: 4.0 },
  { id: 'sig-3', s: 1480, stationIndex: 2, localX: 0.0 },
  { id: 'sig-4', s: 1645, stationIndex: 2, localX: 4.0 },
  { id: 'sig-5', s: 2260, stationIndex: 3, localX: 0.0 },
  { id: 'sig-6', s: 2425, stationIndex: 3, localX: 4.0 },
  { id: 'sig-7', s: 3020, stationIndex: 4, localX: 0.0 },
  { id: 'sig-8', s: 3185, stationIndex: 4, localX: 4.0 },
];

export const CROSSOVERS_S: number[] = [790, 1570, 2350];

export interface TrackFrame {
  s: number;
  x: number;
  z: number;
  tangentX: number;
  tangentZ: number;
  rightX: number;
  rightZ: number;
  yaw: number;
  curvature: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Lateral X offset of viaduct centerline at arc-length s.
 * Smoothly blends into zero-slope straight sections at every station so
 * platforms and Platform Screen Doors remain 100% aligned with the train.
 */
const STATION_OFFSETS: Array<{ s: number; x: number }> = [
  { s: -200, x: 0 },
  { s: 160, x: 0 },
  { s: 960, x: 38 },
  { s: 1740, x: -24 },
  { s: 2520, x: 44 },
  { s: 3280, x: -12 },
  { s: 3700, x: -12 },
];

export function getTrackX(s: number): number {
  // Find surrounding control nodes
  for (let i = 0; i < STATION_OFFSETS.length - 1; i++) {
    const a = STATION_OFFSETS[i];
    const b = STATION_OFFSETS[i + 1];
    if (s <= b.s) {
      const straightHalf = 105; // keeps station ±105m dead straight
      const t = smoothstep(a.s + straightHalf, b.s - straightHalf, s);
      // Add a gentle mid-corridor sweep between distant stations
      const bell = Math.sin(t * Math.PI);
      const sweep = i === 1 ? 18 : i === 2 ? -16 : i === 3 ? 14 : i === 4 ? -10 : 0;
      return a.x + (b.x - a.x) * t + bell * sweep * 0.25;
    }
  }
  return STATION_OFFSETS[STATION_OFFSETS.length - 1].x;
}

export function getTrackFrame(s: number): TrackFrame {
  const eps = 1.0;
  const x = getTrackX(s);
  const z = -s;
  const xPrev = getTrackX(s - eps);
  const xNext = getTrackX(s + eps);
  const dx = (xNext - xPrev) / (2 * eps);
  const dz = -1;
  const len = Math.hypot(dx, dz);
  const tangentX = dx / len;
  const tangentZ = dz / len;
  // Right vector = tangent x Up(0,1,0)
  const rightX = -tangentZ;
  const rightZ = tangentX;
  const yaw = Math.atan2(-tangentX, -tangentZ);

  const d2x = (xNext - 2 * x + xPrev) / (eps * eps);
  return {
    s,
    x,
    z,
    tangentX,
    tangentZ,
    rightX,
    rightZ,
    yaw,
    curvature: d2x,
  };
}

export function trackToWorld(
  s: number,
  localX: number,
  y: number,
  localZ = 0,
): { x: number; y: number; z: number } {
  const f = getTrackFrame(s);
  return {
    x: f.x + f.rightX * localX - f.tangentX * localZ,
    y,
    z: f.z + f.rightZ * localX - f.tangentZ * localZ,
  };
}

export function isNearStation(s: number, margin = 65): StationDef | null {
  for (const st of STATIONS) {
    if (Math.abs(s - st.s) <= margin) return st;
  }
  return null;
}

export function isNearIntersection(s: number, halfWidth = 28): boolean {
  for (const st of STATIONS) {
    // Place major busy crossroads right beneath/just ahead of each station
    if (Math.abs(s - (st.s - 82)) <= halfWidth) return true;
  }
  return false;
}

export function getDistrictAt(s: number): StationDef['district'] {
  if (s < 520) return 'outskirts';
  if (s < 1320) return 'residential';
  if (s < 2100) return 'civic';
  if (s < 2900) return 'commercial';
  return 'cbd';
}
