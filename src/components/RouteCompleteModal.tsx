import { ArrowLeftRight, RotateCcw, Trophy } from 'lucide-react';
import { TripSummary } from '../sim/types';

interface RouteCompleteModalProps {
  summary: TripSummary;
  onDriveAgain: () => void;
  onReverseRoute: () => void;
}

export function RouteCompleteModal({
  summary,
  onDriveAgain,
  onReverseRoute,
}: RouteCompleteModalProps) {
  const mins = Math.floor(summary.elapsedSeconds / 60);
  const secs = summary.elapsedSeconds % 60;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
      <div className="hud-surface-strong w-full max-w-md rounded-2xl p-6 text-white text-center">
        <div className="w-12 h-12 rounded-2xl bg-emerald-600/25 border border-emerald-400/40 flex items-center justify-center mx-auto mb-3">
          <Trophy className="w-6 h-6 text-emerald-400" />
        </div>
        <h2 className="text-2xl font-extrabold tracking-tight">Route Complete</h2>
        <p className="text-xs text-slate-300 mt-1">{summary.routeLabel}</p>

        {summary.isNewHighScore && (
          <div className="mt-2.5 text-xs font-bold text-amber-300">
            New Personal High Score!
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 mt-5 text-left">
          <div className="rounded-xl bg-white/6 border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Final Score</div>
            <div className="text-2xl font-bold font-mono-num text-white mt-0.5">
              {summary.score}
            </div>
          </div>
          <div className="rounded-xl bg-white/6 border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">On-Time Rating</div>
            <div className="text-2xl font-bold font-mono-num text-emerald-300 mt-0.5">
              {summary.onTimeRating}%
            </div>
          </div>
          <div className="rounded-xl bg-white/6 border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Smooth Stops</div>
            <div className="text-lg font-bold font-mono-num text-white mt-0.5">
              {summary.smoothStops} / {summary.totalStops}
            </div>
          </div>
          <div className="rounded-xl bg-white/6 border border-white/10 p-3">
            <div className="text-[11px] text-slate-400">Trip Time</div>
            <div className="text-lg font-bold font-mono-num text-white mt-0.5">
              {mins}:{String(secs).padStart(2, '0')}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-6">
          <button
            type="button"
            onClick={onDriveAgain}
            className="hud-btn rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-sm font-bold text-white flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Drive Again</span>
          </button>
          <button
            type="button"
            onClick={onReverseRoute}
            className="hud-btn rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 py-2.5 text-sm font-semibold text-white flex items-center justify-center gap-1.5"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Return Trip</span>
          </button>
        </div>
      </div>
    </div>
  );
}
