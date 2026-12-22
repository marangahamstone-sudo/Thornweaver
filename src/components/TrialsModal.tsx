import React from 'react';
import type { MetaProgress } from '../game/charms';
import type { GameMode } from '../game/types';

interface TrialsModalProps {
  meta: MetaProgress;
  onStartMode: (mode: Exclude<GameMode, 'expedition'>) => void;
  onOpenPantheon: () => void;
  onClose: () => void;
}

export const TrialsModal: React.FC<TrialsModalProps> = ({
  meta,
  onStartMode,
  onOpenPantheon,
  onClose,
}) => {
  const trials: Array<{
    mode: Exclude<GameMode, 'expedition'>;
    title: string;
    subtitle: string;
    description: string;
    reward: string;
    clears: number;
    accent: string;
    border: string;
  }> = [
    {
      mode: 'dream_vesper',
      title: 'DREAM ECHO: HOLLOW WARDEN',
      subtitle: 'Memory Duel',
      description:
        'A spectral, faster rematch against The Hollow Warden with adaptive backsteps, infection chains, and falling stalactites.',
      reward: '150 Shards',
      clears: meta.dreamDefeats,
      accent: 'text-[#c4b5fd]',
      border: 'border-[#7c5cb8]/55 hover:border-[#b794f4]',
    },
    {
      mode: 'crimson_spire',
      title: 'LADY HORNET OF THE SPIRE',
      subtitle: 'Room 6 · Spire Duel',
      description:
        'Rapid needle duel featuring lunges, aerial dives, silk-tether needle throws, and gossamer thread storms.',
      reward: '200 Shards · Codex Entry',
      clears: 0,
      accent: 'text-[#f29b8e]',
      border: 'border-[#c44b52]/65 hover:border-[#f06e75]',
    },
    {
      mode: 'scarlet_cantor',
      title: 'SCARLET CANTOR',
      subtitle: 'Ember Rite Duel',
      description:
        'A rapid crimson ritual duel against the Wick-Bearer—flame lunges, bat-fire fan volleys, and shockwave leaps.',
      reward: '120 Shards · Codex Entry',
      clears: meta.scarletDefeats,
      accent: 'text-[#f47a74]',
      border: 'border-[#b83b3b]/60 hover:border-[#e5504a]',
    },
    {
      mode: 'pantheon',
      title: 'PANTHEON OF THORN & SILK',
      subtitle: 'Godhome Boss Rush + Bindings',
      description:
        'Face Hollow Warden, Scarlet Cantor, and Lady Hornet consecutively with Intermission Benches, Bindings, and Radiant tracking.',
      reward: '270+ Shards · Clear Time Record',
      clears: meta.pantheonClears,
      accent: 'text-[#f2c96d]',
      border: 'border-[#c89e52]/60 hover:border-[#f2c96d]',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trials-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080a10]/88 p-4"
    >
      <div className="w-full max-w-2xl rounded-xs border border-[#c89e52]/60 bg-[#111420] p-7 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#2b3145] pb-4">
          <div>
            <h2
              id="trials-modal-title"
              className="font-display text-xl font-semibold tracking-[0.16em] text-[#f3ede0]"
            >
              SANCTUM TRIALS
            </h2>
            <p className="mt-0.5 text-xs text-[#a9a190]">
              Optional dream rematches, crimson rites, and the three-wave Pantheon boss rush.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xs border border-[#3a4158] px-3.5 py-1.5 text-xs font-medium text-[#e3dbc9] hover:border-[#c89e52]"
          >
            Close
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-3">
          {trials.map((t) => (
            <button
              key={t.mode}
              type="button"
              onClick={() => (t.mode === 'pantheon' ? onOpenPantheon() : onStartMode(t.mode))}
              className={`cursor-pointer flex flex-col gap-1.5 rounded-xs border bg-[#151926] p-4 text-left transition-colors ${t.border}`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <div className="flex items-baseline gap-2.5">
                  <span className={`font-display text-base font-semibold tracking-[0.1em] ${t.accent}`}>
                    {t.title}
                  </span>
                  <span className="text-[11px] uppercase tracking-wider text-[#9d9585]">
                    {t.subtitle}
                  </span>
                </div>
                <span className="font-mono-num text-xs text-[#c89e52]">
                  {t.clears > 0 ? `${t.clears} Clear${t.clears === 1 ? '' : 's'}` : 'Unbeaten'}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#c6beac]">{t.description}</p>
              <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num text-[#9f9686]">
                <span>Reward: {t.reward}</span>
                <span className="text-[#ece6d8]">Enter Trial →</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
