import React from 'react';
import { getCrestDef, getToolDef } from '../game/crests';
import { DEFAULT_KEYBINDS, formatKeybindLabel, type KeybindMap } from '../game/keybinds';
import { formatPrecisionTime } from '../game/pantheon';
import type { HudSnapshot } from '../game/types';
import type { VoiceStatus } from '../game/wakeWord';

interface GameHudProps {
  hud: HudSnapshot;
  wakeWord: string;
  voiceStatus: VoiceStatus;
  muted: boolean;
  codexUnread: number;
  showControls: boolean;
  keybinds?: KeybindMap;
  onToggleControls: () => void;
  onToggleMute: () => void;
  onToggleVoice: () => void;
  onSelectToolSlot: (slot: 0 | 1) => void;
  onOpenCodex: () => void;
  onOpenCharms: () => void;
  onPause: () => void;
  onManualWake: () => void;
}

const MaskPip: React.FC<{ state: 'full' | 'cracked' | 'empty' }> = ({ state }) => {
  return (
    <svg viewBox="0 0 24 24" className="h-7 w-7 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]" aria-hidden="true">
      <path
        d="M6 7 C5 3, 7 1, 9 4 L12 6 L15 4 C17 1, 19 3, 18 7 C20 11, 18 19, 12 22 C6 19, 4 11, 6 7 Z"
        fill={state === 'empty' ? '#141722' : state === 'cracked' ? '#4a3f3a' : '#ece6d8'}
        stroke="#0b0d14"
        strokeWidth="2"
      />
      {state === 'full' && (
        <>
          <ellipse cx="9.2" cy="13.5" rx="1.6" ry="2.5" fill="#0d0f17" />
          <ellipse cx="14.8" cy="13.5" rx="1.6" ry="2.5" fill="#0d0f17" />
          <path d="M8 8.5 Q12 7 16 8.5" stroke="#ffffff" strokeWidth="1" fill="none" opacity="0.65" />
        </>
      )}
      {state === 'cracked' && (
        <>
          <path d="M12 7 L10 13 L13 17 L11 21" stroke="#b83b3b" strokeWidth="1.5" fill="none" />
          <ellipse cx="9.2" cy="13.5" rx="1.3" ry="2" fill="#0d0f17" />
          <ellipse cx="14.8" cy="13.5" rx="1.3" ry="2" fill="#0d0f17" />
        </>
      )}
      {state === 'empty' && (
        <path
          d="M8 9 C8 13, 9 18, 12 20 C15 18, 16 13, 16 9"
          stroke="#3b4157"
          strokeWidth="1.2"
          fill="none"
        />
      )}
    </svg>
  );
};

const DewMaskPip: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7 drop-shadow-[0_2px_6px_rgba(56,160,235,0.55)]" aria-hidden="true">
    <path
      d="M12 3 C17 9 19 13 19 16.5 A7 7 0 1 1 5 16.5 C5 13 7 9 12 3 Z"
      fill="#56aef0"
      stroke="#091321"
      strokeWidth="2"
    />
    <path d="M9.5 13 C9.5 11.2 10.7 9.4 12 7.6" stroke="#dff2ff" strokeWidth="1.4" strokeLinecap="round" fill="none" />
  </svg>
);

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  wakeWord,
  voiceStatus,
  muted,
  codexUnread,
  showControls,
  keybinds = DEFAULT_KEYBINDS,
  onToggleControls,
  onToggleMute,
  onToggleVoice,
  onSelectToolSlot,
  onOpenCodex,
  onOpenCharms,
  onPause,
  onManualWake,
}) => {
  const safeMaxSilk = Math.max(1, hud.maxSilk || 100);
  const silkPct = Math.max(0, Math.min(100, (hud.silk / safeMaxSilk) * 100));
  const ghostPct = Math.max(0, Math.min(100, (hud.silkGhost / safeMaxSilk) * 100));
  const safeMaxMasks = Math.max(0, Math.floor(Number.isFinite(hud.maxMasks) ? hud.maxMasks : 5));
  const safeBonusMasks = Math.max(0, Math.floor(Number.isFinite(hud.bonusMasks) ? hud.bonusMasks : 0));
  const crestDef = getCrestDef(hud.activeCrest);
  const toolsSealed = hud.pantheonActive && hud.pantheonBindings.includes('tools');
  const leftKey = formatKeybindLabel(keybinds.moveLeft);
  const rightKey = formatKeybindLabel(keybinds.moveRight);
  const upKey = formatKeybindLabel(keybinds.moveUp);
  const downKey = formatKeybindLabel(keybinds.moveDown);
  const jumpKey = formatKeybindLabel(keybinds.jump);
  const dashKey = formatKeybindLabel(keybinds.dash);
  const slashKey = formatKeybindLabel(keybinds.slash);
  const harpoonKey = formatKeybindLabel(keybinds.harpoon);
  const lanceKey = formatKeybindLabel(keybinds.lance);
  const useToolKey = formatKeybindLabel(keybinds.useTool);
  const swapToolKey = formatKeybindLabel(keybinds.swapTool);
  const bindHealKey = formatKeybindLabel(keybinds.bindHeal);
  const wakeKey = formatKeybindLabel(keybinds.wake);
  const loadoutKey = formatKeybindLabel(keybinds.loadout);
  const codexKey = formatKeybindLabel(keybinds.codex);
  const interactUpHint = upKey === '↑' ? '↑' : `${upKey} / ↑`;
  const swapHint = keybinds.swapTool === 'Digit1' ? '1,2' : swapToolKey;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Perimeter Row */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Masks, Silk Spool, Active Crest & Tool Satchel */}
        <div className="flex flex-col gap-2">
          {/* Porcelain Mask Vitality Pips */}
          <div
            className="flex items-center gap-1.5"
            aria-label={`Masks ${hud.masks} of ${safeMaxMasks}`}
          >
            {Array.from({ length: safeMaxMasks }).map((_, idx) => {
              const state =
                idx < hud.masks ? 'full' : idx === hud.masks && hud.masks > 0 ? 'cracked' : 'empty';
              return <MaskPip key={idx} state={state} />;
            })}
            {Array.from({ length: safeBonusMasks }).map((_, idx) => (
              <DewMaskPip key={`dew-${idx}`} />
            ))}
            <span className="ml-1.5 font-mono-num text-xs font-semibold text-[#d9d1c0] text-stroke-dark">
              {hud.masks}/{hud.maxMasks}
              {hud.bonusMasks > 0 && <span className="text-[#78c6f7]"> +{hud.bonusMasks}</span>}
            </span>
          </div>

          {/* Silk Spool Gauge */}
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]" aria-hidden="true">
              <rect x="6" y="4" width="12" height="16" rx="2" fill="#23283b" stroke="#0b0d14" strokeWidth="1.8" />
              <line x1="6" y1="8" x2="18" y2="8" stroke="#ece6d8" strokeWidth="1.6" />
              <line x1="6" y1="12" x2="18" y2="12" stroke="#f2c96d" strokeWidth="1.6" />
              <line x1="6" y1="16" x2="18" y2="16" stroke="#ece6d8" strokeWidth="1.6" />
            </svg>
            <div className="flex items-center">
              <span aria-hidden="true" className="h-4 w-1 rounded-l-xs bg-[#c89e52]" />
              <div className="relative h-3 w-44 overflow-hidden border-y border-[#c89e52]/70 bg-[#0c0f18] shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
                <div
                  className="absolute inset-y-0 left-0 bg-[#b83b3b]/75"
                  style={{ width: '100%', transform: `scaleX(${ghostPct / 100})`, transformOrigin: 'left' }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-[#f4ebd4]"
                  style={{
                    width: '100%',
                    transform: `scaleX(${silkPct / 100})`,
                    transformOrigin: 'left',
                  }}
                />
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 w-px bg-[#0b0d14]/70"
                  style={{ left: `${Math.round((35 / safeMaxSilk) * 100)}%` }}
                />
              </div>
              <span aria-hidden="true" className="h-4 w-1 rounded-r-xs bg-[#c89e52]" />
            </div>
            <span className="font-mono-num text-xs font-semibold text-[#ece6d8] text-stroke-dark">
              {hud.silk}
            </span>
            {hud.silkComboHits > 0 && (
              <div
                className="flex flex-col gap-0.5 rounded-xs border border-[#f2c96d]/65 bg-[#1b1610]/90 px-2 py-0.5"
                title="Silk Flow — Consecutive needle hits increase Silk gain until you take damage"
              >
                <div className="flex items-center gap-1.5 font-mono-num text-[10px] font-bold tracking-wider text-[#f7dca0]">
                  <span>FLOW ×{hud.silkFlowMult.toFixed(hud.silkFlowMult % 1 === 0 ? 1 : 2)}</span>
                  <span className="text-[#c89e52]">{hud.silkComboHits}</span>
                </div>
                <div className="h-0.5 w-full overflow-hidden bg-[#2b2318]">
                  <div
                    className="h-full bg-[#f2c96d]"
                    style={{
                      width: '100%',
                      transform: `scaleX(${hud.silkComboTimerPct})`,
                      transformOrigin: 'left',
                    }}
                  />
                </div>
              </div>
            )}
            {hud.isSteelSoul && (
              <span className="rounded-xs border border-[#f59e0b]/70 bg-[#2b1d09]/90 px-1.5 py-0.5 font-mono-num text-[10px] font-bold uppercase tracking-wider text-[#fbbf24]">
                Steel Soul
              </span>
            )}
          </div>

          {/* Active Crest Badge & Two Quick-Swap Sub-Weapon Tool Slots */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCharms();
              }}
              className="pointer-events-auto cursor-pointer flex items-center gap-1.5 rounded-xs border border-[#32384c] bg-[#121521]/92 px-2 py-1 text-[11px] font-semibold tracking-wide hover:border-[#c89e52]"
              title={`Equipped Crest · Click to swap [${loadoutKey}]`}
              style={{ color: crestDef.accent }}
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 rotate-45"
                style={{ backgroundColor: crestDef.accent }}
              />
              <span>{crestDef.name.replace(' Crest', '')}</span>
            </button>

            {([0, 1] as const).map((slot) => {
              const toolId = hud.equippedTools[slot];
              const def = toolId ? getToolDef(toolId) : null;
              const active = hud.activeToolSlot === slot;
              const cur = toolId ? hud.toolCharges[toolId] ?? 0 : 0;
              const max = toolId ? hud.toolMaxCharges[toolId] ?? 0 : 0;
              return (
                <button
                  key={slot}
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onSelectToolSlot(slot);
                  }}
                  className={`pointer-events-auto cursor-pointer flex items-center gap-1.5 rounded-xs border px-2 py-1 text-[11px] font-mono-num transition-colors ${
                    toolsSealed
                      ? 'border-[#572626] bg-[#1b1115]/85 text-[#8a6565] line-through'
                      : active
                        ? 'border-[#f2c96d] bg-[#292214]/92 text-[#fbe7b2]'
                        : 'border-[#2f3548] bg-[#111521]/85 text-[#b5ae9d] hover:border-[#8e7442]'
                  }`}
                  title={def ? `[${slot + 1}] Select ${def.name} · Fire [${useToolKey}]` : `Tool Slot ${slot + 1}`}
                >
                  <span className="text-[10px] text-[#c89e52]">[{slot + 1}]</span>
                  <span>{def ? def.name.split(' ')[0] : '—'}</span>
                  {def && (
                    <span className={cur > 0 ? 'text-[#ece6d8]' : 'text-[#d96262]'}>
                      {cur}/{max}
                    </span>
                  )}
                </button>
              );
            })}

            {hud.fleaBrewTimeLeft > 0 && (
              <span className="rounded-xs border border-[#f5cc5d]/80 bg-[#2d230d]/90 px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[#fde68a]">
                BREW {hud.fleaBrewTimeLeft}s
              </span>
            )}
          </div>

          {/* Wake Word Resonance Trigger Status */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onManualWake();
              }}
              className={`pointer-events-auto cursor-pointer flex items-center gap-2 rounded-xs border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                hud.resonanceActive
                  ? 'border-[#f2c96d] bg-[#3b2f17]/90 text-[#fbe7b2]'
                  : hud.silk >= 35 && hud.resonanceCooldownLeft <= 0
                    ? 'border-[#c89e52]/60 bg-[#141724]/90 text-[#ece6d8] hover:border-[#f2c96d]'
                    : 'border-[#2c3144] bg-[#10131d]/80 text-[#868da3]'
              }`}
              title={`Trigger Wake Word Resonance [${wakeKey}]`}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <path
                  d="M12 3 L19 10 L12 21 L5 10 Z"
                  fill={hud.resonanceActive ? '#f2c96d' : '#b83b3b'}
                  stroke="#0b0d14"
                  strokeWidth="1.6"
                />
              </svg>
              <span className="whitespace-nowrap">
                {hud.resonanceActive
                  ? `Resonant ${hud.resonanceTimeLeft}s`
                  : `Wake "${wakeWord.toUpperCase()}" [${wakeKey}]`}
              </span>
            </button>
            {voiceStatus === 'listening' && hud.lastTranscript && (
              <span className="max-w-[180px] truncate text-[11px] text-[#c89e52] text-stroke-dark">
                “{hud.lastTranscript}”
              </span>
            )}
          </div>
        </div>

        {/* Top-Center: Pantheon Timer, Banners, Lore & Collectible Toasts, Boss Health */}
        <div className="flex flex-col items-center gap-1.5">
          {hud.pantheonActive && (
            <div className="flex items-center gap-3 rounded-xs border border-[#f2c96d]/65 bg-[#111420]/90 px-3.5 py-1">
              <span className="font-mono-num text-sm font-bold tracking-wider text-[#f2c96d]">
                {formatPrecisionTime(hud.pantheonElapsedMs)}
              </span>
              {hud.pantheonBindings.length > 0 && (
                <span className="font-mono-num text-[10px] uppercase tracking-wider text-[#f47a74]">
                  [{hud.pantheonBindings.join(' · ')}]
                </span>
              )}
            </div>
          )}

          {hud.pantheonIntermissionLeft > 0 && (
            <div className="rounded-xs border border-[#f2c96d]/80 bg-[#1a1610]/92 px-4 py-1.5 text-center">
              <div className="font-display text-xs font-semibold tracking-[0.16em] text-[#f7dca0]">
                INTERMISSION BENCH · NEXT BOSS IN {hud.pantheonIntermissionLeft}s
              </div>
              <div className="mt-0.5 text-[11px] text-[#d6cec0]">
                Press [{interactUpHint}] to begin immediately · [{loadoutKey}] to adjust Crests, Tools &amp; Charms
              </div>
            </div>
          )}

          {hud.wakeWordBannerTimer > 0 && (
            <div className="font-display text-sm font-semibold tracking-[0.25em] text-[#f2c96d] text-stroke-dark">
              THREAD AWAKENED
            </div>
          )}
          {hud.codexNoticeTimer > 0 && hud.codexNoticeTitle && (
            <div className="font-display text-xs font-semibold tracking-[0.18em] text-[#f4ebd4] text-stroke-dark">
              CODEX RECORDED · <span className="text-[#f2c96d]">{hud.codexNoticeTitle}</span>
            </div>
          )}
          {hud.collectNoticeTimer > 0 && hud.collectNoticeTitle && (
            <div className="rounded-xs border border-[#c89e52]/70 bg-[#111420]/92 px-4 py-1.5 text-center shadow-lg">
              <div className="font-display text-xs font-semibold tracking-[0.18em] text-[#f2c96d]">
                {hud.collectNoticeTitle}
              </div>
              {hud.collectNoticeSubtitle && (
                <div className="text-[11px] text-[#e8dfcb]">{hud.collectNoticeSubtitle}</div>
              )}
            </div>
          )}
          {hud.waveLabel && (
            <div className="font-display text-xs font-semibold tracking-[0.2em] text-[#c89e52] text-stroke-dark">
              {hud.waveLabel}
            </div>
          )}
          {hud.bossActive && (
            <div className="flex flex-col items-center gap-1">
              <span className="font-display text-xs font-semibold tracking-[0.2em] text-[#f3ede0] text-stroke-dark">
                {hud.bossName}
              </span>
              <div className="flex items-center">
                <span aria-hidden="true" className="h-3.5 w-1.5 rounded-l-xs bg-[#c89e52]" />
                <div className="relative h-2.5 w-72 overflow-hidden border-y border-[#c89e52]/75 bg-[#0d1019] shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
                  <div
                    className="h-full bg-[#b83b3b] transition-transform duration-100"
                    style={{
                      width: '100%',
                      transform: `scaleX(${Math.max(0, Math.min(1, hud.bossHp / Math.max(1, hud.bossMaxHp || 1)))})`,
                      transformOrigin: 'left',
                    }}
                  />
                  <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px bg-[#f2c96d]/65" />
                </div>
                <span aria-hidden="true" className="h-3.5 w-1.5 rounded-r-xs bg-[#c89e52]" />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Rosaries, Shards, Score, Utility Buttons + Optional Compass Mini-Map */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2.5">
            <div className="mr-1 text-right">
              <div className="flex items-center justify-end gap-2 text-[10px] uppercase tracking-[0.18em] text-[#a79f8e] text-stroke-dark">
                {hud.gamepadConnected && (
                  <span className="text-[#a7f3d0]" title="Gamepad Detected">
                    [PAD]
                  </span>
                )}
                <span>{hud.zoneName}</span>
              </div>
              <div className="flex items-center justify-end gap-2.5 font-mono-num text-base font-semibold leading-tight text-[#ece6d8] text-stroke-dark">
                <span
                  className="pointer-events-auto cursor-help inline-flex items-center gap-1 text-[#fda4af]"
                  title="Loose Rosaries — Merchant currency. Dropped in your Silk Cocoon on death (Classic Mode). String into Necklaces at Benches to keep safe."
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <circle cx="8" cy="8" r="5" fill="#e11d48" stroke="#3b0716" strokeWidth="1.4" />
                    <circle cx="6.5" cy="6.5" r="1.3" fill="#ffe4ec" />
                  </svg>
                  {hud.looseRosaries}
                  {hud.rosaryNecklaces > 0 && (
                    <span className="text-[11px] text-[#f2c96d]">(+{hud.rosaryNecklaces}N)</span>
                  )}
                </span>
                <span
                  className="pointer-events-auto cursor-help inline-flex items-center gap-1 text-[#f2c96d]"
                  title="Shell Shards & Relics — Used to buy Charms, unlock Notch upgrades, and refill Tool charges at Sanctuary Benches."
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true">
                    <polygon points="8,1 13,8 8,15 3,8" fill="#f2c96d" stroke="#18120a" strokeWidth="1.2" />
                  </svg>
                  {hud.shards}
                </span>
                <span className="text-[#8e8676] text-xs font-normal">·</span>
                <span
                  className="pointer-events-auto cursor-help"
                  title="Spire Score — Run performance score earned from combat, pogos, relics, Wake Resonance bursts, and boss clears."
                >
                  {hud.score}
                </span>
              </div>
            </div>

            <button
              type="button"
              tabIndex={-1}
              aria-label={voiceStatus === 'listening' ? 'Disable Voice Wake Word [V]' : 'Enable Voice Wake Word [V]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleVoice();
              }}
              className={`pointer-events-auto cursor-pointer flex h-9 w-9 items-center justify-center rounded-xs border transition-colors duration-150 ${
                voiceStatus === 'listening'
                  ? 'border-[#f2c96d] bg-[#2a2417]/90 text-[#f2c96d]'
                  : 'border-[#32384c] bg-[#121521]/90 text-[#c9c1b0] hover:border-[#c89e52]'
              }`}
              title="Toggle Microphone Wake Word [V]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="9" y="3" width="6" height="11" rx="3" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'Unmute Audio [M]' : 'Mute Audio [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="pointer-events-auto cursor-pointer flex h-9 w-9 items-center justify-center rounded-xs border border-[#32384c] bg-[#121521]/90 text-[#c9c1b0] transition-colors duration-150 hover:border-[#c89e52]"
              title="Mute / Unmute [M]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                {muted ? (
                  <line x1="22" y1="9" x2="16" y2="15" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                )}
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={`Open Bench Loadout & Charms [${loadoutKey}]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCharms();
              }}
              className="pointer-events-auto cursor-pointer flex h-9 w-9 items-center justify-center rounded-xs border border-[#32384c] bg-[#121521]/90 text-[#f2c96d] transition-colors duration-150 hover:border-[#f2c96d]"
              title={`Bench Loadout, Crests, Tools & Charms [${loadoutKey}]`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                <polygon points="12,3 20,12 12,21 4,12" />
                <circle cx="12" cy="12" r="2.5" fill="currentColor" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label={codexUnread > 0 ? `Open Codex & Lore [${codexKey}] (${codexUnread} new)` : `Open Codex & Lore [${codexKey}]`}
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCodex();
              }}
              className={`pointer-events-auto cursor-pointer relative flex h-9 w-9 items-center justify-center rounded-xs border transition-colors duration-150 ${
                codexUnread > 0
                  ? 'border-[#f2c96d] bg-[#2a2316]/95 text-[#f7dca0]'
                  : 'border-[#32384c] bg-[#121521]/90 text-[#c9c1b0] hover:border-[#c89e52]'
              }`}
              title={`Codex & Lore [${codexKey}]`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
                <line x1="9" y1="7" x2="16" y2="7" />
                <line x1="9" y1="11" x2="14" y2="11" />
              </svg>
            </button>

            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause Game [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="pointer-events-auto cursor-pointer flex h-9 w-9 items-center justify-center rounded-xs border border-[#32384c] bg-[#121521]/90 text-[#c9c1b0] transition-colors duration-150 hover:border-[#c89e52]"
              title="Pause [Esc / P]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            </button>
          </div>

          {/* Wayward Compass SVG Mini-Map */}
          {hud.hasCompass && hud.miniMap && (
            <div
              data-testid="wayward-minimap"
              className="rounded-xs border border-[#c89e52]/55 bg-[#0c0f18]/88 px-2.5 py-1.5 shadow-lg"
            >
              <svg viewBox="0 0 200 32" className="h-8 w-48" aria-label="Sanctuary Mini-Map">
                {/* Chambers schematic */}
                <rect x="2" y="8" width="52" height="16" fill={hud.miniMap.visitedZones.includes('The Bramble Threshold') ? '#1c2438' : '#10131e'} stroke="#445072" strokeWidth="1" />
                <rect x="55" y="6" width="58" height="20" fill={hud.miniMap.visitedZones.includes('Suspended Choir Nave') ? '#202640' : '#10131e'} stroke="#445072" strokeWidth="1" />
                <rect x="114" y="8" width="42" height="16" fill={hud.miniMap.visitedZones.includes('Gilded Bell Sanctum') ? '#28222a' : '#10131e'} stroke="#695338" strokeWidth="1" />
                <rect x="157" y="8" width="41" height="16" fill={hud.miniMap.visitedZones.includes('Crimson Spire Arena') ? '#301a22' : '#10131e'} stroke="#843844" strokeWidth="1" />

                {/* Sanctuary Benches */}
                {hud.miniMap.benches.map((b, i) => {
                  const bx = (b.x / hud.miniMap!.worldWidth) * 196 + 2;
                  return (
                    <rect
                      key={i}
                      x={bx - 2}
                      y="19"
                      width="4"
                      height="4"
                      fill={b.activated ? '#f2c96d' : '#64748b'}
                    />
                  );
                })}

                {/* Merchant & Dream Statue */}
                {hud.miniMap.merchant && (
                  <circle cx={(hud.miniMap.merchant.x / hud.miniMap.worldWidth) * 196 + 2} cy="18" r="2.2" fill="#f59e0b" />
                )}
                {hud.miniMap.dreamStatue && (
                  <polygon
                    points={`${(hud.miniMap.dreamStatue.x / hud.miniMap.worldWidth) * 196 + 2},11 ${(hud.miniMap.dreamStatue.x / hud.miniMap.worldWidth) * 196 + 4.5},15 ${(hud.miniMap.dreamStatue.x / hud.miniMap.worldWidth) * 196 + 2},19 ${(hud.miniMap.dreamStatue.x / hud.miniMap.worldWidth) * 196 - 0.5},15`}
                    fill="#a78bfa"
                  />
                )}

                {/* Cocoon Marker */}
                {hud.miniMap.cocoon && (
                  <circle
                    cx={(hud.miniMap.cocoon.x / hud.miniMap.worldWidth) * 196 + 2}
                    cy="15"
                    r="3"
                    fill="#fda4af"
                    stroke="#ffffff"
                    strokeWidth="0.9"
                  />
                )}

                {/* Player Marker */}
                <circle
                  cx={(hud.miniMap.playerX / hud.miniMap.worldWidth) * 196 + 2}
                  cy={Math.max(7, Math.min(25, (hud.miniMap.playerY / 720) * 30))}
                  r="3.2"
                  fill="#f8fafc"
                  stroke="#b83b3b"
                  strokeWidth="1.2"
                />
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Lore Tablet Inscription Overlay */}
      {hud.loreBannerTimer > 0 && hud.loreBannerTitle && (
        <div className="pointer-events-none fixed inset-x-0 top-[20%] z-20 flex justify-center px-6">
          <div className="max-w-lg rounded-xs border border-[#f2c96d]/70 bg-[#0d1018]/92 px-6 py-4 text-center shadow-2xl">
            <div className="font-display text-sm font-semibold tracking-[0.2em] text-[#f2c96d]">
              {hud.loreBannerTitle}
            </div>
            <div className="mt-2 space-y-1 text-xs italic leading-relaxed text-[#ece4d2]">
              {hud.loreBannerLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Boss Name Banner */}
      {hud.bossBannerTimer > 0 && hud.bossBannerTitle && (
        <div
          data-testid="boss-banner"
          className="pointer-events-none fixed inset-x-0 top-[24%] z-20 flex flex-col items-center px-6 text-center"
        >
          <div className="flex items-center gap-4">
            <span className="h-px w-16 bg-gradient-to-r from-transparent to-[#f2c96d]/90 sm:w-28" />
            <span className="font-display text-2xl font-bold tracking-[0.22em] text-[#f7f1e3] text-stroke-dark sm:text-4xl">
              {hud.bossBannerTitle}
            </span>
            <span className="h-px w-16 bg-gradient-to-l from-transparent to-[#f2c96d]/90 sm:w-28" />
          </div>
          {hud.bossBannerSubtitle && (
            <div className="mt-2 font-display text-xs uppercase tracking-[0.28em] text-[#f2c96d] text-stroke-dark sm:text-sm">
              {hud.bossBannerSubtitle}
            </div>
          )}
        </div>
      )}

      {/* Floating Gothic Speech Bubble above the speaking NPC */}
      {hud.npcSpeech && (
        <div
          className="pointer-events-none fixed z-20 w-64 -translate-x-1/2 -translate-y-full transition-[left,top] duration-75"
          style={{
            left: `${hud.npcSpeech.screenX}px`,
            top: `${hud.npcSpeech.screenY}px`,
          }}
        >
          <div className="relative rounded-xs border border-[#c89e52]/80 bg-[#0d1018]/94 px-3.5 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.8)] ring-1 ring-inset ring-[#f2c96d]/20">
            <div className="font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f2c96d]">
              {hud.npcSpeech.speaker}
            </div>
            <p className="mt-1 text-xs italic leading-snug text-[#ece4d2]">
              “{hud.npcSpeech.text}”
            </p>
            {/* Gothic diamond tail pointing down toward the NPC */}
            <span
              aria-hidden="true"
              className="absolute left-1/2 -bottom-2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-r border-b border-[#c89e52]/80 bg-[#0d1018]/94"
            />
          </div>
        </div>
      )}

      {/* Bottom Area: Clean Interaction Prompts & Toggleable [H] Controls Card */}
      <div className="flex flex-col gap-1.5">
        {hud.nearMerchant && (
          <div className="self-center text-xs font-semibold tracking-[0.14em] text-[#f2c96d] text-stroke-dark">
            [{interactUpHint}] Browse Mender Grindle&apos;s Pack
          </div>
        )}
        {hud.nearDreamStatue && !hud.nearMerchant && (
          <div className="self-center text-xs font-semibold tracking-[0.14em] text-[#c4b5fd] text-stroke-dark">
            [{interactUpHint}] Ascend Godhome Pantheon (Bindings &amp; Records)
          </div>
        )}
        {hud.nearBench && !hud.nearMerchant && !hud.nearDreamStatue && (
          <div className="self-center text-xs font-semibold tracking-[0.14em] text-[#f2c96d] text-stroke-dark">
            [R] Rest at Sanctuary Bench &amp; Open Loadout
          </div>
        )}

        <div className="flex items-end justify-end">
          <div className="flex flex-col items-end gap-2">
            {showControls && (
              <div
                role="region"
                aria-label="Controls Reference"
                className="pointer-events-auto w-72 sm:w-80 rounded-xs border border-[#c89e52]/65 bg-[#0e111b]/95 p-3.5 shadow-2xl ring-1 ring-inset ring-[#f2c96d]/15"
              >
                <div className="flex items-center justify-between border-b border-[#2b3145] pb-1.5">
                  <span className="font-display text-[11px] font-semibold uppercase tracking-[0.16em] text-[#f2c96d]">
                    Controls Reference
                  </span>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={onToggleControls}
                    className="cursor-pointer text-[11px] text-[#a9a190] hover:text-[#ece6d8]"
                  >
                    [H] Close
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-[#d6cec0]">
                  <span><strong className="text-[#ece6d8]">{leftKey} / {rightKey}</strong> Move</span>
                  <span><strong className="text-[#ece6d8]">{jumpKey} / {upKey}</strong> Jump</span>
                  <span><strong className="text-[#ece6d8]">{dashKey}</strong> Dash</span>
                  <span><strong className="text-[#ece6d8]">{slashKey}</strong> Slash</span>
                  <span><strong className="text-[#ece6d8]">{downKey} + {slashKey}</strong> Pogo</span>
                  <span><strong className="text-[#ece6d8]">{harpoonKey}</strong> Harpoon</span>
                  <span><strong className="text-[#ece6d8]">{lanceKey} / {downKey}+{lanceKey}</strong> Lance / Dive</span>
                  <span><strong className="text-[#ece6d8]">{useToolKey} / {swapHint}</strong> Tool / Swap</span>
                  <span><strong className="text-[#ece6d8]">{bindHealKey}</strong> Bind Heal (45)</span>
                  <span><strong className="text-[#ece6d8]">{wakeKey} / Voice</strong> Wake</span>
                  <span><strong className="text-[#ece6d8]">{loadoutKey}</strong> Loadout</span>
                  <span><strong className="text-[#ece6d8]">{codexKey} / Esc,P</strong> Codex / Pause</span>
                </div>
              </div>
            )}
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleControls();
              }}
              className="pointer-events-auto cursor-pointer rounded-xs border border-[#32384c] bg-[#121521]/88 px-2.5 py-1 text-[11px] font-medium tracking-wide text-[#c9c1b0] transition-colors hover:border-[#c89e52] hover:text-[#f2c96d]"
            >
              [H] Controls
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
