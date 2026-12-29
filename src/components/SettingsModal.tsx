import { Play, RotateCcw, User, X } from 'lucide-react';
import { GraphicsQuality, HudState, TimeOfDay } from '../sim/types';

interface SettingsModalProps {
  hud: HudState;
  driverName: string;
  driverId: string;
  onResume: () => void;
  onQualityChange: (q: GraphicsQuality) => void;
  onTimeChange: (t: TimeOfDay) => void;
  onAutoCycleChange: (v: boolean) => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onSwitchDriver: () => void;
}

export function SettingsModal({
  hud,
  driverName,
  driverId,
  onResume,
  onQualityChange,
  onTimeChange,
  onAutoCycleChange,
  onToggleMute,
  onRestart,
  onSwitchDriver,
}: SettingsModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
      <div className="hud-surface-strong w-full max-w-sm rounded-2xl p-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Paused & Settings</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              {driverName} · <span className="font-mono-num">{driverId}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onResume}
            aria-label="Resume game"
            className="hud-btn rounded-lg p-1.5 hover:bg-white/15 text-slate-300 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 block mb-1.5">
              Graphics Quality
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onQualityChange(q)}
                  className={`hud-btn rounded-lg py-2 text-xs font-semibold capitalize border ${
                    hud.quality === q
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : 'bg-slate-900/80 border-white/12 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300 block mb-1.5">
              Time of Day
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(['day', 'sunset', 'night'] as TimeOfDay[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTimeChange(t)}
                  className={`hud-btn rounded-lg py-2 text-xs font-semibold capitalize border ${
                    hud.timeOfDay === t
                      ? 'bg-white text-slate-950 border-white'
                      : 'bg-slate-900/80 border-white/12 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-slate-200">
              Auto Day/Night Cycle
            </span>
            <button
              type="button"
              onClick={() => onAutoCycleChange(!hud.autoCycleTime)}
              className={`hud-btn rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                hud.autoCycleTime
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-slate-900/80 border-white/12 text-slate-300'
              }`}
            >
              {hud.autoCycleTime ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-200">
              Synthesized Audio
            </span>
            <button
              type="button"
              onClick={onToggleMute}
              className={`hud-btn rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                !hud.muted
                  ? 'bg-emerald-600 border-emerald-400 text-white'
                  : 'bg-slate-900/80 border-white/12 text-slate-300'
              }`}
            >
              {hud.muted ? 'Muted' : 'Enabled'}
            </button>
          </div>

          <div className="border-t border-white/12 pt-3 space-y-2">
            <button
              type="button"
              onClick={onResume}
              className="hud-btn w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-sm font-bold text-white flex items-center justify-center gap-2"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Resume Driving</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRestart}
                className="hud-btn rounded-xl bg-white/10 hover:bg-white/16 border border-white/12 py-2 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart Route</span>
              </button>
              <button
                type="button"
                onClick={onSwitchDriver}
                className="hud-btn rounded-xl bg-white/10 hover:bg-white/16 border border-white/12 py-2 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
              >
                <User className="w-3.5 h-3.5" />
                <span>Switch Driver</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
