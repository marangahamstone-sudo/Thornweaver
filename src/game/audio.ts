import { soundEngine, soundSynth, type MusicIntensity, type MusicStateParams } from '../audio/SoundEngine';

export { soundEngine, soundSynth, type MusicIntensity, type MusicStateParams };

export interface AudioSettings {
  master: number;
  sfx: number;
  choir: number;
  muted: boolean;
}

export const AUDIO_SETTINGS_STORAGE_KEY = 'thornweaver_audio_settings';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  master: 0.85,
  sfx: 0.92,
  choir: 0.65,
  muted: false,
};

function clampUnit(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

export function loadAudioSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO_SETTINGS };
  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_SETTINGS };
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_AUDIO_SETTINGS };
    const obj = parsed as Record<string, unknown>;
    return {
      master: clampUnit(obj.master, DEFAULT_AUDIO_SETTINGS.master),
      sfx: clampUnit(obj.sfx, DEFAULT_AUDIO_SETTINGS.sfx),
      choir: clampUnit(obj.choir, DEFAULT_AUDIO_SETTINGS.choir),
      muted: Boolean(obj.muted),
    };
  } catch {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
}

export function saveAudioSettings(settings: AudioSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function applyAudioSettings(settings: AudioSettings): void {
  soundEngine.setMasterVolume(settings.master);
  soundEngine.setSfxVolume(settings.sfx);
  soundEngine.setChoirVolume(settings.choir);
  soundEngine.setMuted(settings.muted);
}
