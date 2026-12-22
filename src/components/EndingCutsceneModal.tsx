import React from 'react';
import { RunStats } from '../game/types';

interface EndingCutsceneModalProps {
  stats: RunStats;
  completionPct: number;
  onRestart: () => void;
  onReturnToTitle: () => void;
}

export const EndingCutsceneModal: React.FC<EndingCutsceneModalProps> = ({
  stats,
  completionPct,
  onRestart,
  onReturnToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/95 backdrop-blur-xl p-4">
      <div className="relative w-full max-w-2xl bg-neutral-900 border-2 border-amber-500/60 rounded-3xl shadow-2xl p-8 flex flex-col items-center text-center space-y-6">
        <span className="px-3 py-1 rounded-full font-mono text-xs bg-amber-950 text-amber-300 border border-amber-700/50 uppercase tracking-widest">
          True Ending · The Grand Weaver
        </span>

        <div className="space-y-2">
          <h2 className="text-4xl font-serif font-bold text-amber-100 tracking-wide">
            Thorn & Silk Restored
          </h2>
          <p className="text-neutral-400 font-serif max-w-md mx-auto leading-relaxed">
            The grand looms fall silent, bathed in golden starlight. The ancient curse lifts from the pale citadel as Lyra weaves peace across the ruined biomes.
          </p>
        </div>

        {/* Completion & Stats Grid */}
        <div className="grid grid-cols-2 gap-4 w-full p-4 bg-neutral-950/70 border border-neutral-800 rounded-2xl">
          <div className="flex flex-col items-center justify-center p-3">
            <span className="text-xs font-mono text-neutral-500 uppercase">World Completion</span>
            <span className="text-3xl font-serif font-bold text-amber-400 mt-1">{completionPct}%</span>
          </div>
          <div className="flex flex-col items-center justify-center p-3">
            <span className="text-xs font-mono text-neutral-500 uppercase">Campaign Score</span>
            <span className="text-3xl font-serif font-bold text-amber-200 mt-1">{stats.score}</span>
          </div>
          <div className="flex flex-col items-center justify-center p-3 border-t border-neutral-800">
            <span className="text-xs font-mono text-neutral-500 uppercase">Total Deaths</span>
            <span className="text-xl font-mono font-semibold text-rose-400 mt-1">{stats.deaths ?? 0}</span>
          </div>
          <div className="flex flex-col items-center justify-center p-3 border-t border-neutral-800">
            <span className="text-xs font-mono text-neutral-500 uppercase">Time Elapsed</span>
            <span className="text-xl font-mono font-semibold text-neutral-200 mt-1">
              {Math.floor(stats.elapsedSeconds / 60)}m {Math.floor(stats.elapsedSeconds % 60)}s
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-4 w-full pt-2">
          <button
            onClick={onRestart}
            className="flex-1 py-3 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold rounded-xl font-mono text-sm transition shadow-lg shadow-amber-500/20"
          >
            Play Again
          </button>
          <button
            onClick={onReturnToTitle}
            className="flex-1 py-3 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold rounded-xl font-mono text-sm transition border border-neutral-700"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};
