export type CameraMode = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type TimeOfDay = 'day' | 'sunset' | 'night';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type RouteDirection = 'uttara-motijheel' | 'motijheel-uttara';

export type SignalAspect = 'green' | 'yellow' | 'red';

export type DoorState = 'closed' | 'opening' | 'open' | 'closing';

export type AppPhase = 'login' | 'playing' | 'paused' | 'complete';

export interface StationDef {
  id: string;
  name: string;
  nameBn: string;
  s: number; // arc-length position along track (meters)
  district: 'outskirts' | 'residential' | 'civic' | 'commercial' | 'cbd';
  hasCrossoverBefore: boolean;
}

export interface DriverProfile {
  name: string;
  driverId: string;
  isGuest: boolean;
  preferredRoute: RouteDirection;
  preferredTime: TimeOfDay;
  totalTrips: number;
  highScore: number;
  bestOnTime: number;
  lastPlayed: number;
}

export interface CameraMeta {
  id: CameraMode;
  label: string;
  shortLabel: string;
}

export const CAMERA_MODES: CameraMeta[] = [
  { id: 1, label: 'Driver-Quarter View', shortLabel: 'Front' },
  { id: 2, label: 'Side View', shortLabel: 'Side' },
  { id: 3, label: 'Rear Curve View', shortLabel: 'Rear' },
  { id: 4, label: 'Top-Down Aerial', shortLabel: 'Aerial' },
  { id: 5, label: 'Passenger View', shortLabel: 'Cabin' },
  { id: 6, label: 'Station Platform', shortLabel: 'Station' },
  { id: 7, label: 'Trackside View', shortLabel: 'Trackside' },
];

export interface TripSummary {
  score: number;
  stopsCompleted: number;
  totalStops: number;
  smoothStops: number;
  redSignalViolations: number;
  overspeedSeconds: number;
  onTimeRating: number;
  elapsedSeconds: number;
  routeLabel: string;
  isNewHighScore: boolean;
}

export interface HudState {
  phase: AppPhase;
  speedKmh: number;
  speedLimitKmh: number;
  throttle: number; // 0..1
  brake: number; // 0..1
  emergencyBrake: boolean;
  hornActive: boolean;
  signal: SignalAspect;
  nextSignalDist: number;
  doors: DoorState;
  doorProgress: number; // 0..1
  atStation: boolean;
  stationName: string;
  stationNameBn: string;
  canOpenDoors: boolean;
  boardingProgress: number; // 0..100
  departureCountdown: number; // seconds
  nextStationName: string;
  nextStationDist: number;
  routeProgress: number; // 0..1
  currentStationIndex: number;
  totalStations: number;
  routeLabel: string;
  trainS: number;
  trainX: number;
  trainZ: number;
  trainYaw: number;
  score: number;
  passengerSatisfaction: number; // 0..100
  onTimeRating: number; // 0..100
  clockText: string;
  temperatureC: number;
  timeOfDay: TimeOfDay;
  autoCycleTime: boolean;
  cameraMode: CameraMode;
  muted: boolean;
  quality: GraphicsQuality;
  statusMessage: string | null;
  overspeedWarning: boolean;
  signalWarning: boolean;
  stopHint: string | null;
  tripSummary: TripSummary | null;
  direction: RouteDirection;
}
