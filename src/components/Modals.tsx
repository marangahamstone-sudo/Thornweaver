import React, { useEffect, useMemo, useState } from 'react';
import type { AudioSettings } from '../game/audio';
import { getCharmDef, type CharmId } from '../game/charms';
import { GODOT_EXPORT_FILES } from '../game/godotExport';
import {
  DEFAULT_KEYBINDS,
  findKeybindConflicts,
  formatKeybindLabel,
  KEYBIND_META,
  type KeybindAction,
  type KeybindMap,
} from '../game/keybinds';
import { formatPrecisionTime } from '../game/pantheon';
import { formatClearTime } from '../game/rules';
import type { GameOutcome, RunStats } from '../game/types';
import type { VoiceStatus } from '../game/wakeWord';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSaveSlots: () => void;
  onOpenCharms: () => void;
  onOpenTrials: () => void;
  onOpenCodex: () => void;
  onOpenConfig: () => void;
  onTitle: () => void;
  touchMode: 'auto' | 'on' | 'off';
  onChangeTouchMode: (mode: 'auto' | 'on' | 'off') => void;
  showControls: boolean;
  onToggleControls: () => void;
  roomName: string;
  playtimeSeconds: number;
  completionPct: number;
  maxCombo: number;
  isSteelSoul: boolean;
  audioSettings: AudioSettings;
  onUpdateAudioSettings: (next: AudioSettings) => void;
  keybinds: KeybindMap;
  onChangeKeybind: (action: KeybindAction, code: string) => void;
  onResetKeybinds: () => void;
  onCapturingKeybindChange?: (capturing: boolean) => void;
}

function formatPlaytime(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

const SpeakerIcon: React.FC<{ muted: boolean }> = ({ muted }) => (
  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
    {muted ? (
      <>
        <line x1="22" y1="9" x2="16" y2="15" />
        <line x1="16" y1="9" x2="22" y2="15" />
      </>
    ) : (
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
    )}
  </svg>
);

interface GoldSliderRowProps {
  label: string;
  value: number;
  muted: boolean;
  onMuteClick: () => void;
  onChange: (val: number) => void;
}

const GoldSliderRow: React.FC<GoldSliderRowProps> = ({
  label,
  value,
  muted,
  onMuteClick,
  onChange,
}) => {
  const effectivePct = muted ? 0 : Math.round(value * 100);
  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        onClick={onMuteClick}
        title={muted || value <= 0 ? `Unmute ${label}` : `Mute ${label}`}
        className={`cursor-pointer flex h-6 w-6 shrink-0 items-center justify-center rounded-xs border transition-colors ${
          muted || value <= 0
            ? 'border-[#b83b3b]/60 bg-[#2a1518] text-[#fca5a5]'
            : 'border-[#3a4158] bg-[#1a1f30] text-[#c89e52] hover:border-[#f2c96d]'
        }`}
      >
        <SpeakerIcon muted={muted || value <= 0} />
      </button>
      <span className="w-24 shrink-0 text-[11px] font-medium text-[#d9d1c0]">{label}</span>
      <div className="relative flex flex-1 items-center">
        <div className="pointer-events-none h-1.5 w-full overflow-hidden rounded-xs bg-[#0b0d14] ring-1 ring-inset ring-[#2b3145]">
          <div
            className="h-full bg-[#c89e52] transition-[width] duration-75"
            style={{ width: `${effectivePct}%` }}
          />
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          aria-label={`${label} Volume`}
          value={muted ? 0 : value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="absolute inset-0 h-5 w-full cursor-pointer opacity-0"
        />
      </div>
      <span className="w-9 shrink-0 text-right font-mono-num text-[11px] font-semibold text-[#f2c96d]">
        {effectivePct}%
      </span>
    </div>
  );
};

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onOpenSaveSlots,
  onOpenCharms,
  onOpenTrials,
  onOpenCodex,
  onOpenConfig,
  onTitle,
  touchMode,
  onChangeTouchMode,
  showControls,
  onToggleControls,
  roomName,
  playtimeSeconds,
  completionPct,
  maxCombo,
  isSteelSoul,
  audioSettings,
  onUpdateAudioSettings,
  keybinds,
  onChangeKeybind,
  onResetKeybinds,
  onCapturingKeybindChange,
}) => {
  const [activeTab, setActiveTab] = useState<'expedition' | 'controls'>('expedition');
  const [confirmRestart, setConfirmRestart] = useState(false);
  const [listeningAction, setListeningAction] = useState<KeybindAction | null>(null);
  const [preMuteLevels, setPreMuteLevels] = useState<{ sfx: number; choir: number }>({
    sfx: audioSettings.sfx > 0 ? audioSettings.sfx : 0.92,
    choir: audioSettings.choir > 0 ? audioSettings.choir : 0.65,
  });

  const conflicts = useMemo(() => findKeybindConflicts(keybinds), [keybinds]);
  const loadoutKeyLabel = formatKeybindLabel(keybinds.loadout || DEFAULT_KEYBINDS.loadout);
  const codexKeyLabel = formatKeybindLabel(keybinds.codex || DEFAULT_KEYBINDS.codex);

  useEffect(() => {
    onCapturingKeybindChange?.(listeningAction !== null);
    return () => {
      if (listeningAction !== null) onCapturingKeybindChange?.(false);
    };
  }, [listeningAction, onCapturingKeybindChange]);

  useEffect(() => {
    if (!listeningAction) return;

    const handleCaptureKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape' || e.key === 'Escape') {
        setListeningAction(null);
        return;
      }
      onChangeKeybind(listeningAction, e.code);
      setListeningAction(null);
    };

    const handleCaptureMouse = (e: MouseEvent) => {
      if (e.button === 0 || e.button === 2) {
        const target = e.target as HTMLElement | null;
        if (target?.dataset.keybindCancel === 'true') {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        onChangeKeybind(listeningAction, e.button === 0 ? 'Mouse0' : 'Mouse2');
        setListeningAction(null);
      }
    };

    const suppressContext = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', handleCaptureKey, { capture: true });
    window.addEventListener('mousedown', handleCaptureMouse, { capture: true });
    window.addEventListener('contextmenu', suppressContext, { capture: true });
    return () => {
      window.removeEventListener('keydown', handleCaptureKey, { capture: true });
      window.removeEventListener('mousedown', handleCaptureMouse, { capture: true });
      window.removeEventListener('contextmenu', suppressContext, { capture: true });
    };
  }, [listeningAction, onChangeKeybind]);

  const handleToggleChannelMute = (channel: 'sfx' | 'choir') => {
    if (audioSettings[channel] > 0) {
      setPreMuteLevels((prev) => ({ ...prev, [channel]: audioSettings[channel] }));
      onUpdateAudioSettings({ ...audioSettings, [channel]: 0 });
    } else {
      onUpdateAudioSettings({
        ...audioSettings,
        [channel]: preMuteLevels[channel] > 0 ? preMuteLevels[channel] : channel === 'sfx' ? 0.92 : 0.65,
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#080a10]/86 p-3 sm:p-4"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-xs border border-[#c89e52]/55 bg-[#111420] p-5 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl">
        {/* Gothic Header with Gold Diamond Divider */}
        <div className="text-center">
          <h2
            id="pause-title"
            className="font-display text-xl sm:text-2xl font-semibold uppercase tracking-[0.2em] text-[#ece6d8]"
          >
            EXPEDITION PAUSED
          </h2>
          <div className="mt-2 flex items-center justify-center gap-3" aria-hidden="true">
            <span className="h-px flex-1 max-w-[110px] bg-gradient-to-r from-transparent to-[#c89e52]/70" />
            <span className="h-2 w-2 rotate-45 border border-[#e5bd6f] bg-[#1a1f30]" />
            <span className="h-px flex-1 max-w-[110px] bg-gradient-to-l from-transparent to-[#c89e52]/70" />
          </div>
        </div>

        {/* Live Run Stats Strip */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#2b3145] bg-[#151926] px-3 py-2 text-[11px]">
          <div className="min-w-0">
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8f8778]">
              Biome / Room
            </div>
            <div className="truncate font-display text-xs font-semibold text-[#ece6d8] max-w-[155px]">
              {roomName}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8f8778]">
              Playtime
            </div>
            <div className="font-mono-num text-xs font-semibold text-[#ece6d8]">
              {formatPlaytime(playtimeSeconds)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8f8778]">
              Completion
            </div>
            <div className="font-mono-num text-xs font-semibold text-[#a7f3d0]">
              {Math.max(0, Math.min(100, Math.round(completionPct)))}%
            </div>
          </div>
          <div className="text-center">
            <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[#8f8778]">
              Max Combo
            </div>
            <div className="font-mono-num text-xs font-semibold text-[#f2c96d]">
              {maxCombo}
            </div>
          </div>
          <div
            className={`rounded-xs border px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.14em] ${
              isSteelSoul
                ? 'border-[#f59e0b]/70 bg-[#2b1d09] text-[#fbbf24]'
                : 'border-[#c89e52]/45 bg-[#1b1f2e] text-[#d6cec0]'
            }`}
          >
            {isSteelSoul ? '★ STEEL SOUL' : 'CLASSIC'}
          </div>
        </div>

        {/* Two-Tab Switcher */}
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-sm border border-[#2b3145] bg-[#0c0f18] p-1">
          <button
            type="button"
            onClick={() => {
              setListeningAction(null);
              setActiveTab('expedition');
            }}
            className={`cursor-pointer rounded-xs px-3 py-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
              activeTab === 'expedition'
                ? 'border border-[#e5bd6f]/65 bg-[#a83232] text-[#fbf6eb]'
                : 'border border-transparent text-[#a9a190] hover:text-[#ece6d8]'
            }`}
          >
            EXPEDITION
          </button>
          <button
            type="button"
            onClick={() => {
              setConfirmRestart(false);
              setActiveTab('controls');
            }}
            className={`cursor-pointer rounded-xs px-3 py-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors ${
              activeTab === 'controls'
                ? 'border border-[#e5bd6f]/65 bg-[#a83232] text-[#fbf6eb]'
                : 'border border-transparent text-[#a9a190] hover:text-[#ece6d8]'
            }`}
          >
            CONTROLS &amp; AUDIO
          </button>
        </div>

        {/* Tab Content (scrollable only if viewport is unusually short) */}
        <div className="mt-3.5 min-h-0 flex-1 overflow-y-auto pr-0.5">
          {activeTab === 'expedition' ? (
            <div className="space-y-2.5">
              {/* Primary Full-Width Resume Button */}
              <button
                type="button"
                onClick={onResume}
                className="cursor-pointer w-full rounded-sm border border-[#e5bd6f] bg-[#a83232] px-5 py-2.5 font-display text-sm font-semibold uppercase tracking-[0.16em] text-[#fbf6eb] shadow-md transition-colors hover:bg-[#bd3d3d]"
              >
                Resume
              </button>

              {/* Balanced 2-Column Secondary Actions */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenCharms}
                  className="cursor-pointer flex items-center justify-between gap-2 rounded-sm border border-[#c89e52]/55 bg-[#1a1f30] px-3 py-2 text-xs font-medium text-[#f2c96d] transition-colors hover:border-[#f2c96d]"
                >
                  <span className="truncate">Charms &amp; Notches</span>
                  <span className="shrink-0 rounded-xs border border-[#c89e52]/40 bg-[#111420] px-1.5 py-0.5 font-mono-num text-[10px] text-[#f2c96d]">
                    {loadoutKeyLabel}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenSaveSlots}
                  className="cursor-pointer truncate rounded-sm border border-[#c89e52]/55 bg-[#1a1f30] px-3 py-2 text-left text-xs font-medium text-[#f2c96d] transition-colors hover:border-[#f2c96d]"
                >
                  Save Slots &amp; Export (.json)
                </button>
                <button
                  type="button"
                  onClick={onOpenCodex}
                  className="cursor-pointer flex items-center justify-between gap-2 rounded-sm border border-[#c89e52]/40 bg-[#1a1f30] px-3 py-2 text-xs font-medium text-[#ece6d8] transition-colors hover:border-[#f2c96d]"
                >
                  <span className="truncate">Codex &amp; Lore</span>
                  <span className="shrink-0 rounded-xs border border-[#3a4158] bg-[#111420] px-1.5 py-0.5 font-mono-num text-[10px] text-[#b5ae9d]">
                    {codexKeyLabel}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onOpenTrials}
                  className="cursor-pointer truncate rounded-sm border border-[#c89e52]/40 bg-[#1a1f30] px-3 py-2 text-left text-xs font-medium text-[#ece6d8] transition-colors hover:border-[#f2c96d]"
                >
                  Sanctum Trials
                </button>
                <button
                  type="button"
                  onClick={onOpenConfig}
                  className="cursor-pointer truncate rounded-sm border border-[#3a4158] bg-[#1a1f30] px-3 py-2 text-left text-xs font-medium text-[#ece6d8] transition-colors hover:border-[#c89e52]/70"
                >
                  Wake Word &amp; Godot 4
                </button>

                {confirmRestart ? (
                  <div className="flex items-center gap-1.5 rounded-sm border border-[#b83b3b]/80 bg-[#2a1417] px-2 py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRestart(false);
                        onRestart();
                      }}
                      className="cursor-pointer flex-1 truncate rounded-xs bg-[#a83232] px-2 py-1 text-[11px] font-semibold text-[#fbf6eb] hover:bg-[#bd3d3d]"
                    >
                      Confirm Restart?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRestart(false)}
                      className="cursor-pointer shrink-0 rounded-xs border border-[#3a4158] px-2 py-1 text-[11px] text-[#b5ae9d] hover:text-[#ece6d8]"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmRestart(true)}
                    className="cursor-pointer truncate rounded-sm border border-[#b83b3b]/50 bg-[#1a1f30] px-3 py-2 text-left text-xs font-medium text-[#fca5a5] transition-colors hover:border-[#f87171] hover:bg-[#2a1417]"
                  >
                    Restart Climb
                  </button>
                )}
              </div>

              {/* Compact 2-Column Counter Legend */}
              <div className="rounded-sm border border-[#2b3145] bg-[#151926] px-3 py-2.5">
                <div className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c89e52]">
                  COUNTER LEGEND
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-[11px] leading-snug">
                  <div className="flex items-start gap-2">
                    <svg viewBox="0 0 16 16" className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true">
                      <circle cx="8" cy="8" r="5.5" fill="#e11d48" stroke="#3b0716" strokeWidth="1.4" />
                      <circle cx="6.2" cy="6.2" r="1.4" fill="#ffe4ec" />
                    </svg>
                    <div>
                      <div className="font-semibold text-[#fda4af]">Loose Rosaries</div>
                      <div className="text-[10px] text-[#9e9686]">
                        Merchant coin; drops in Classic Cocoon on death.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg viewBox="0 0 16 16" className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true">
                      <circle cx="8" cy="8" r="6" fill="none" stroke="#c89e52" strokeWidth="1.8" />
                      <circle cx="8" cy="8" r="3.6" fill="#e11d48" stroke="#18120a" strokeWidth="1" />
                      <circle cx="6.8" cy="6.8" r="1" fill="#fff0f5" />
                    </svg>
                    <div>
                      <div className="font-semibold text-[#f5d08a]">Strung Rosaries</div>
                      <div className="text-[10px] text-[#9e9686]">
                        Safe currency protected from death loss.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg viewBox="0 0 16 16" className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true">
                      <polygon points="8,1 13.5,8 8,15 2.5,8" fill="#f2c96d" stroke="#18120a" strokeWidth="1.3" />
                    </svg>
                    <div>
                      <div className="font-semibold text-[#f2c96d]">Shards &amp; Relics</div>
                      <div className="text-[10px] text-[#9e9686]">
                        Crafts Tool refills at Shrines &amp; unlocks Notches.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <svg viewBox="0 0 16 16" className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true">
                      <path
                        d="M8 1.5 L13.5 5 L12 11.5 L8 14.5 L4 11.5 L2.5 5 Z"
                        fill="#ece6d8"
                        stroke="#111420"
                        strokeWidth="1.2"
                      />
                      <circle cx="8" cy="7.5" r="1.8" fill="#a83232" />
                    </svg>
                    <div>
                      <div className="font-semibold text-[#ece6d8]">Spire Score</div>
                      <div className="text-[10px] text-[#9e9686]">
                        High-score tally from trials, parries, and combos.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-center pt-0.5">
                <button
                  type="button"
                  onClick={onTitle}
                  className="cursor-pointer rounded-sm border border-[#2b3145] bg-transparent px-4 py-1.5 text-xs font-medium text-[#a9a190] transition-colors hover:border-[#c89e52]/50 hover:text-[#ece6d8]"
                >
                  Return to Title
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Persistent Audio Volume Mixer */}
              <div className="rounded-sm border border-[#2b3145] bg-[#151926] p-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c89e52]">
                    AUDIO MIXER
                  </span>
                  {audioSettings.muted && (
                    <span className="rounded-xs border border-[#b83b3b]/60 bg-[#2a1417] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#fca5a5]">
                      Muted
                    </span>
                  )}
                </div>
                <div className="mt-2.5 space-y-2">
                  <GoldSliderRow
                    label="Master"
                    value={audioSettings.master}
                    muted={audioSettings.muted}
                    onMuteClick={() =>
                      onUpdateAudioSettings({ ...audioSettings, muted: !audioSettings.muted })
                    }
                    onChange={(val) =>
                      onUpdateAudioSettings({
                        ...audioSettings,
                        master: val,
                        muted: val <= 0 ? true : false,
                      })
                    }
                  />
                  <GoldSliderRow
                    label="SFX"
                    value={audioSettings.sfx}
                    muted={audioSettings.muted || audioSettings.sfx <= 0}
                    onMuteClick={() => handleToggleChannelMute('sfx')}
                    onChange={(val) => onUpdateAudioSettings({ ...audioSettings, sfx: val })}
                  />
                  <GoldSliderRow
                    label="Ambient Choir"
                    value={audioSettings.choir}
                    muted={audioSettings.muted || audioSettings.choir <= 0}
                    onMuteClick={() => handleToggleChannelMute('choir')}
                    onChange={(val) => onUpdateAudioSettings({ ...audioSettings, choir: val })}
                  />
                </div>
              </div>

              {/* Touch Controls & HUD Overlay Row */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[#2b3145] bg-[#151926] px-3 py-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#b5ae9d]">Virtual Touch</span>
                  <div className="flex gap-0.5 rounded-xs border border-[#2b3145] bg-[#0b0d14] p-0.5">
                    {(['auto', 'on', 'off'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChangeTouchMode(m)}
                        className={`cursor-pointer rounded-xs px-2 py-0.5 text-[10px] font-semibold uppercase transition-colors ${
                          touchMode === m
                            ? 'bg-[#a83232] text-[#fbf6eb]'
                            : 'text-[#9c9484] hover:text-[#ece6d8]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleControls}
                  className={`cursor-pointer rounded-xs border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide transition-colors ${
                    showControls
                      ? 'border-[#e5bd6f] bg-[#2a2216] text-[#f2c96d]'
                      : 'border-[#3a4158] bg-[#1a1f30] text-[#b5ae9d] hover:border-[#c89e52]'
                  }`}
                >
                  Controls Overlay [H]: {showControls ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Custom Keybind Remapper */}
              <div className="rounded-sm border border-[#2b3145] bg-[#151926] p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c89e52]">
                      KEYBIND REMAPPER
                    </div>
                    {conflicts.size > 0 && (
                      <div className="mt-0.5 text-[10px] font-medium text-[#fbbf24]">
                        ⚠ Duplicate binding detected — highlighted in amber.
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    data-keybind-cancel="true"
                    onClick={() => {
                      setListeningAction(null);
                      onResetKeybinds();
                    }}
                    className="cursor-pointer rounded-xs border border-[#3a4158] bg-[#1a1f30] px-2.5 py-1 text-[10px] font-semibold text-[#d4ccb9] transition-colors hover:border-[#c89e52] hover:text-[#f2c96d]"
                  >
                    Reset Defaults
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-2 gap-x-2.5 gap-y-1.5">
                  {KEYBIND_META.map((meta) => {
                    const isListening = listeningAction === meta.action;
                    const isConflict = conflicts.has(meta.action);
                    return (
                      <div
                        key={meta.action}
                        className={`flex items-center justify-between gap-1.5 rounded-xs border px-2 py-1 text-[11px] ${
                          isListening
                            ? 'border-[#e5bd6f] bg-[#2a2114]'
                            : isConflict
                              ? 'border-[#f59e0b]/75 bg-[#291e0d]'
                              : 'border-[#262c3e] bg-[#0e111b]'
                        }`}
                      >
                        <span className="truncate text-[#cfc7b6]">{meta.label}</span>
                        <button
                          type="button"
                          data-keybind-cancel="true"
                          onClick={() =>
                            setListeningAction(isListening ? null : meta.action)
                          }
                          className={`cursor-pointer shrink-0 rounded-xs border px-2 py-0.5 font-mono-num text-[10px] font-semibold transition-colors ${
                            isListening
                              ? 'border-[#f2c96d] bg-[#a83232] text-[#fbf6eb]'
                              : isConflict
                                ? 'border-[#f59e0b] bg-[#3b290b] text-[#fde68a]'
                                : 'border-[#3a4158] bg-[#1a1f30] text-[#f2c96d] hover:border-[#c89e52]'
                          }`}
                        >
                          {isListening ? 'Press key...' : formatKeybindLabel(keybinds[meta.action])}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EndGameModalProps {
  outcome: Exclude<GameOutcome, null>;
  stats: RunStats;
  onRestart: () => void;
  onOpenCharms: () => void;
  onOpenCodex: () => void;
  onTitle: () => void;
}

export const EndGameModal: React.FC<EndGameModalProps> = ({
  outcome,
  stats,
  onRestart,
  onOpenCharms,
  onOpenCodex,
  onTitle,
}) => {
  const isVictory = outcome === 'victory';
  const equippedCharmDefs = (stats.equippedCharmIds ?? [])
    .map((id) => getCharmDef(id as CharmId))
    .filter((def): def is NonNullable<typeof def> => Boolean(def));
  const deathsCount = stats.deaths ?? 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="endgame-title"
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#080a10]/84 p-4"
    >
      <div className="w-full max-w-lg rounded-xs border border-[#c89e52]/55 bg-[#111420] p-8 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl">
        <h2
          id="endgame-title"
          className={`font-display text-center text-3xl font-bold tracking-[0.16em] ${
            isVictory ? 'text-[#f2c96d]' : 'text-[#d96262]'
          }`}
        >
          {isVictory ? 'SANCTUM UNBOUND' : 'THREAD SEVERED'}
        </h2>
        <p className="mt-2 text-center text-sm text-[#b7af9e]">
          {isVictory
            ? stats.bossDefeatedName
              ? `${stats.bossDefeatedName} falls silent across the spire.`
              : 'The spire guardians fall silent across the Pale Bramble.'
            : `Fallen inside ${stats.zoneReached}.`}
        </p>

        {/* Tabular Stat Tiles */}
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-sm border border-[#2d3347] bg-[#181c2c] p-3 text-center">
            <div className="text-[11px] uppercase tracking-wider text-[#9d9585]">Score / Best</div>
            <div className="mt-1 font-mono-num text-lg font-semibold text-[#ece6d8]">
              {stats.score}
            </div>
            <div className="font-mono-num text-[11px] text-[#c89e52]">Best {stats.bestScore}</div>
          </div>

          <div className="rounded-sm border border-[#2d3347] bg-[#181c2c] p-3 text-center">
            <div className="text-[11px] uppercase tracking-wider text-[#9d9585]">
              {isVictory ? 'Completion Time' : 'Boss Remaining'}
            </div>
            <div className="mt-1 font-mono-num text-lg font-semibold text-[#ece6d8]">
              {isVictory
                ? stats.pantheonTimeMs !== undefined
                  ? formatPrecisionTime(stats.pantheonTimeMs)
                  : formatClearTime(stats.elapsedSeconds)
                : `${stats.bossHpPct}%`}
            </div>
            <div className="font-mono-num text-[11px] text-[#9d9585]">
              {stats.enemiesDefeated} Foes Slain
            </div>
          </div>

          <div className="rounded-sm border border-[#2d3347] bg-[#181c2c] p-3 text-center">
            <div className="text-[11px] uppercase tracking-wider text-[#9d9585]">Deaths</div>
            <div className="mt-1 font-mono-num text-lg font-semibold text-[#ece6d8]">
              {deathsCount}
            </div>
            <div className="font-mono-num text-[11px] text-[#9d9585]">
              {stats.pogosLanded} Pogos · {stats.wakeBurstsUsed} Wake
            </div>
          </div>
        </div>

        {/* Equipped Charms Summary */}
        <div className="mt-3 rounded-sm border border-[#2d3347] bg-[#151926] px-4 py-3">
          <div className="text-[10px] uppercase tracking-[0.16em] text-[#9d9585]">
            Equipped Charms
          </div>
          {equippedCharmDefs.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
              {equippedCharmDefs.map((charm) => (
                <div key={charm.id} className="inline-flex items-center gap-1.5 text-xs text-[#ece6d8]">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 rounded-full border border-[#0b0d14]"
                    style={{ backgroundColor: charm.accent }}
                  />
                  <span>{charm.name}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-1 text-xs text-[#8f8778]">None equipped</div>
          )}
        </div>

        {(stats.pantheonBindings?.length || stats.pantheonRadiantBosses?.length) ? (
          <div className="mt-3 rounded-sm border border-[#f2c96d]/40 bg-[#18151d] px-4 py-2.5 text-xs">
            {stats.pantheonBindings && stats.pantheonBindings.length > 0 && (
              <div className="text-[#f2c96d]">
                Bindings Active: <span className="uppercase">{stats.pantheonBindings.join(' · ')}</span>
              </div>
            )}
            {stats.pantheonRadiantBosses && stats.pantheonRadiantBosses.length > 0 && (
              <div className="mt-0.5 text-[#a7f3d0]">
                ★ Radiant (Hitless): {stats.pantheonRadiantBosses.join(', ')}
              </div>
            )}
          </div>
        ) : null}

        <div className="mt-7 flex items-center justify-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="cursor-pointer whitespace-nowrap rounded-sm border border-[#e0b86c]/70 bg-[#b83b3b] px-7 py-3 text-sm font-semibold text-[#f7f2e7] transition-colors hover:bg-[#c94545]"
          >
            {isVictory ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onOpenCharms}
            className="cursor-pointer whitespace-nowrap rounded-sm border border-[#c89e52]/55 bg-[#1a1f30] px-4 py-3 text-sm font-medium text-[#f2c96d] transition-colors hover:border-[#f2c96d]"
          >
            Charms
          </button>
          <button
            type="button"
            onClick={onOpenCodex}
            className="cursor-pointer whitespace-nowrap rounded-sm border border-[#c89e52]/55 bg-[#1a1f30] px-5 py-3 text-sm font-medium text-[#f3ede0] transition-colors hover:border-[#f2c96d]"
          >
            Codex &amp; Lore
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="cursor-pointer whitespace-nowrap rounded-sm border border-[#3a4158] bg-[#1a1f30] px-5 py-3 text-sm font-medium text-[#d4ccb9] transition-colors hover:text-[#ece6d8]"
          >
            Return to Title
          </button>
        </div>
      </div>
    </div>
  );
};

interface ConfigModalProps {
  wakeWord: string;
  voiceStatus: VoiceStatus;
  musicVolume: number;
  sfxVolume: number;
  onChangeWakeWord: (word: string) => void;
  onToggleVoice: () => void;
  onMusicVolumeChange: (vol: number) => void;
  onSfxVolumeChange: (vol: number) => void;
  onClose: () => void;
}

export const ConfigAndGodotModal: React.FC<ConfigModalProps> = ({
  wakeWord,
  voiceStatus,
  musicVolume,
  sfxVolume,
  onChangeWakeWord,
  onToggleVoice,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onClose,
}) => {
  const [tab, setTab] = useState<'wake' | 'godot'>('wake');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  const activeScript = GODOT_EXPORT_FILES[selectedIdx];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeScript.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restriction
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="config-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#080a10]/86 p-4"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xs border border-[#c89e52]/55 bg-[#111420] p-6 ring-1 ring-inset ring-[#f2c96d]/15 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[#2b3145] pb-4">
          <h2
            id="config-modal-title"
            className="font-display text-xl font-semibold tracking-[0.14em] text-[#ece6d8]"
          >
            AUDIO SETTINGS &amp; GODOT 4 SCRIPTS
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-sm border border-[#3a4158] px-3 py-1.5 text-xs font-medium text-[#d4ccb9] hover:border-[#c89e52]"
          >
            Close
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="mt-4 flex gap-2 border-b border-[#262b3d] pb-3">
          <button
            type="button"
            onClick={() => setTab('wake')}
            className={`cursor-pointer whitespace-nowrap rounded-sm px-4 py-2 text-xs font-semibold transition-colors ${
              tab === 'wake'
                ? 'bg-[#b83b3b] text-[#f7f2e7]'
                : 'bg-[#1a1f30] text-[#b4ac9b] hover:text-[#ece6d8]'
            }`}
          >
            Audio &amp; Wake Word
          </button>
          <button
            type="button"
            onClick={() => setTab('godot')}
            className={`cursor-pointer whitespace-nowrap rounded-sm px-4 py-2 text-xs font-semibold transition-colors ${
              tab === 'godot'
                ? 'bg-[#b83b3b] text-[#f7f2e7]'
                : 'bg-[#1a1f30] text-[#b4ac9b] hover:text-[#ece6d8]'
            }`}
          >
            Godot 4 GDScript Source
          </button>
        </div>

        {tab === 'wake' ? (
          <div className="mt-5 space-y-5 overflow-y-auto pr-1 text-sm text-[#d4ccb9]">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="wake-word-input"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#c89e52]"
                >
                  Custom Spoken Wake Word
                </label>
                <input
                  id="wake-word-input"
                  type="text"
                  value={wakeWord}
                  onChange={(e) => onChangeWakeWord(e.target.value)}
                  placeholder="awaken"
                  className="mt-2 w-full rounded-sm border border-[#3a4158] bg-[#0b0d14] px-3.5 py-2.5 text-sm text-[#ece6d8] focus:border-[#f2c96d] focus:outline-none"
                />
                <p className="mt-1.5 text-xs text-[#9c9484]">
                  Default words also recognized: awaken, weave, silk, chime. Press Q anytime for instant keyboard Resonance.
                </p>
              </div>

              <div className="flex flex-col justify-between rounded-sm border border-[#2b3145] bg-[#161a29] p-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-[#c89e52]">
                    Microphone Wake Listener
                  </div>
                  <p className="mt-1 text-xs text-[#b5ae9d]">
                    {voiceStatus === 'listening'
                      ? 'Listening continuously for your Wake Word.'
                      : voiceStatus === 'unsupported'
                        ? 'SpeechRecognition unavailable in this browser; use [Q] key.'
                        : voiceStatus === 'denied'
                          ? 'Microphone permission denied; use [Q] key.'
                          : 'Enable microphone to speak your Wake Word hands-free.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleVoice}
                  disabled={voiceStatus === 'unsupported'}
                  className="mt-3 cursor-pointer whitespace-nowrap rounded-sm border border-[#c89e52]/60 bg-[#23293d] px-4 py-2 text-xs font-semibold text-[#ece6d8] hover:bg-[#2d354f] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {voiceStatus === 'listening' ? 'Disable Microphone' : 'Enable Microphone'}
                </button>
              </div>
            </div>

            {/* Volume Sliders */}
            <div className="grid gap-4 sm:grid-cols-2 rounded-sm border border-[#2b3145] bg-[#161a29] p-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#c89e52]">
                  Music Volume: {Math.round(musicVolume * 100)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={musicVolume}
                  onChange={(e) => onMusicVolumeChange(parseFloat(e.target.value))}
                  className="mt-2 w-full accent-[#c89e52]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#c89e52]">
                  SFX Volume: {Math.round(sfxVolume * 100)}%
                </label>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={sfxVolume}
                  onChange={(e) => onSfxVolumeChange(parseFloat(e.target.value))}
                  className="mt-2 w-full accent-[#c89e52]"
                />
              </div>
            </div>

            <div className="rounded-sm border border-[#2b3145] bg-[#161a29] p-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#c89e52]">
                Keyboard, Mouse &amp; Gamepad Bindings
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
                <div><span className="text-[#ece6d8] font-semibold">Move / Interact:</span> A,D / W,↑ (NPC)</div>
                <div><span className="text-[#ece6d8] font-semibold">Jump / Wall Jump:</span> Space or W · Pad A</div>
                <div><span className="text-[#ece6d8] font-semibold">Gossamer Dash:</span> Shift · Pad B / RT</div>
                <div><span className="text-[#ece6d8] font-semibold">Needle Slash:</span> L-Click or J · Pad X</div>
                <div><span className="text-[#ece6d8] font-semibold">Pogo Dive:</span> S + Click · Pad Down+X</div>
                <div><span className="text-[#ece6d8] font-semibold">Thread Harpoon:</span> R-Click or K · Pad Y</div>
                <div><span className="text-[#ece6d8] font-semibold">Thread Lance / Dive:</span> G / S+G · Pad RB</div>
                <div><span className="text-[#ece6d8] font-semibold">Use / Swap Tool:</span> F / 1,2 · Pad LB / Select</div>
                <div><span className="text-[#ece6d8] font-semibold">Bind (Heal Mask):</span> E (45 Silk)</div>
                <div><span className="text-[#ece6d8] font-semibold">Wake / Loadout / Codex:</span> Q (LT) / U / C</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {GODOT_EXPORT_FILES.map((file, idx) => (
                  <button
                    key={file.filename}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    className={`cursor-pointer whitespace-nowrap rounded-sm border px-3 py-1.5 text-xs font-mono-num ${
                      selectedIdx === idx
                        ? 'border-[#f2c96d] bg-[#2a2316] text-[#f2c96d]'
                        : 'border-[#2e3448] bg-[#171b2b] text-[#b4ac9b]'
                    }`}
                  >
                    {file.filename}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="cursor-pointer whitespace-nowrap rounded-sm border border-[#c89e52]/60 bg-[#1f2538] px-3.5 py-1.5 text-xs font-semibold text-[#ece6d8] hover:border-[#f2c96d]"
              >
                {copied ? 'Copied!' : 'Copy GDScript'}
              </button>
            </div>
            <p className="text-xs text-[#a9a190]">{activeScript.description}</p>
            <pre className="min-h-0 flex-1 overflow-auto rounded-sm border border-[#292f42] bg-[#090b12] p-4 font-mono-num text-xs leading-relaxed text-[#dfd8c8]">
              <code>{activeScript.code}</code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
