import React from 'react';
import { BELLWAY_DEFINITIONS, CampaignProgress } from '../game/campaign';

interface BellwayModalProps {
  campaign: CampaignProgress;
  rosaries: number;
  onClose: () => void;
  onUnlockStation: (stationId: string) => void;
  onFastTravel: (stationId: string, roomId: string, x: number, y: number) => void;
}

export const BellwayModal: React.FC<BellwayModalProps> = ({
  campaign,
  rosaries,
  onClose,
  onUnlockStation,
  onFastTravel,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="relative w-full max-w-2xl bg-neutral-900 border-2 border-amber-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-neutral-950 border-b border-amber-500/30">
          <div>
            <h2 className="text-2xl font-serif font-bold text-amber-200 tracking-wider">
              Bellway Stag Stations
            </h2>
            <p className="text-sm text-amber-400/80 font-mono">
              Fast travel across the 4 interconnected biome networks
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-amber-600/30 hover:bg-amber-600/50 text-amber-200 border border-amber-500/50 rounded-lg font-mono text-sm transition"
          >
            Close [Esc]
          </button>
        </div>

        {/* Stations List */}
        <div className="p-6 overflow-y-auto space-y-4 bg-neutral-950/40">
          {BELLWAY_DEFINITIONS.map((station) => {
            const unlocked = campaign.unlockedBellways.includes(station.id);
            const canAfford = rosaries >= station.unlockCost;

            return (
              <div
                key={station.id}
                className="p-5 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <span className="text-xs font-mono text-amber-500 uppercase tracking-widest">
                    {station.biome.replace('_', ' ')}
                  </span>
                  <h3 className="text-lg font-serif font-semibold text-neutral-100">
                    {station.name}
                  </h3>
                  <p className="text-xs font-mono text-neutral-400">
                    {unlocked ? 'Station Connected & Active' : `Unlock Cost: ${station.unlockCost} Rosaries`}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {unlocked ? (
                    <button
                      onClick={() => onFastTravel(station.id, station.roomId, station.x, station.y)}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold rounded-lg font-mono text-xs transition shadow-lg shadow-amber-500/20"
                    >
                      Travel
                    </button>
                  ) : (
                    <button
                      onClick={() => onUnlockStation(station.id)}
                      disabled={!canAfford}
                      className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition ${
                        canAfford
                          ? 'bg-amber-600 hover:bg-amber-500 text-neutral-950'
                          : 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                      }`}
                    >
                      Unlock ({station.unlockCost})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
