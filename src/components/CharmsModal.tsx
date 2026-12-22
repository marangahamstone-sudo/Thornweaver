import React, { useState } from 'react';
import {
  CHARMS,
  computeCharmModifiers,
  getNotchUpgradeCost,
  getUsedNotches,
  type CharmDef,
  type CharmId,
  type MetaProgress,
} from '../game/charms';
import {
  CRESTS,
  getAllToolMaxCharges,
  TOOLS,
  type CrestLoadoutState,
} from '../game/crests';
import {
  ROSARY_NECKLACE_VALUE,
  ROSARY_STRING_FEE,
  type EconomyProgress,
} from '../game/economy';
import type { CrestId, ToolId } from '../game/types';

interface CharmsModalProps {
  meta: MetaProgress;
  loadout: CrestLoadoutState;
  economy: EconomyProgress;
  onToggleEquip: (id: CharmId) => { ok: boolean; reason?: 'locked' | 'notches' };
  onBuyCharm: (id: CharmId) => { ok: boolean; reason?: 'owned' | 'shards' };
  onBuyNotch: () => { ok: boolean; reason?: 'max' | 'shards' };
  onEquipCrest: (id: CrestId) => void;
  onAssignTool: (slot: 0 | 1, toolId: ToolId | null) => void;
  onReplenishTools: () => { chargesRestored: number; shardsSpent: number };
  onStringRosary: () => { ok: boolean; reason?: 'insufficient' };
  onUnstringRosary: () => { ok: boolean };
  onClose: () => void;
}

const CharmCrest: React.FC<{ charm: CharmDef; equipped: boolean; owned: boolean }> = ({
  charm,
  equipped,
  owned,
}) => {
  const stroke = '#080a10';
  const fill = owned ? charm.accent : '#343b50';

  return (
    <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0" aria-hidden="true">
      <circle
        cx="24"
        cy="24"
        r="20"
        fill={equipped ? '#2b2212' : '#121624'}
        stroke={equipped ? '#f2c96d' : owned ? '#c89e52' : '#353c52'}
        strokeOpacity={equipped ? 1 : owned ? 0.65 : 0.45}
        strokeWidth={equipped ? 2.4 : 1.4}
      />
      {charm.id === 'longneedle' && (
        <g>
          <polygon points="10,36 37,11 33,20" fill={fill} stroke={stroke} strokeWidth="1.6" />
          <line x1="12" y1="26" x2="22" y2="36" stroke="#c89e52" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}
      {charm.id === 'swift_thread' && (
        <path
          d="M11 30 Q20 12 37 16 M14 35 Q24 21 38 25"
          fill="none"
          stroke={fill}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
      {charm.id === 'dewshell' && (
        <path
          d="M24 10 C32 20 35 26 35 31 A11 11 0 1 1 13 31 C13 26 16 20 24 10 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2"
        />
      )}
      {charm.id === 'shard_magnet' && (
        <path
          d="M16 14 V26 A8 8 0 0 0 32 26 V14"
          fill="none"
          stroke={fill}
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}
      {charm.id === 'steady_stance' && (
        <path
          d="M14 14 H34 L31 30 L24 37 L17 30 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2"
        />
      )}
      {charm.id === 'chime_catcher' && (
        <g>
          <path d="M16 30 C16 16 32 16 32 30 Z" fill={fill} stroke={stroke} strokeWidth="2" />
          <circle cx="24" cy="34" r="3" fill="#f2c96d" stroke={stroke} strokeWidth="1.2" />
        </g>
      )}
      {charm.id === 'haste_bind' && (
        <g>
          <circle cx="24" cy="24" r="10" fill="none" stroke={fill} strokeWidth="2.8" />
          <path d="M24 18 V24 L29 27" stroke={fill} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </g>
      )}
      {charm.id === 'resonant_coil' && (
        <path
          d="M24 10 C34 14 34 26 24 26 C16 26 16 34 24 38"
          fill="none"
          stroke={fill}
          strokeWidth="3.2"
          strokeLinecap="round"
        />
      )}
      {charm.id === 'crimson_heart' && (
        <path
          d="M24 37 C14 29 11 22 14 16 C17 11 22 13 24 17 C26 13 31 11 34 16 C37 22 34 29 24 37 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2"
        />
      )}
      {charm.id === 'gilded_crest' && (
        <polygon points="24,9 30,20 39,20 32,27 34,37 24,31 14,37 16,27 9,20 18,20" fill={fill} stroke={stroke} strokeWidth="1.6" />
      )}
    </svg>
  );
};

export const CharmsModal: React.FC<CharmsModalProps> = ({
  meta,
  loadout,
  economy,
  onToggleEquip,
  onBuyCharm,
  onBuyNotch,
  onEquipCrest,
  onAssignTool,
  onReplenishTools,
  onStringRosary,
  onUnstringRosary,
  onClose,
}) => {
  const [tab, setTab] = useState<'charms' | 'crests' | 'rosaries'>('charms');
  const [selectedSlot, setSelectedSlot] = useState<0 | 1>(loadout.activeToolSlot);
  const [notice, setNotice] = useState('');

  const used = getUsedNotches(meta.equippedCharmIds);
  const mods = computeCharmModifiers(meta.equippedCharmIds);
  const notchCost = getNotchUpgradeCost(meta.maxNotches);
  const maxCharges = getAllToolMaxCharges(loadout.toolUpgradeOwned);

  const handleCardAction = (charm: CharmDef) => {
    const owned = meta.unlockedCharmIds.includes(charm.id);
    if (!owned) {
      const res = onBuyCharm(charm.id);
      if (res.ok) {
        setNotice(`Bound ${charm.name} into your Satchel.`);
      } else if (res.reason === 'shards') {
        setNotice(`Need ${charm.shardCost - meta.shards} more Shards to acquire ${charm.name}.`);
      }
      return;
    }
    const res = onToggleEquip(charm.id);
    if (res.reason === 'notches') {
      setNotice(`Insufficient notches for ${charm.name} (${charm.notches} needed). Unequip a charm or expand notches.`);
    } else {
      setNotice('');
    }
  };

  const handleBuyNotch = () => {
    const res = onBuyNotch();
    if (res.ok) {
      setNotice('Forged +1 Charm Notch socket.');
    } else if (res.reason === 'shards' && notchCost !== null) {
      setNotice(`Need ${notchCost - meta.shards} more Shards to expand Notch capacity.`);
    }
  };

  const handleReplenish = () => {
    const res = onReplenishTools();
    if (res.chargesRestored > 0) {
      setNotice(`Crafted ${res.chargesRestored} Tool charge${res.chargesRestored === 1 ? '' : 's'} using ${res.shardsSpent} Shards.`);
    } else {
      setNotice('Tools are already full or insufficient Shards to craft charges.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="charms-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080a10]/88 p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-xs border border-[#c89e52]/60 bg-[#111420] p-6 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b3145] pb-4">
          <div>
            <h2
              id="charms-modal-title"
              className="font-display text-xl font-semibold tracking-[0.16em] text-[#f3ede0]"
            >
              BENCH LOADOUT &amp; SATCHEL
            </h2>
            <p className="mt-0.5 text-xs text-[#a9a190]">
              Attune Crests, craft sub-weapon Tools, string Rosaries, and socket Charms.
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="font-mono-num text-sm font-semibold text-[#f2c96d]">
              {meta.shards} <span className="text-xs font-normal text-[#b5ae9d]">Shards</span>
            </div>
            <div className="font-mono-num text-sm font-semibold text-[#fda4af]">
              {economy.looseRosaries} <span className="text-xs font-normal text-[#b5ae9d]">Rosaries</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xs border border-[#3a4158] px-3.5 py-1.5 text-xs font-medium text-[#e3dbc9] hover:border-[#c89e52]"
            >
              Close [U]
            </button>
          </div>
        </div>

        {/* Bench Section Tabs */}
        <div className="mt-3.5 flex flex-wrap gap-2 border-b border-[#252b3d] pb-3">
          <button
            type="button"
            onClick={() => {
              setTab('charms');
              setNotice('');
            }}
            className={`cursor-pointer rounded-xs border px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'charms'
                ? 'border-[#f2c96d] bg-[#2a2214] text-[#f7dca0]'
                : 'border-[#2f364b] bg-[#161a28] text-[#b4ac9b] hover:text-[#ece6d8]'
            }`}
          >
            Charms &amp; Notches ({used}/{meta.maxNotches})
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('crests');
              setNotice('');
            }}
            className={`cursor-pointer rounded-xs border px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'crests'
                ? 'border-[#f2c96d] bg-[#2a2214] text-[#f7dca0]'
                : 'border-[#2f364b] bg-[#161a28] text-[#b4ac9b] hover:text-[#ece6d8]'
            }`}
          >
            Crests &amp; Tools
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('rosaries');
              setNotice('');
            }}
            className={`cursor-pointer rounded-xs border px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === 'rosaries'
                ? 'border-[#f2c96d] bg-[#2a2214] text-[#f7dca0]'
                : 'border-[#2f364b] bg-[#161a28] text-[#b4ac9b] hover:text-[#ece6d8]'
            }`}
          >
            Rosary Stringing &amp; Vessel
          </button>
        </div>

        {notice && (
          <p className="mt-3 text-xs font-medium text-[#f2c96d]" role="status">
            {notice}
          </p>
        )}

        {tab === 'charms' && (
          <>
            {/* Notch Bar & Upgrade */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#252b3d] pb-3.5">
              <div className="flex items-center gap-3">
                <span className="text-xs uppercase tracking-[0.16em] text-[#b5ae9d]">Notches</span>
                <div className="flex items-center gap-1.5" aria-label={`Notches ${used} of ${meta.maxNotches}`}>
                  {Array.from({ length: meta.maxNotches }).map((_, idx) => (
                    <span
                      key={idx}
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 rotate-45 border ${
                        idx < used
                          ? 'border-[#f7dca0] bg-[#f2c96d]'
                          : 'border-[#5a637d] bg-[#161a28]'
                      }`}
                    />
                  ))}
                </div>
                <span className="font-mono-num text-xs text-[#e6decb]">
                  {used}/{meta.maxNotches}
                </span>
              </div>

              {notchCost !== null ? (
                <button
                  type="button"
                  onClick={handleBuyNotch}
                  className={`cursor-pointer whitespace-nowrap rounded-xs border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    meta.shards >= notchCost
                      ? 'border-[#f2c96d]/75 bg-[#2a2315] text-[#f7dca0] hover:bg-[#3a301c]'
                      : 'border-[#31374a] bg-[#161a28] text-[#7c8398]'
                  }`}
                >
                  Expand Notch · {notchCost} Shards
                </button>
              ) : (
                <span className="text-xs tracking-wider text-[#f2c96d]">Max Notches Unlocked</span>
              )}
            </div>

            {/* Active Build Summary */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#b8b09e] font-mono-num">
              <span>Reach {Math.round(mods.reachMult * 100)}%</span>
              <span>·</span>
              <span>Damage {Math.round(mods.nailDamageMult * 100)}%</span>
              <span>·</span>
              <span>Silk Gain {Math.round(mods.silkGainMult * 100)}%</span>
              <span>·</span>
              <span>Max Masks {5 + mods.extraMaxMasks + economy.permanentBonusMasks}{mods.bonusDewMasks > 0 ? ` (+${mods.bonusDewMasks} Dew)` : ''}</span>
              <span>·</span>
              <span>Bind {mods.bindDuration.toFixed(2)}s</span>
            </div>

            {/* Charm Grid */}
            <div className="mt-3 grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
              {CHARMS.map((charm) => {
                const owned = meta.unlockedCharmIds.includes(charm.id);
                const equipped = meta.equippedCharmIds.includes(charm.id);

                return (
                  <button
                    key={charm.id}
                    type="button"
                    onClick={() => handleCardAction(charm)}
                    className={`cursor-pointer flex items-start gap-3 rounded-xs border p-3 text-left transition-colors ${
                      equipped
                        ? 'border-[#f2c96d]/85 bg-[#231e14]'
                        : owned
                          ? 'border-[#2f364b] bg-[#161a29] hover:border-[#c89e52]/65'
                          : 'border-[#252a3a] bg-[#10131e] hover:border-[#8e7442]'
                    }`}
                  >
                    <CharmCrest charm={charm} equipped={equipped} owned={owned} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className={`font-display text-sm font-semibold ${equipped ? 'text-[#f7dca0]' : owned ? 'text-[#ece6d8]' : 'text-[#9aa1b4]'}`}>
                          {charm.name}
                        </span>
                        <span className="font-mono-num text-[11px] text-[#c89e52]">
                          {Array.from({ length: charm.notches }).map(() => '◆').join('')}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-[#a9a190]">{charm.description}</p>
                      <div className="mt-1.5 text-[11px] font-semibold tracking-wide">
                        {equipped ? (
                          <span className="text-[#f2c96d]">EQUIPPED</span>
                        ) : owned ? (
                          <span className="text-[#8d96ad]">CLICK TO EQUIP</span>
                        ) : (
                          <span className={meta.shards >= charm.shardCost ? 'text-[#f2c96d]' : 'text-[#737a90]'}>
                            FORGE · {charm.shardCost} SHARDS
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === 'crests' && (
          <div className="mt-4 flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-1">
            {/* Crests Selection */}
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c89e52]">
                Needle Crest Movesets
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {CRESTS.map((crest) => {
                  const active = loadout.equippedCrest === crest.id;
                  return (
                    <button
                      key={crest.id}
                      type="button"
                      onClick={() => {
                        onEquipCrest(crest.id);
                        setNotice(`Attuned ${crest.name}.`);
                      }}
                      className={`cursor-pointer flex flex-col gap-1.5 rounded-xs border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-[#f2c96d] bg-[#241d12]'
                          : 'border-[#2f364b] bg-[#161a29] hover:border-[#c89e52]/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold" style={{ color: crest.accent }}>
                          {crest.name}
                        </span>
                        {active && (
                          <span className="text-[10px] font-semibold tracking-wider text-[#f2c96d]">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-medium text-[#e4dccb]">{crest.subtitle}</div>
                      <p className="text-xs leading-snug text-[#a59d8d]">{crest.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Craftable Sub-Weapon Tools */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#c89e52]">
                    Craftable Sub-Weapon Tools (2 Satchel Slots · Use with [F])
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className="text-[#a9a190]">Assigning to:</span>
                    {([0, 1] as const).map((slotIdx) => {
                      const assignedId = loadout.equippedTools[slotIdx];
                      const assignedTool = TOOLS.find((t) => t.id === assignedId);
                      return (
                        <button
                          key={slotIdx}
                          type="button"
                          onClick={() => setSelectedSlot(slotIdx)}
                          className={`cursor-pointer rounded-xs border px-2.5 py-1 text-xs font-semibold ${
                            selectedSlot === slotIdx
                              ? 'border-[#f2c96d] bg-[#2b2213] text-[#f7dca0]'
                              : 'border-[#333a4f] bg-[#171c2b] text-[#b4ac9b]'
                          }`}
                        >
                          Slot [{slotIdx + 1}]: {assignedTool ? assignedTool.name : 'Empty'}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleReplenish}
                  className="cursor-pointer whitespace-nowrap rounded-xs border border-[#f2c96d]/75 bg-[#2a2315] px-3.5 py-1.5 text-xs font-semibold text-[#f7dca0] hover:bg-[#3a301c]"
                >
                  Craft &amp; Refill Charges (Shell Shards)
                </button>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {TOOLS.map((tool) => {
                  const slotIdx = loadout.equippedTools.indexOf(tool.id);
                  const cur = loadout.toolCharges[tool.id] ?? 0;
                  const max = maxCharges[tool.id];
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        onAssignTool(selectedSlot, tool.id);
                        setNotice(`Assigned ${tool.name} to Tool Slot [${selectedSlot + 1}].`);
                      }}
                      className={`cursor-pointer flex flex-col gap-1.5 rounded-xs border p-3.5 text-left transition-colors ${
                        slotIdx !== -1
                          ? 'border-[#f2c96d]/85 bg-[#201c15]'
                          : 'border-[#2f364b] bg-[#161a29] hover:border-[#c89e52]/65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold" style={{ color: tool.accent }}>
                          {tool.name}
                        </span>
                        <span className="font-mono-num text-xs font-semibold text-[#ece6d8]">
                          {cur}/{max}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium text-[#d6cebd]">{tool.subtitle}</div>
                      <p className="text-xs leading-snug text-[#a59d8d]">{tool.description}</p>
                      <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num">
                        <span className="text-[#9e9686]">Refill: {tool.shardCostPerCharge} Shards/charge</span>
                        {slotIdx !== -1 ? (
                          <span className="font-semibold text-[#f2c96d]">SLOT [{slotIdx + 1}]</span>
                        ) : (
                          <span className="text-[#8e97ad]">ASSIGN TO SLOT [{selectedSlot + 1}]</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {tab === 'rosaries' && (
          <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xs border border-[#2f364b] bg-[#161a29] p-4">
                <div className="text-[11px] uppercase tracking-[0.16em] text-[#fda4af]">
                  Rosary Bead Pouch
                </div>
                <div className="mt-2 flex items-baseline gap-4 font-mono-num">
                  <div>
                    <div className="text-2xl font-bold text-[#fda4af]">{economy.looseRosaries}</div>
                    <div className="text-[11px] text-[#a9a190]">Loose Beads (Dropped on Death)</div>
                  </div>
                  <div className="h-8 w-px bg-[#2c3347]" />
                  <div>
                    <div className="text-2xl font-bold text-[#f2c96d]">{economy.rosaryNecklaces}</div>
                    <div className="text-[11px] text-[#a9a190]">Safe Strung Necklaces ({ROSARY_NECKLACE_VALUE} ea)</div>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#a9a190]">
                  Stringing Rosaries secures them permanently across death. Unstringing returns {ROSARY_NECKLACE_VALUE} loose Rosaries cleanly for Mender Grindle&apos;s wares.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const res = onStringRosary();
                      if (res.ok) {
                        setNotice(`Strung 1 Rosary Necklace (${ROSARY_NECKLACE_VALUE} + ${ROSARY_STRING_FEE} fee).`);
                      } else {
                        setNotice(`Need ${ROSARY_NECKLACE_VALUE + ROSARY_STRING_FEE} loose Rosaries to string a Necklace.`);
                      }
                    }}
                    className={`cursor-pointer rounded-xs border px-3.5 py-2 text-xs font-semibold ${
                      economy.looseRosaries >= ROSARY_NECKLACE_VALUE + ROSARY_STRING_FEE
                        ? 'border-[#f2c96d]/80 bg-[#2a2214] text-[#f7dca0] hover:bg-[#3a2f1c]'
                        : 'border-[#31374a] bg-[#141824] text-[#788096]'
                    }`}
                  >
                    String Necklace ({ROSARY_NECKLACE_VALUE} + {ROSARY_STRING_FEE} Fee)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = onUnstringRosary();
                      if (res.ok) {
                        setNotice(`Unstrung 1 Necklace (+${ROSARY_NECKLACE_VALUE} loose Rosaries).`);
                      } else {
                        setNotice('No strung Rosary Necklaces to unstring.');
                      }
                    }}
                    className={`cursor-pointer rounded-xs border px-3.5 py-2 text-xs font-semibold ${
                      economy.rosaryNecklaces > 0
                        ? 'border-[#fda4af]/70 bg-[#291720] text-[#fecdd3] hover:bg-[#381e2b]'
                        : 'border-[#31374a] bg-[#141824] text-[#788096]'
                    }`}
                  >
                    Unstring Necklace (+{ROSARY_NECKLACE_VALUE})
                  </button>
                </div>
              </div>

              <div className="rounded-xs border border-[#2f364b] bg-[#161a29] p-4">
                <div className="text-[11px] uppercase tracking-[0.16em] text-[#93c5fd]">
                  Vessel &amp; Silk Progression
                </div>
                <div className="mt-3 space-y-3">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#ece6d8]">Mask Shards</span>
                      <span className="font-mono-num text-[#93c5fd]">
                        {economy.maskShards}/4 (+{economy.permanentBonusMasks} Bonus Masks)
                      </span>
                    </div>
                    <div className="mt-1.5 flex gap-1.5">
                      {[0, 1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className={`h-2.5 flex-1 rounded-xs border ${
                            i < economy.maskShards
                              ? 'border-[#93c5fd] bg-[#60a5fa]'
                              : 'border-[#2f374d] bg-[#111522]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-xs">
                      <span className="text-[#ece6d8]">Silk Spool Fragments</span>
                      <span className="font-mono-num text-[#f2c96d]">
                        {economy.spoolFragments}/4 (+{economy.permanentBonusSilk} Max Silk)
                      </span>
                    </div>
                    <div className="mt-1.5 flex gap-1.5">
                      {[0, 1, 2, 3].map((i) => (
                        <div
                          key={i}
                          className={`h-2.5 flex-1 rounded-xs border ${
                            i < economy.spoolFragments
                              ? 'border-[#f2c96d] bg-[#e5bd6a]'
                              : 'border-[#2f374d] bg-[#111522]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="pt-1 text-[11px] text-[#a9a190]">
                    Explore cracked masonry, fragile floors, and suspended grapple rings—or trade with Mender Grindle in the Crossroads Hub.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
