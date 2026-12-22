import React from 'react';
import { CampaignProgress } from '../game/campaign';
import { CodexProgress } from '../game/codex';
import { EconomyProgress } from '../game/economy';
import { getHunterJournalProgress, getLostFleaProgress, getWeaverBellProgress, WishId } from '../game/wishes';

interface WishBoardModalProps {
  campaign: CampaignProgress;
  economy: EconomyProgress;
  codex: CodexProgress;
  onClose: () => void;
  onClaimWish: (wishId: WishId) => void;
  onStartFlowerRun: () => void;
}

export const WishBoardModal: React.FC<WishBoardModalProps> = ({
  campaign,
  economy,
  codex,
  onClose,
  onClaimWish,
  onStartFlowerRun,
}) => {
  const fleaProg = getLostFleaProgress(campaign.rescuedFleas);
  const hunterProg = getHunterJournalProgress(codex);
  const weaverProg = getWeaverBellProgress(campaign.collectedWeaverBells);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="relative w-full max-w-3xl bg-neutral-900 border-2 border-amber-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-neutral-950 border-b border-amber-500/30">
          <div>
            <h2 className="text-2xl font-serif font-bold text-amber-200 tracking-wider">
              Wish Board · Side Quests
            </h2>
            <p className="text-sm text-amber-400/80 font-mono">
              Fulfill wishes across the ruined biomes for sacred rewards
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-amber-600/30 hover:bg-amber-600/50 text-amber-200 border border-amber-500/50 rounded-lg font-mono text-sm transition"
          >
            Close [Esc]
          </button>
        </div>

        {/* Wishes List */}
        <div className="p-6 overflow-y-auto space-y-4 bg-neutral-950/40">
          {/* 1. Lost Fleas */}
          <div className="p-5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-xs font-mono bg-amber-950 text-amber-300 border border-amber-800">
                  Rescue
                </span>
                <h3 className="text-lg font-serif font-semibold text-neutral-100">
                  The Lost Fleas Caravan
                </h3>
              </div>
              <p className="text-sm text-neutral-400">
                Rescue 6 tiny displaced fleas hidden in secret alcoves across the biomes.
              </p>
              <p className="text-xs font-mono text-amber-400">
                Rescued: {fleaProg.count} / {fleaProg.total}
              </p>
            </div>
            <button
              onClick={() => onClaimWish('wish_fleas')}
              disabled={campaign.claimedWishes.includes('wish_fleas') && fleaProg.milestone3Reached}
              className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition ${
                campaign.claimedWishes.includes('wish_fleas')
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                  : 'bg-amber-600 hover:bg-amber-500 text-neutral-950'
              }`}
            >
              {campaign.claimedWishes.includes('wish_fleas') ? 'Completed' : 'Claim Reward'}
            </button>
          </div>

          {/* 2. Hunter Mastery */}
          <div className="p-5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-xs font-mono bg-rose-950 text-rose-300 border border-rose-800">
                  Combat
                </span>
                <h3 className="text-lg font-serif font-semibold text-neutral-100">
                  Hunter Journal Mastery
                </h3>
              </div>
              <p className="text-sm text-neutral-400">
                Defeat all enemy archetypes and bosses to prove your combat prowess.
              </p>
              <p className="text-xs font-mono text-rose-400">
                Defeated: {hunterProg.completedCount} / {hunterProg.totalArchetypes}
              </p>
            </div>
            <button
              onClick={() => onClaimWish('wish_hunter')}
              disabled={!hunterProg.allComplete || campaign.claimedWishes.includes('wish_hunter')}
              className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition ${
                campaign.claimedWishes.includes('wish_hunter')
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                  : hunterProg.allComplete
                  ? 'bg-amber-600 hover:bg-amber-500 text-neutral-950'
                  : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
              }`}
            >
              {campaign.claimedWishes.includes('wish_hunter') ? 'Completed' : 'Claim Reward'}
            </button>
          </div>

          {/* 3. Delicate Flower */}
          <div className="p-5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-xs font-mono bg-indigo-950 text-indigo-300 border border-indigo-800">
                  Pilgrimage
                </span>
                <h3 className="text-lg font-serif font-semibold text-neutral-100">
                  The Delicate Silk Flower
                </h3>
              </div>
              <p className="text-sm text-neutral-400">
                Deliver the fragile white blossom to the Weeping Aqueducts Shrine without taking damage.
              </p>
              <p className="text-xs font-mono text-indigo-300">
                {campaign.carryingFlower ? 'Carrying Flower (Do Not Take Damage!)' : campaign.flowerBroken ? 'Flower Shattered' : 'Not Started'}
              </p>
            </div>
            {!campaign.carryingFlower && !campaign.claimedWishes.includes('wish_flower') && (
              <button
                onClick={onStartFlowerRun}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-neutral-100 font-mono text-xs font-bold rounded-lg transition"
              >
                Accept Flower
              </button>
            )}
            {campaign.claimedWishes.includes('wish_flower') && (
              <span className="px-3 py-1 bg-neutral-800 text-neutral-500 font-mono text-xs rounded-lg">
                Completed
              </span>
            )}
          </div>

          {/* 4. Ancient Melodies */}
          <div className="p-5 rounded-xl bg-neutral-900 border border-neutral-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-xs font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">
                  Exploration
                </span>
                <h3 className="text-lg font-serif font-semibold text-neutral-100">
                  Ancient Melodies (Weaver Bells)
                </h3>
              </div>
              <p className="text-sm text-neutral-400">
                Ring all 3 grand Weaver Bells across the biomes to unlock the Citadel Elevator.
              </p>
              <p className="text-xs font-mono text-emerald-400">
                Bells Rung: {weaverProg.count} / {weaverProg.total}
              </p>
            </div>
            <button
              onClick={() => onClaimWish('wish_melodies')}
              disabled={!weaverProg.elevatorUnlocked || campaign.claimedWishes.includes('wish_melodies')}
              className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition ${
                campaign.claimedWishes.includes('wish_melodies')
                  ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                  : weaverProg.elevatorUnlocked
                  ? 'bg-amber-600 hover:bg-amber-500 text-neutral-950'
                  : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
              }`}
            >
              {campaign.claimedWishes.includes('wish_melodies') ? 'Completed' : 'Claim Reward'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
