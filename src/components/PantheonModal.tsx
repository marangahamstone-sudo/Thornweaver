import React from 'react';
import {
  formatPrecisionTime,
  PANTHEON_BINDINGS,
  PANTHEON_BOSS_SEQUENCE,
  type PantheonRecords,
} from '../game/pantheon';
import type { BindingId } from '../game/types';

interface PantheonModalProps {
  records: PantheonRecords;
  activeBindings: BindingId[];
  onToggleBinding: (id: BindingId) => void;
  onStartPantheon: () => void;
  onClose: () => void;
}

export const PantheonModal: React.FC<PantheonModalProps> = ({
  records,
  activeBindings,
  onToggleBinding,
  onStartPantheon,
  onClose,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pantheon-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080a10]/90 p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xs border border-[#f2c96d]/65 bg-[#111420] p-6 ring-1 ring-inset ring-[#f2c96d]/20 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b3145] pb-4">
          <div>
            <h2
              id="pantheon-modal-title"
              className="font-display text-xl font-semibold tracking-[0.18em] text-[#f7dca0]"
            >
              PANTHEON OF THORN &amp; SILK
            </h2>
            <p className="mt-0.5 text-xs text-[#b2aa98]">
              Consecutive 3-boss Godhome gauntlet with 6-second Intermission Benches, live speedrun timer, and optional Bindings.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xs border border-[#3a4158] px-3.5 py-1.5 text-xs font-medium text-[#e3dbc9] hover:border-[#c89e52]"
          >
            Close [Esc]
          </button>
        </div>

        {/* Records Strip */}
        <div className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-xs border border-[#2c3246] bg-[#161a29] p-3 text-center">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#9b9384]">Best Clear Time</div>
            <div className="mt-1 font-mono-num text-lg font-semibold text-[#f2c96d]">
              {records.bestTimeMs !== null ? formatPrecisionTime(records.bestTimeMs) : '--:--.--'}
            </div>
          </div>
          <div className="rounded-xs border border-[#2c3246] bg-[#161a29] p-3 text-center">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#9b9384]">Pantheon Clears</div>
            <div className="mt-1 font-mono-num text-lg font-semibold text-[#ece6d8]">
              {records.clears}
            </div>
          </div>
          <div className="rounded-xs border border-[#2c3246] bg-[#161a29] p-3 text-center">
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#9b9384]">Radiant Bosses</div>
            <div className="mt-1 font-mono-num text-lg font-semibold text-[#a7f3d0]">
              {records.radiantBosses.length}/3
            </div>
          </div>
        </div>

        {/* Boss Sequence + Radiant Status */}
        <div className="mt-4 rounded-xs border border-[#282e40] bg-[#141825] p-3.5">
          <div className="text-[10px] uppercase tracking-[0.16em] text-[#c89e52]">
            Ascension Roster
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {PANTHEON_BOSS_SEQUENCE.map((boss) => {
              const isRadiant = records.radiantBosses.some(
                (name) => name.toUpperCase() === boss.title.toUpperCase() || name.toLowerCase().includes(boss.title.toLowerCase())
              );
              return (
                <div
                  key={boss.archetype}
                  className="flex flex-col justify-between rounded-xs border border-[#2d3448] bg-[#181d2e] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[10px] text-[#9d9585]">STAGE {boss.stage}</span>
                    {isRadiant && (
                      <span className="text-[10px] font-semibold tracking-wider text-[#f2c96d]">
                        ★ RADIANT
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 font-display text-xs font-semibold text-[#f3ede0]">
                    {boss.title}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional Bindings */}
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto pr-1">
          <div className="flex items-baseline justify-between">
            <span className="text-[10px] uppercase tracking-[0.16em] text-[#c89e52]">
              Optional Godhome Bindings
            </span>
            <span className="font-mono-num text-[11px] text-[#9d9585]">
              {activeBindings.length}/4 Active
            </span>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PANTHEON_BINDINGS.map((b) => {
              const active = activeBindings.includes(b.id);
              const previouslyCleared = records.clearedBindings.includes(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onToggleBinding(b.id)}
                  className={`cursor-pointer flex flex-col gap-1 rounded-xs border p-3 text-left transition-colors ${
                    active
                      ? 'border-[#f2c96d] bg-[#2a2214]'
                      : 'border-[#2c3347] bg-[#151927] hover:border-[#8c7444]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-semibold" style={{ color: active ? '#fbe5a8' : b.accent }}>
                      {b.name}
                    </span>
                    <span className="font-mono-num text-[10px] uppercase tracking-wider">
                      {active ? (
                        <span className="text-[#f2c96d]">BOUND</span>
                      ) : previouslyCleared ? (
                        <span className="text-[#a7f3d0]">CLEARED ★</span>
                      ) : (
                        <span className="text-[#7c8398]">UNBOUND</span>
                      )}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-[#d4cbb9]">{b.subtitle}</div>
                  <p className="text-[11px] leading-snug text-[#9c9484]">{b.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Launch CTA */}
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#2b3145] pt-4">
          <div className="text-xs text-[#a9a190]">
            Intermission Benches heal your Masks, refill Tools, and allow `[U]` Loadout swaps.
          </div>
          <button
            type="button"
            data-testid="start-pantheon-btn"
            onClick={onStartPantheon}
            className="cursor-pointer whitespace-nowrap rounded-xs border border-[#f2c96d]/85 bg-[#a83232] px-6 py-2.5 text-sm font-semibold tracking-wider text-[#fbf6eb] hover:bg-[#bd3d3d]"
          >
            Ascend Pantheon
          </button>
        </div>
      </div>
    </div>
  );
};
