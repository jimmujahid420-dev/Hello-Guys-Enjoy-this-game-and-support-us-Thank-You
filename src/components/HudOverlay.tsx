import {
  Camera,
  Clock,
  DoorClosed,
  DoorOpen,
  Moon,
  OctagonAlert,
  Pause,
  Settings,
  Sun,
  Sunrise,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CAMERA_MODES, CameraMode, HudState, TimeOfDay } from '../sim/types';
import { Minimap } from './Minimap';

interface HudOverlayProps {
  hud: HudState;
  onCameraChange: (mode: CameraMode) => void;
  onTimeChange: (tod: TimeOfDay) => void;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onThrottleChange: (v: number) => void;
  onBrakeChange: (v: number) => void;
  onEmergencyBrake: () => void;
  onHornStart: () => void;
  onHornEnd: () => void;
  onToggleDoors: () => void;
}

export function HudOverlay({
  hud,
  onCameraChange,
  onTimeChange,
  onToggleMute,
  onOpenSettings,
  onThrottleChange,
  onBrakeChange,
  onEmergencyBrake,
  onHornStart,
  onHornEnd,
  onToggleDoors,
}: HudOverlayProps) {
  const activeCam =
    CAMERA_MODES.find((c) => c.id === hud.cameraMode) ?? CAMERA_MODES[0];

  const nextTime: TimeOfDay =
    hud.timeOfDay === 'day'
      ? 'sunset'
      : hud.timeOfDay === 'sunset'
        ? 'night'
        : 'day';

  const speedPct = Math.min(1, hud.speedKmh / 100);
  const arcLen = 113; // approx half-circle length for r=36

  const mm = String(Math.floor(hud.departureCountdown / 60));
  const ss = String(hud.departureCountdown % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Active Camera Badge + Compact 1–7 Switcher */}
        <div className="flex flex-col gap-1.5 pointer-events-auto">
          <div className="hud-surface rounded-lg px-3 py-1.5 inline-flex items-center gap-2 self-start">
            <Camera className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-xs font-semibold text-white whitespace-nowrap">
              {activeCam.label}
            </span>
          </div>
          <div className="hud-surface rounded-lg p-1 inline-flex items-center gap-0.5 flex-wrap max-w-[340px]">
            {CAMERA_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onCameraChange(m.id)}
                title={`${m.id}: ${m.label}`}
                className={`hud-btn px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                  hud.cameraMode === m.id
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <span className="font-mono-num mr-0.5 opacity-80">{m.id}</span>
                <span className="hidden md:inline">{m.shortLabel}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Top-Center: Next Station banner (Ref Image 3) + status alerts */}
        <div className="hidden sm:flex flex-col items-center gap-1.5">
          <div className="hud-surface rounded-lg px-4 py-1.5 flex items-center gap-2.5 text-xs font-semibold tracking-wide">
            <span className="text-slate-300 uppercase text-[10px]">
              Next Station:
            </span>
            <span className="text-white">{hud.nextStationName.toUpperCase()}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-num text-emerald-300">
              {hud.nextStationDist} m
            </span>
          </div>
          {hud.overspeedWarning && (
            <div className="rounded-md bg-red-600/90 border border-red-400/60 px-3 py-1 text-[11px] font-bold text-white tracking-wide">
              OVERSPEED — LIMIT {hud.speedLimitKmh} km/h
            </div>
          )}
          {hud.statusMessage && !hud.overspeedWarning && (
            <div className="hud-surface rounded-md px-3 py-1 text-[11px] font-medium text-emerald-200">
              {hud.statusMessage}
            </div>
          )}
        </div>

        {/* Top-Right: Clock, Temperature, Time Toggle, Mute, Settings */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <div className="hud-surface rounded-lg px-2.5 py-1.5 hidden md:flex items-center gap-2 text-xs font-mono-num text-slate-100">
            <Clock className="w-3.5 h-3.5 text-slate-300" />
            <span>{hud.clockText}</span>
            <span className="text-slate-500">|</span>
            <span>{hud.temperatureC}°C</span>
          </div>

          <button
            type="button"
            onClick={() => onTimeChange(nextTime)}
            title={`Switch to ${nextTime} mode`}
            className="hud-surface hud-btn rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 text-xs font-semibold text-white hover:bg-white/15"
          >
            {hud.timeOfDay === 'day' && (
              <Sun className="w-3.5 h-3.5 text-amber-300" />
            )}
            {hud.timeOfDay === 'sunset' && (
              <Sunrise className="w-3.5 h-3.5 text-orange-400" />
            )}
            {hud.timeOfDay === 'night' && (
              <Moon className="w-3.5 h-3.5 text-sky-300" />
            )}
            <span className="capitalize hidden sm:inline">{hud.timeOfDay}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
            className="hud-surface hud-btn rounded-lg p-1.5 text-white hover:bg-white/15"
          >
            {hud.muted ? (
              <VolumeX className="w-4 h-4 text-slate-300" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Pause and settings"
            className="hud-surface hud-btn rounded-lg p-1.5 text-white hover:bg-white/15 flex items-center gap-1"
          >
            <Pause className="w-3.5 h-3.5 sm:hidden" />
            <Settings className="w-4 h-4 hidden sm:block" />
          </button>
        </div>
      </div>

      {/* BOTTOM BAR */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-Left: Signal + Speedometer + Radar Minimap (Ref Images 1 & 4) */}
        <div className="flex items-end gap-2 pointer-events-auto">
          <Minimap trainS={hud.trainS} trainYaw={hud.trainYaw} />

          <div className="flex flex-col gap-1.5">
            {/* Signal Indicator */}
            <div className="hud-surface rounded-lg px-2.5 py-1.5 flex items-center gap-2">
              <div className="flex flex-col gap-0.5 bg-slate-950 rounded px-1 py-0.5 border border-white/10">
                <span
                  className={`w-2 h-2 rounded-full ${
                    hud.signal === 'red' ? 'bg-red-500' : 'bg-red-950'
                  }`}
                />
                <span
                  className={`w-2 h-2 rounded-full ${
                    hud.signal === 'yellow' ? 'bg-amber-400' : 'bg-amber-950'
                  }`}
                />
                <span
                  className={`w-2 h-2 rounded-full ${
                    hud.signal === 'green' ? 'bg-emerald-400' : 'bg-emerald-950'
                  }`}
                />
              </div>
              <div className="leading-tight">
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Signal
                </div>
                <div className="text-xs font-bold capitalize text-white">
                  {hud.signal}
                </div>
              </div>
            </div>

            {/* Compact Arc Speedometer */}
            <div className="hud-surface rounded-xl px-3 py-2 flex items-center gap-2.5">
              <svg viewBox="0 0 88 52" className="w-16 h-9 shrink-0">
                <path
                  d="M8,46 A36,36 0 0,1 80,46"
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M8,46 A36,36 0 0,1 80,46"
                  fill="none"
                  stroke={hud.overspeedWarning ? '#ef4444' : '#10b981'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${(arcLen * speedPct).toFixed(1)} ${arcLen}`}
                />
                <text
                  x="44"
                  y="40"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="19"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {hud.speedKmh}
                </text>
              </svg>
              <div className="leading-tight">
                <div className="text-[11px] font-bold text-white">km/h</div>
                <div className="text-[10px] font-mono-num text-slate-300">
                  Max {hud.speedLimitKmh}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-Center: Station Boarding Mode OR Route Progress Bar */}
        <div className="hidden md:flex flex-col items-center gap-2 max-w-[360px] w-full">
          {hud.stopHint && !hud.atStation && (
            <div className="hud-surface rounded-md px-3 py-1 text-[11px] font-semibold text-amber-200">
              {hud.stopHint}
            </div>
          )}

          {hud.atStation ? (
            <div className="hud-surface rounded-xl px-4 py-2.5 w-full flex items-center justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-white truncate">
                    Station: {hud.stationName}
                  </span>
                  <span className="font-mono-num text-emerald-300 ml-2">
                    {hud.boardingProgress}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-100"
                    style={{ width: `${hud.boardingProgress}%` }}
                  />
                </div>
              </div>
              <div className="text-center border-l border-white/15 pl-3.5 shrink-0">
                <div className="text-lg font-bold font-mono-num text-white leading-none">
                  {mm}:{ss}
                </div>
                <div className="text-[10px] text-slate-300 mt-0.5">
                  to Departure
                </div>
              </div>
            </div>
          ) : (
            <div className="hud-surface rounded-xl px-4 py-2 w-full">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200 mb-1.5">
                <span>{hud.routeLabel}</span>
                <span className="font-mono-num text-emerald-300">
                  {hud.nextStationDist} m left
                </span>
              </div>
              <div className="relative h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-150"
                  style={{ width: `${(hud.routeProgress * 100).toFixed(1)}%` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-[9px] text-slate-400 font-medium">
                {hud.direction === 'uttara-motijheel' ? (
                  <>
                    <span>Uttara</span>
                    <span>Mirpur-10</span>
                    <span>Agargaon</span>
                    <span>Karwan B.</span>
                    <span>Motijheel</span>
                  </>
                ) : (
                  <>
                    <span>Motijheel</span>
                    <span>Karwan B.</span>
                    <span>Agargaon</span>
                    <span>Mirpur-10</span>
                    <span>Uttara</span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom-Right: Score + Throttle/Brake Sliders + Action Buttons */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
          <div className="hud-surface rounded-lg px-3 py-1 flex items-center gap-3 text-xs">
            <span className="text-slate-300">
              Score:{' '}
              <strong className="font-mono-num text-white">{hud.score}</strong>
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">
              On-Time:{' '}
              <strong className="font-mono-num text-emerald-300">
                {hud.onTimeRating}%
              </strong>
            </span>
          </div>

          <div className="hud-surface rounded-xl p-2.5 flex items-center gap-3">
            {/* Throttle / Brake Controls */}
            <div className="flex flex-col gap-1.5 w-[124px] sm:w-[144px]">
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span className="text-emerald-300">Throttle (W)</span>
                <span className="font-mono-num text-white">
                  {Math.round(hud.throttle * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(hud.throttle * 100)}
                onChange={(e) => onThrottleChange(Number(e.target.value) / 100)}
                className="mrt-slider mrt-throttle w-full"
                aria-label="Throttle"
              />
              <div className="flex items-center justify-between text-[10px] font-semibold mt-0.5">
                <span className="text-red-300">Brake (S)</span>
                <span className="font-mono-num text-white">
                  {Math.round(hud.brake * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(hud.brake * 100)}
                onChange={(e) => onBrakeChange(Number(e.target.value) / 100)}
                className="mrt-slider mrt-brake w-full"
                aria-label="Service Brake"
              />
            </div>

            {/* Action Buttons: Horn, Doors, Emergency Brake */}
            <div className="flex flex-col gap-1.5">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onPointerDown={onHornStart}
                  onPointerUp={onHornEnd}
                  onPointerLeave={onHornEnd}
                  onPointerCancel={onHornEnd}
                  className={`hud-btn rounded-lg px-2.5 py-2 text-[11px] font-bold border ${
                    hud.hornActive
                      ? 'bg-amber-400 text-slate-950 border-amber-200'
                      : 'bg-white/10 hover:bg-white/20 text-white border-white/12'
                  }`}
                >
                  Horn <span className="opacity-70 font-mono-num">H</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleDoors}
                  className={`hud-btn rounded-lg px-2.5 py-2 text-[11px] font-bold border flex items-center gap-1 ${
                    hud.doors !== 'closed'
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : hud.canOpenDoors
                        ? 'bg-sky-600 text-white border-sky-400'
                        : 'bg-white/10 hover:bg-white/20 text-white border-white/12'
                  }`}
                >
                  {hud.doors === 'closed' ? (
                    <DoorOpen className="w-3.5 h-3.5" />
                  ) : (
                    <DoorClosed className="w-3.5 h-3.5" />
                  )}
                  <span>O</span>
                </button>
              </div>
              <button
                type="button"
                onClick={onEmergencyBrake}
                className={`hud-btn rounded-lg px-2.5 py-1.5 text-[11px] font-bold border flex items-center justify-center gap-1.5 ${
                  hud.emergencyBrake
                    ? 'bg-red-600 text-white border-red-300'
                    : 'bg-red-950/80 hover:bg-red-800/90 text-red-100 border-red-500/40'
                }`}
              >
                <OctagonAlert className="w-3.5 h-3.5" />
                <span>{hud.emergencyBrake ? 'Release E-Brake' : 'E-Brake'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
