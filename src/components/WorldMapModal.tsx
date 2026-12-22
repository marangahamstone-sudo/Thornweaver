import React from 'react';
import { BELLWAY_DEFINITIONS, CampaignProgress } from '../game/campaign';
import { BIOME_PALETTES, createWorldRooms } from '../game/world';
import type { RoomDef } from '../game/types';

interface WorldMapModalProps {
  campaign: CampaignProgress;
  onClose: () => void;
  onFastTravel: (stationId: string, roomId: string, x: number, y: number) => void;
  rosaries: number;
}

const ALL_ROOMS = createWorldRooms();

export const WorldMapModal: React.FC<WorldMapModalProps> = ({
  campaign,
  onClose,
  onFastTravel,
  rosaries,
}) => {
  const [selectedRoom, setSelectedRoom] = React.useState<RoomDef>(
    ALL_ROOMS.find((r: RoomDef) => r.id === campaign.currentRoomId) ?? ALL_ROOMS[0]
  );

  const currentPalette = BIOME_PALETTES[selectedRoom.biome];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
      <div className="relative w-full max-w-5xl bg-neutral-900 border-2 border-amber-500/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-neutral-950 border-b border-amber-500/30">
          <div>
            <h2 className="text-2xl font-serif font-bold text-amber-200 tracking-wider">
              Metroidvania World Map
            </h2>
            <p className="text-sm text-amber-400/80 font-mono">
              Current Location: <span className="text-amber-100 font-semibold">{selectedRoom.name}</span> ({currentPalette.name})
            </p>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-amber-600/30 hover:bg-amber-600/50 text-amber-200 border border-amber-500/50 rounded-lg font-mono text-sm transition"
          >
            Close [Esc]
          </button>
        </div>

        {/* Body Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 flex-1 overflow-hidden">
          {/* Room Map Grid */}
          <div className="md:col-span-2 p-6 overflow-y-auto bg-neutral-950/50 flex flex-col gap-6">
            {(['mossy_grotto', 'whispering_foundry', 'weeping_aqueducts', 'pale_citadel'] as const).map((biomeKey) => {
              const biome = BIOME_PALETTES[biomeKey];
              const roomsInBiome = ALL_ROOMS.filter((r: RoomDef) => r.biome === biomeKey);
              return (
                <div key={biomeKey} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: biome.accent }} />
                    <h3 className="text-lg font-serif font-semibold text-neutral-200">
                      {biome.name}
                    </h3>
                  </div>
                  <div className="grid grid-cols-5 gap-3">
                    {roomsInBiome.map((room: RoomDef) => {
                      const discovered = campaign.discoveredRooms.includes(room.id);
                      const isCurrent = campaign.currentRoomId === room.id;
                      const isSelected = selectedRoom.id === room.id;

                      return (
                        <button
                          key={room.id}
                          onClick={() => setSelectedRoom(room)}
                          disabled={!discovered}
                          className={`p-3 rounded-xl border text-left transition flex flex-col justify-between h-24 relative overflow-hidden ${
                            isCurrent
                              ? 'border-amber-400 bg-amber-950/40 shadow-lg shadow-amber-500/20 ring-2 ring-amber-400/50'
                              : isSelected
                              ? 'border-amber-500/70 bg-neutral-800'
                              : discovered
                              ? 'border-neutral-700 bg-neutral-900 hover:border-amber-500/40 hover:bg-neutral-800/80'
                              : 'border-neutral-800 bg-neutral-950 opacity-40 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-start justify-between w-full">
                            <span className="font-mono text-xs text-neutral-400">
                              Room {room.index}
                            </span>
                            {isCurrent && (
                              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                            )}
                          </div>
                          <div>
                            <p className="text-xs font-medium text-neutral-200 line-clamp-1">
                              {discovered ? room.name.split('·')[0] : 'Unexplored'}
                            </p>
                            {room.enemies.some((e) => e.archetype.startsWith('boss_') || e.archetype === 'lady_hornet') && discovered && (
                              <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-rose-950/80 text-rose-300 border border-rose-800/50">
                                Boss
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Room Details & Bellway Fast Travel Sidebar */}
          <div className="p-6 bg-neutral-900 border-l border-neutral-800 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div>
                <span className="text-xs font-mono text-amber-500 uppercase tracking-widest">
                  Biome: {currentPalette.name}
                </span>
                <h3 className="text-xl font-serif font-bold text-neutral-100 mt-1">
                  {selectedRoom.name}
                </h3>
                <p className="text-sm text-neutral-400 mt-2 leading-relaxed">
                  Room index {selectedRoom.index} within the Pale Bramble network.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-2 font-mono text-xs text-neutral-300">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Status:</span>
                  <span className={campaign.discoveredRooms.includes(selectedRoom.id) ? 'text-emerald-400' : 'text-neutral-500'}>
                    {campaign.discoveredRooms.includes(selectedRoom.id) ? 'Discovered' : 'Fog of War'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Has Bench:</span>
                  <span className={selectedRoom.shrines.length > 0 ? 'text-amber-400' : 'text-neutral-500'}>
                    {selectedRoom.shrines.length > 0 ? 'Yes' : 'None'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Has Merchant:</span>
                  <span className={selectedRoom.hasMerchant ? 'text-amber-400' : 'text-neutral-500'}>
                    {selectedRoom.hasMerchant ? 'Mender Grindle' : 'None'}
                  </span>
                </div>
              </div>
            </div>

            {/* Bellway Fast Travel Stations */}
            <div className="space-y-3">
              <h4 className="text-xs font-mono text-amber-400 uppercase tracking-wider">
                Bellway Stag Stations
              </h4>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {BELLWAY_DEFINITIONS.map((stat) => {
                  const unlocked = campaign.unlockedBellways.includes(stat.id);
                  return (
                    <div
                      key={stat.id}
                      className="p-3 rounded-xl bg-neutral-950 border border-neutral-800 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-medium text-neutral-200">{stat.name}</p>
                        <p className="text-neutral-500 font-mono text-[10px]">
                          {stat.unlockCost} Rosaries
                        </p>
                      </div>
                      {unlocked ? (
                        <button
                          onClick={() => onFastTravel(stat.id, stat.roomId, stat.x, stat.y)}
                          className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold rounded font-mono transition"
                        >
                          Travel
                        </button>
                      ) : (
                        <span className="text-neutral-500 font-mono">Locked</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
