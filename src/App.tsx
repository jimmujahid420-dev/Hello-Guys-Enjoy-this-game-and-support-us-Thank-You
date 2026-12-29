import { useEffect, useRef, useState } from 'react';
import { HudOverlay } from './components/HudOverlay';
import { LoginOverlay } from './components/LoginOverlay';
import { RouteCompleteModal } from './components/RouteCompleteModal';
import { SettingsModal } from './components/SettingsModal';
import { DhakaMetroEngine } from './sim/engine';
import {
  createProfile,
  loadDriverProfile,
  loadSavedSettings,
  recordTripResult,
  saveSettings,
} from './sim/storage';
import {
  CameraMode,
  DriverProfile,
  GraphicsQuality,
  HudState,
  RouteDirection,
  TimeOfDay,
  TripSummary,
} from './sim/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DhakaMetroEngine | null>(null);
  const profileRef = useRef<DriverProfile | null>(loadDriverProfile());

  const [profile, setProfile] = useState<DriverProfile | null>(profileRef.current);
  const [hud, setHud] = useState<HudState | null>(null);
  const [completeSummary, setCompleteSummary] = useState<TripSummary | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const savedSettings = loadSavedSettings();
    const initialTime: TimeOfDay = profileRef.current?.preferredTime ?? 'day';

    try {
      const engine = new DhakaMetroEngine(
        container,
        (nextHud) => setHud(nextHud),
        (summary) => {
          let isNewHighScore = false;
          if (profileRef.current) {
            const res = recordTripResult(
              profileRef.current,
              summary.score,
              summary.onTimeRating,
            );
            profileRef.current = res.updated;
            setProfile(res.updated);
            isNewHighScore = res.isNewHighScore;
          }
          setCompleteSummary({ ...summary, isNewHighScore });
        },
        initialTime,
        savedSettings.quality,
        savedSettings.muted,
      );
      engine.setAutoCycleTime(savedSettings.autoCycleTime);
      engineRef.current = engine;
      setEngineError(null);

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to start 3D WebGL renderer.';
      setEngineError(message);
    }
  }, []);

  const persistSettings = (
    muted: boolean,
    quality: GraphicsQuality,
    autoCycleTime: boolean,
  ) => {
    saveSettings({ muted, quality, autoCycleTime });
  };

  const handleStart = (
    name: string,
    driverId: string,
    route: RouteDirection,
    time: TimeOfDay,
    isGuest: boolean,
  ) => {
    const updated = createProfile(
      name,
      driverId,
      route,
      time,
      isGuest,
      profileRef.current,
    );
    profileRef.current = updated;
    setProfile(updated);
    setCompleteSummary(null);
    engineRef.current?.startDriving(route, time);
  };

  const handleCameraChange = (mode: CameraMode) => {
    engineRef.current?.setCameraMode(mode);
  };

  const handleTimeChange = (tod: TimeOfDay) => {
    engineRef.current?.setTimeOfDay(tod);
  };

  const handleToggleMute = () => {
    if (!engineRef.current || !hud) return;
    const next = !hud.muted;
    engineRef.current.setMuted(next);
    persistSettings(next, hud.quality, hud.autoCycleTime);
  };

  const handleQualityChange = (q: GraphicsQuality) => {
    if (!engineRef.current || !hud) return;
    engineRef.current.setQuality(q);
    persistSettings(hud.muted, q, hud.autoCycleTime);
  };

  const handleAutoCycleChange = (enabled: boolean) => {
    if (!engineRef.current || !hud) return;
    engineRef.current.setAutoCycleTime(enabled);
    persistSettings(hud.muted, hud.quality, enabled);
  };

  const handleRestart = () => {
    if (!engineRef.current || !hud) return;
    setCompleteSummary(null);
    engineRef.current.resetTripState(hud.direction, true);
  };

  const handleReverseRoute = () => {
    if (!engineRef.current || !hud) return;
    setCompleteSummary(null);
    const rev: RouteDirection =
      hud.direction === 'uttara-motijheel'
        ? 'motijheel-uttara'
        : 'uttara-motijheel';
    engineRef.current.resetTripState(rev, true);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-gradient-to-b from-[#2f4f6b] via-[#1c2e3a] to-[#0d1418]">
      {/* Isolated full-bleed WebGL canvas container (never re-rendered on HUD state ticks) */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing"
      />

      {engineError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-40 hud-surface-strong rounded-xl px-4 py-2.5 text-xs text-amber-200 max-w-md text-center">
          3D graphics could not initialize on this browser ({engineError}). Try
          enabling hardware acceleration or opening in Chrome.
        </div>
      )}

      {(!hud || hud.phase === 'login') && (
        <LoginOverlay existingProfile={profile} onStart={handleStart} />
      )}

      {hud && hud.phase === 'playing' && (
        <HudOverlay
          hud={hud}
          onCameraChange={handleCameraChange}
          onTimeChange={handleTimeChange}
          onToggleMute={handleToggleMute}
          onOpenSettings={() => engineRef.current?.setPhase('paused')}
          onThrottleChange={(v) => engineRef.current?.setThrottle(v)}
          onBrakeChange={(v) => engineRef.current?.setBrake(v)}
          onEmergencyBrake={() => engineRef.current?.toggleEmergencyBrake()}
          onHornStart={() => engineRef.current?.setHorn(true)}
          onHornEnd={() => engineRef.current?.setHorn(false)}
          onToggleDoors={() => engineRef.current?.toggleDoors()}
        />
      )}

      {hud && hud.phase === 'paused' && (
        <SettingsModal
          hud={hud}
          driverName={profile?.name ?? 'Guest Driver'}
          driverId={profile?.driverId ?? 'GUEST'}
          onResume={() => engineRef.current?.setPhase('playing')}
          onQualityChange={handleQualityChange}
          onTimeChange={handleTimeChange}
          onAutoCycleChange={handleAutoCycleChange}
          onToggleMute={handleToggleMute}
          onRestart={handleRestart}
          onSwitchDriver={() => engineRef.current?.setPhase('login')}
        />
      )}

      {hud && hud.phase === 'complete' && completeSummary && (
        <RouteCompleteModal
          summary={completeSummary}
          onDriveAgain={handleRestart}
          onReverseRoute={handleReverseRoute}
        />
      )}
    </div>
  );
}
