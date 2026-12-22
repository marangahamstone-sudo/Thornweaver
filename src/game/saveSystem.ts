import type { CharmId } from './charms';
import type { ToolId } from './types';
import type { CrestLoadoutState } from './crests';
import type { EconomyProgress } from './economy';
import type { CampaignProgress } from './campaign';

export interface SaveSlotData {
  slotIndex: number;
  version: string;
  timestamp: number;
  isSteelSoul: boolean;
  isDead: boolean;
  mode: string;
  campaign: CampaignProgress;
  economy: EconomyProgress;
  loadout: CrestLoadoutState;
  equippedCharms: CharmId[];
  playtimeSeconds: number;
  completionPct: number;
  checksum: string;
}

export const SAVE_SLOT_KEYS = [
  'thornweaver_slot_1',
  'thornweaver_slot_2',
  'thornweaver_slot_3',
] as const;

export function computeSaveChecksum(
  data: Omit<SaveSlotData, 'checksum' | 'version' | 'timestamp'>
): string {
  const str = JSON.stringify({
    slotIndex: data.slotIndex,
    isSteelSoul: data.isSteelSoul,
    isDead: data.isDead,
    campaign: data.campaign,
    economy: data.economy,
    playtimeSeconds: data.playtimeSeconds,
  });
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return `tw_chk_${Math.abs(hash).toString(16)}`;
}

export function loadSaveSlot(slotIdx: number): SaveSlotData | null {
  if (slotIdx < 0 || slotIdx >= SAVE_SLOT_KEYS.length) return null;
  try {
    const raw = localStorage.getItem(SAVE_SLOT_KEYS[slotIdx]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SaveSlotData;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSaveSlot(data: Omit<SaveSlotData, 'checksum' | 'version' | 'timestamp'>): SaveSlotData {
  const fullData: SaveSlotData = {
    ...data,
    version: '1.2.0',
    timestamp: Date.now(),
    checksum: '',
  };
  fullData.checksum = computeSaveChecksum(fullData);
  if (data.slotIndex >= 0 && data.slotIndex < SAVE_SLOT_KEYS.length) {
    try {
      localStorage.setItem(SAVE_SLOT_KEYS[data.slotIndex], JSON.stringify(fullData));
    } catch {
      // ignore storage errors
    }
  }
  return fullData;
}

export function exportSaveSlotJson(slotData: SaveSlotData): void {
  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `hollow-silk-slot${slotData.slotIndex + 1}-${dateStr}.json`;
  const blob = new Blob([JSON.stringify(slotData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function validateImportedSaveJson(rawText: string): { valid: boolean; data?: SaveSlotData; error?: string } {
  try {
    const parsed = JSON.parse(rawText) as SaveSlotData;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.slotIndex !== 'number') {
      return { valid: false, error: 'Invalid save JSON structure.' };
    }
    const expectedChecksum = computeSaveChecksum({
      slotIndex: parsed.slotIndex,
      isSteelSoul: parsed.isSteelSoul,
      isDead: parsed.isDead,
      mode: parsed.mode,
      campaign: parsed.campaign,
      economy: parsed.economy,
      loadout: parsed.loadout,
      equippedCharms: parsed.equippedCharms,
      playtimeSeconds: parsed.playtimeSeconds,
      completionPct: parsed.completionPct,
    });
    if (parsed.checksum && parsed.checksum !== expectedChecksum) {
      return { valid: false, error: 'Save file checksum mismatch (corrupted or tampered data).' };
    }
    return { valid: true, data: parsed };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : 'Failed to parse JSON file.' };
  }
}
