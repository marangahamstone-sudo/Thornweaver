import React, { useRef, useState } from 'react';
import { createInitialCampaignProgress } from '../game/campaign';
import { createInitialLoadout } from '../game/crests';
import { createInitialEconomyProgress } from '../game/economy';
import {
  exportSaveSlotJson,
  loadSaveSlot,
  saveSaveSlot,
  validateImportedSaveJson,
  type SaveSlotData,
} from '../game/saveSystem';
import type { GameMode } from '../game/types';

interface SaveSlotsModalProps {
  onStartWithSlot: (slotData: SaveSlotData | null, slotIndex: number, mode: GameMode) => void;
  onClose: () => void;
}

export const SaveSlotsModal: React.FC<SaveSlotsModalProps> = ({ onStartWithSlot, onClose }) => {
  const [slots, setSlots] = useState<Array<SaveSlotData | null>>(() => {
    return [loadSaveSlot(0), loadSaveSlot(1), loadSaveSlot(2)];
  });
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number | null>(null);
  const [confirmMode, setConfirmMode] = useState<'classic' | 'steelsoul' | 'awakened' | null>(null);
  const [pendingDeleteSlotIdx, setPendingDeleteSlotIdx] = useState<number | null>(null);
  const [fallenWarningSlotIdx, setFallenWarningSlotIdx] = useState<number | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const targetImportSlotRef = useRef<number>(0);

  const refreshSlots = () => {
    setSlots([loadSaveSlot(0), loadSaveSlot(1), loadSaveSlot(2)]);
  };

  const handleExportSlot = (slotIdx: number) => {
    const data = slots[slotIdx];
    if (data) {
      exportSaveSlotJson(data);
    }
  };

  const handleTriggerImport = (slotIdx: number) => {
    targetImportSlotRef.current = slotIdx;
    setImportError(null);
    fileInputRef.current?.click();
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const text = evt.target?.result as string;
      if (!text) {
        setImportError('Empty save file.');
        return;
      }
      const res = validateImportedSaveJson(text);
      if (!res.valid || !res.data) {
        setImportError(res.error ?? 'Invalid save file.');
        return;
      }
      const slotIdx = targetImportSlotRef.current;
      const importedData: SaveSlotData = {
        ...res.data,
        slotIndex: slotIdx,
      };
      saveSaveSlot(importedData);
      refreshSlots();
      setImportError(null);
    };
    reader.onerror = () => setImportError('Failed to read save file.');
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportAll = () => {
    const allData = {
      slots: [loadSaveSlot(0), loadSaveSlot(1), loadSaveSlot(2)],
      exportedAt: new Date().toISOString(),
      version: '1.2.0',
    };
    const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thornweaver-all-saves-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCreateNew = (slotIdx: number, mode: GameMode, isSteel = false) => {
    const newSlot: Omit<SaveSlotData, 'checksum' | 'version' | 'timestamp'> = {
      slotIndex: slotIdx,
      isSteelSoul: isSteel,
      isDead: false,
      mode,
      campaign: createInitialCampaignProgress(),
      economy: {
        ...createInitialEconomyProgress(),
        looseRosaries: 40,
      },
      loadout: createInitialLoadout(),
      equippedCharms: ['longneedle'],
      playtimeSeconds: 0,
      completionPct: 1,
    };
    const saved = saveSaveSlot(newSlot);
    setPendingDeleteSlotIdx(null);
    setFallenWarningSlotIdx(null);
    refreshSlots();
    onStartWithSlot(saved, slotIdx, mode);
  };

  const handleConfirmDeleteSlot = (slotIdx: number) => {
    try {
      localStorage.removeItem(`thornweaver_slot_${slotIdx + 1}`);
    } catch {
      // ignore storage errors
    }
    setPendingDeleteSlotIdx(null);
    setFallenWarningSlotIdx(null);
    setSelectedSlotIdx(null);
    refreshSlots();
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}m ${s < 10 ? '0' : ''}${s}s`;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080a10]/86 p-4"
    >
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelected}
        accept=".json"
        className="hidden"
      />

      <div className="w-full max-w-2xl rounded-xs border border-[#c89e52]/55 bg-[#111420] p-7 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2b3145] pb-4">
          <h2
            id="save-modal-title"
            className="font-display text-xl font-semibold tracking-[0.16em] text-[#ece6d8]"
          >
            SELECT SAVE SLOT
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-sm border border-[#3a4158] px-3 py-1.5 text-xs font-medium text-[#d4ccb9] hover:border-[#c89e52]"
          >
            Close
          </button>
        </div>

        {importError && (
          <div className="mt-4 rounded-sm border border-[#b83b3b]/50 bg-[#2d1414] p-3 text-xs text-[#fca5a5]">
            Import Error: {importError}
          </div>
        )}

        <div className="mt-6 space-y-4">
          {[0, 1, 2].map((slotIdx) => {
            const data = slots[slotIdx];
            const isSelected = selectedSlotIdx === slotIdx;

            return (
              <div
                key={slotIdx}
                className={`rounded-sm border p-4 transition-colors ${
                  isSelected
                    ? 'border-[#f2c96d] bg-[#1a1f32]'
                    : 'border-[#2d3348] bg-[#151926] hover:border-[#c89e52]/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display text-base font-semibold tracking-wider text-[#ece6d8]">
                      Save Slot {slotIdx + 1}
                    </div>
                    {data ? (
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#b8b09f]">
                        <span>Mode: <strong className="text-[#f2c96d] uppercase">{data.mode}</strong></span>
                        <span>Biome: <strong className="text-[#ece6d8]">{data.campaign.currentRoomId}</strong></span>
                        <span>Completion: <strong className="text-[#a7f3d0]">{data.completionPct}%</strong></span>
                        <span>Playtime: <strong className="text-[#ece6d8]">{formatTime(data.playtimeSeconds)}</strong></span>
                        {data.isSteelSoul && (
                          <span className={data.isDead ? 'text-[#fca5a5] font-semibold' : 'text-[#f59e0b]'}>
                            {data.isDead ? '★ Steel Soul (Fallen Dead)' : '★ Steel Soul Active'}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="mt-1 text-xs text-[#8a8272]">Empty Expedition Slot</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {data ? (
                      pendingDeleteSlotIdx === slotIdx ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-medium text-[#fca5a5]">Delete Slot {slotIdx + 1}?</span>
                          <button
                            type="button"
                            onClick={() => handleConfirmDeleteSlot(slotIdx)}
                            className="cursor-pointer rounded-sm bg-[#b83b3b] px-3 py-1.5 text-xs font-semibold text-[#f7f2e7] hover:bg-[#c94545]"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteSlotIdx(null)}
                            className="cursor-pointer rounded-sm border border-[#3a4158] px-2.5 py-1.5 text-xs text-[#b8b09f] hover:border-[#c89e52]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : fallenWarningSlotIdx === slotIdx ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs text-[#fca5a5]">
                            Steel Soul record fallen — export or overwrite.
                          </span>
                          <button
                            type="button"
                            onClick={() => handleExportSlot(slotIdx)}
                            className="cursor-pointer rounded-sm border border-[#c89e52]/65 bg-[#1a1f30] px-3 py-1.5 text-xs font-medium text-[#f2c96d] hover:border-[#f2c96d]"
                          >
                            Export .json
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteSlotIdx(slotIdx)}
                            className="cursor-pointer rounded-sm bg-[#b83b3b] px-3 py-1.5 text-xs font-semibold text-[#f7f2e7] hover:bg-[#c94545]"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setFallenWarningSlotIdx(null)}
                            className="cursor-pointer rounded-sm border border-[#3a4158] px-2.5 py-1.5 text-xs text-[#b8b09f] hover:border-[#c89e52]"
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              if (data.isSteelSoul && data.isDead) {
                                setFallenWarningSlotIdx(slotIdx);
                                return;
                              }
                              onStartWithSlot(data, slotIdx, (data.mode as GameMode) || 'expedition');
                            }}
                            className={`cursor-pointer rounded-sm border px-4 py-2 text-xs font-semibold transition-colors ${
                              data.isSteelSoul && data.isDead
                                ? 'border-[#b83b3b]/60 bg-[#2d1414] text-[#fca5a5] hover:border-[#f87171]'
                                : 'border-[#e5bd6f]/80 bg-[#a83232] text-[#fbf6eb] hover:bg-[#bd3d3d]'
                            }`}
                          >
                            {data.isSteelSoul && data.isDead ? 'Fallen' : 'Continue'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportSlot(slotIdx)}
                            className="cursor-pointer rounded-sm border border-[#3a4158] bg-[#1a1f30] px-3 py-2 text-xs font-medium text-[#ece6d8] hover:border-[#c89e52]"
                          >
                            Export .json
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTriggerImport(slotIdx)}
                            className="cursor-pointer rounded-sm border border-[#3a4158] bg-[#1a1f30] px-3 py-2 text-xs font-medium text-[#ece6d8] hover:border-[#c89e52]"
                          >
                            Import .json
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setFallenWarningSlotIdx(null);
                              setPendingDeleteSlotIdx(slotIdx);
                            }}
                            className="cursor-pointer rounded-sm border border-[#b83b3b]/40 bg-transparent px-2.5 py-2 text-xs text-[#fca5a5] hover:bg-[#b83b3b]/20"
                            title="Delete Slot"
                          >
                            ✕
                          </button>
                        </>
                      )
                    ) : (
                      <>
                        {isSelected && confirmMode ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-[#f2c96d]">Select Mode:</span>
                            <button
                              type="button"
                              onClick={() => handleCreateNew(slotIdx, 'expedition', false)}
                              className="cursor-pointer rounded-sm bg-[#b83b3b] px-3 py-1.5 text-xs font-semibold text-[#f7f2e7] hover:bg-[#c94545]"
                            >
                              Classic
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCreateNew(slotIdx, 'expedition', true)}
                              className="cursor-pointer rounded-sm bg-[#d97706] px-3 py-1.5 text-xs font-semibold text-[#fff] hover:bg-[#f59e0b]"
                            >
                              Steel Soul
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedSlotIdx(null)}
                              className="cursor-pointer rounded-sm border border-[#3a4158] px-2 py-1.5 text-xs text-[#b8b09f]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedSlotIdx(slotIdx);
                                setConfirmMode('classic');
                              }}
                              className="cursor-pointer rounded-sm border border-[#c89e52]/70 bg-[#1a1f30] px-4 py-2 text-xs font-semibold text-[#f2c96d] hover:border-[#f2c96d]"
                            >
                              New Expedition
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTriggerImport(slotIdx)}
                              className="cursor-pointer rounded-sm border border-[#3a4158] bg-[#1a1f30] px-3 py-2 text-xs font-medium text-[#ece6d8] hover:border-[#c89e52]"
                            >
                              Import .json
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-7 flex items-center justify-between border-t border-[#2b3145] pt-4">
          <button
            type="button"
            onClick={handleExportAll}
            className="cursor-pointer rounded-sm border border-[#3a4158] bg-[#1a1f30] px-4 py-2.5 text-xs font-semibold text-[#ece6d8] hover:border-[#c89e52]"
          >
            Export All Saves &amp; Badges (.json)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-sm border border-[#e5bd6f]/70 bg-[#b83b3b] px-6 py-2.5 text-xs font-semibold text-[#f7f2e7] hover:bg-[#c94545]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
