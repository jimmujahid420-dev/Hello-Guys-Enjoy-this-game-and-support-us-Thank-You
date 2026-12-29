import React, { useState } from 'react';
import { Moon, Play, Sunrise, Sun, UserCheck } from 'lucide-react';
import { DriverProfile, RouteDirection, TimeOfDay } from '../sim/types';

interface LoginOverlayProps {
  existingProfile: DriverProfile | null;
  onStart: (
    name: string,
    driverId: string,
    route: RouteDirection,
    time: TimeOfDay,
    isGuest: boolean,
  ) => void;
}

export function LoginOverlay({ existingProfile, onStart }: LoginOverlayProps) {
  const [name, setName] = useState(existingProfile?.name ?? '');
  const [driverId, setDriverId] = useState(
    existingProfile?.driverId ?? 'MRT-104',
  );
  const [route, setRoute] = useState<RouteDirection>(
    existingProfile?.preferredRoute ?? 'uttara-motijheel',
  );
  const [time, setTime] = useState<TimeOfDay>(
    existingProfile?.preferredTime ?? 'day',
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart(name || 'MRT Operator', driverId || 'MRT-104', route, time, false);
  };

  const handleGuest = () => {
    onStart('Guest Driver', 'GUEST', route, time, true);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col lg:flex-row items-center lg:items-center justify-center lg:justify-between px-5 sm:px-10 lg:px-14 py-6 pointer-events-none">
      {/* Left side: clean bespoke MRT Line-6 title lockup over live 3D viaduct */}
      <div className="hidden lg:flex flex-col items-start max-w-lg mb-auto mt-10 pointer-events-none">
        <div
          className="flex items-center gap-3 mb-4"
          style={{ textShadow: '0 2px 14px rgba(0,0,0,0.65)' }}
        >
          {/* Bespoke inline Dhaka MRT emblem matching Reference Images 2 & 7 */}
          <svg
            viewBox="0 0 64 42"
            className="w-14 h-9 drop-shadow-lg"
            aria-hidden="true"
          >
            <path d="M4,34 A28,28 0 0,1 60,34 Z" fill="#f8fafc" />
            <path d="M8,32 A24,24 0 0,1 56,32 Z" fill="#007a43" />
            <circle cx="32" cy="24" r="9.5" fill="#dc2626" />
            <rect x="14" y="27" width="36" height="4" fill="#f8fafc" />
            <rect x="14" y="32" width="36" height="5" fill="#007a43" />
          </svg>
          <span className="text-xs font-semibold tracking-[0.18em] uppercase text-white/90">
            MRT Line-6 · 3D Simulator
          </span>
        </div>
        <h1
          className="text-5xl font-extrabold tracking-tight text-white leading-[1.06]"
          style={{ textShadow: '0 4px 22px rgba(0,0,0,0.58)' }}
        >
          Dhaka Metro
          <br />
          Rail Simulator
        </h1>
        <p
          className="mt-4 text-sm text-white/90 font-medium max-w-md leading-relaxed"
          style={{ textShadow: '0 2px 12px rgba(0,0,0,0.72)' }}
        >
          Drive from Uttara North to Motijheel along an elevated twin-track
          viaduct with dynamic Dhaka traffic, arched canopy stations, platform
          screen doors, and 7 switchable camera views.
        </p>
        <p
          className="mt-5 text-xs text-white/80 font-mono-num tracking-wide"
          style={{ textShadow: '0 2px 10px rgba(0,0,0,0.7)' }}
        >
          W/S Throttle & Brake · Space E-Brake · H Horn · O Doors · 1–7 Cameras
        </p>
      </div>

      {/* Right side: compact Driver Registration / Login Panel */}
      <form
        onSubmit={handleSubmit}
        className="hud-surface-strong pointer-events-auto w-full max-w-[390px] rounded-2xl p-6 text-white"
      >
        <div className="flex items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">
              Driver Sign-In
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Uttara North · Mirpur-10 · Agargaon · Karwan Bazar · Motijheel
            </p>
          </div>
          <svg
            viewBox="0 0 64 42"
            className="w-10 h-7 shrink-0 lg:hidden"
            aria-hidden="true"
          >
            <path d="M4,34 A28,28 0 0,1 60,34 Z" fill="#f8fafc" />
            <path d="M8,32 A24,24 0 0,1 56,32 Z" fill="#007a43" />
            <circle cx="32" cy="24" r="9.5" fill="#dc2626" />
          </svg>
        </div>

        {/* Returning driver stats strip */}
        {existingProfile && existingProfile.totalTrips > 0 && (
          <div className="mb-4 rounded-xl bg-emerald-950/60 border border-emerald-500/30 px-3.5 py-2.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-emerald-200 font-medium">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <span>{existingProfile.name}</span>
            </div>
            <div className="font-mono-num text-emerald-100">
              {existingProfile.totalTrips} trips · Best {existingProfile.highScore}
            </div>
          </div>
        )}

        <div className="space-y-3.5">
          <div className="grid grid-cols-3 gap-3">
            <label className="col-span-2 block">
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                Driver Name
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Rahim Ahmed"
                maxLength={28}
                className="mt-1.5 w-full rounded-lg bg-slate-900/90 border border-white/15 px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </label>
            <label className="col-span-1 block">
              <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider">
                ID Code
              </span>
              <input
                type="text"
                value={driverId}
                onChange={(e) => setDriverId(e.target.value.toUpperCase())}
                placeholder="MRT-104"
                maxLength={10}
                className="mt-1.5 w-full rounded-lg bg-slate-900/90 border border-white/15 px-2.5 py-2 text-sm font-mono-num text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </label>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
              Starting Route
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRoute('uttara-motijheel')}
                className={`hud-btn rounded-lg px-2.5 py-2 text-xs font-semibold border whitespace-nowrap ${
                  route === 'uttara-motijheel'
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-900/80 border-white/12 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Uttara → Motijheel
              </button>
              <button
                type="button"
                onClick={() => setRoute('motijheel-uttara')}
                className={`hud-btn rounded-lg px-2.5 py-2 text-xs font-semibold border whitespace-nowrap ${
                  route === 'motijheel-uttara'
                    ? 'bg-emerald-600 border-emerald-400 text-white'
                    : 'bg-slate-900/80 border-white/12 text-slate-300 hover:bg-slate-800'
                }`}
              >
                Motijheel → Uttara
              </button>
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block mb-1.5">
              Time of Day
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'day', label: 'Day', Icon: Sun },
                  { id: 'sunset', label: 'Sunset', Icon: Sunrise },
                  { id: 'night', label: 'Night', Icon: Moon },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTime(id)}
                  className={`hud-btn rounded-lg px-2 py-2 text-xs font-semibold border flex items-center justify-center gap-1.5 ${
                    time === id
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-slate-900/80 border-white/12 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          <button
            type="submit"
            className="hud-btn w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm py-3 flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Driving</span>
          </button>
          <button
            type="button"
            onClick={handleGuest}
            className="hud-btn w-full rounded-xl bg-white/10 hover:bg-white/16 border border-white/12 text-slate-100 font-semibold text-xs py-2.5"
          >
            Play as Guest
          </button>
        </div>
      </form>
    </div>
  );
}
