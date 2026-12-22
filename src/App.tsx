import { useCallback, useEffect, useRef, useState } from 'react';
import cavernBgUrl from './assets/images/cavern_bg_1796496365882.jpg';
import { CharmsModal } from './components/CharmsModal';
import { CodexModal } from './components/CodexModal';
import { GameHud } from './components/GameHud';
import { MerchantModal } from './components/MerchantModal';
import { ConfigAndGodotModal, EndGameModal, PauseModal } from './components/Modals';
import { PantheonModal } from './components/PantheonModal';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { TrialsModal } from './components/TrialsModal';
import { loadSaveSlot, saveSaveSlot, type SaveSlotData } from './game/saveSystem';
import {
  applyAudioSettings,
  loadAudioSettings,
  saveAudioSettings,
  soundEngine,
  type AudioSettings,
} from './game/audio';
import {
  loadKeybinds,
  resetKeybinds,
  saveKeybinds,
  type KeybindAction,
  type KeybindMap,
} from './game/keybinds';
import {
  buyCharm,
  buyNotchUpgrade,
  createInitialMetaProgress,
  META_STORAGE_KEY,
  parseMetaProgress,
  serializeMetaProgress,
  toggleEquipCharm,
  type CharmId,
  type MetaProgress,
} from './game/charms';
import {
  CODEX_STORAGE_KEY,
  createEmptyCodexProgress,
  parseCodexProgress,
  recordEnemyDefeat,
  recordItemFound,
  serializeCodexProgress,
  type CodexProgress,
} from './game/codex';
import {
  assignToolToSlot,
  createInitialLoadout,
  equipCrestInLoadout,
  LOADOUT_STORAGE_KEY,
  parseLoadout,
  replenishToolsAtBench,
  serializeLoadout,
  type CrestLoadoutState,
} from './game/crests';
import {
  buyMerchantItem,
  createInitialEconomyProgress,
  ECONOMY_STORAGE_KEY,
  parseEconomyProgress,
  serializeEconomyProgress,
  stringRosaryNecklace,
  unstringRosaryNecklace,
  type EconomyProgress,
  type MerchantItemDef,
} from './game/economy';
import { ThornweaverEngine } from './game/engine';
import {
  createInitialPantheonRecords,
  PANTHEON_STORAGE_KEY,
  parsePantheonRecords,
  recordPantheonClear,
  serializePantheonRecords,
  type PantheonRecords,
} from './game/pantheon';
import type {
  BindingId,
  CrestId,
  GameMode,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  RunStats,
  ToolId,
} from './game/types';
import { WakeWordListener, type VoiceStatus } from './game/wakeWord';

const INITIAL_HUD: HudSnapshot = {
  masks: 5,
  maxMasks: 5,
  bonusMasks: 0,
  silk: 60,
  maxSilk: 100,
  silkGhost: 60,
  shards: 60,
  looseRosaries: 35,
  rosaryNecklaces: 0,
  activeCrest: 'hunter',
  equippedTools: ['straight_pins', 'flea_brew'],
  toolCharges: { straight_pins: 6, sting_shard: 3, flea_brew: 2 },
  toolMaxCharges: { straight_pins: 6, sting_shard: 3, flea_brew: 2 },
  activeToolSlot: 0,
  fleaBrewTimeLeft: 0,
  resonanceActive: false,
  resonanceTimeLeft: 0,
  resonanceCooldownLeft: 0,
  score: 0,
  zoneName: 'The Bramble Threshold',
  biome: 'mossy_grotto',
  roomId: 'room_1',
  mode: 'expedition',
  waveLabel: '',
  nearBench: false,
  nearMerchant: false,
  nearDreamStatue: false,
  nearBellway: false,
  nearWishBoard: false,
  nearFlowerSource: false,
  nearFlowerAltar: false,
  nearElevator: false,
  nearPortalLabel: '',
  hasWallCling: false,
  hasDoubleJump: false,
  hasAbyssalKey: false,
  carryingFlower: false,
  flowerBroken: false,
  completionPct: 0,
  pantheonActive: false,
  pantheonElapsedMs: 0,
  pantheonIntermissionLeft: 0,
  pantheonBindings: [],
  npcLine: '',
  npcSpeech: null,
  silkComboHits: 0,
  silkFlowMult: 1.0,
  silkComboTimerPct: 0,
  maxSilkCombo: 0,
  elapsedSeconds: 0,
  isSteelSoul: false,
  loreBannerTitle: '',
  loreBannerLines: [],
  loreBannerTimer: 0,
  collectNoticeTitle: '',
  collectNoticeSubtitle: '',
  collectNoticeTimer: 0,
  bossActive: false,
  bossName: 'The Hollow Warden',
  bossHp: 420,
  bossMaxHp: 420,
  bossBannerTitle: '',
  bossBannerSubtitle: '',
  bossBannerTimer: 0,
  lastTranscript: '',
  wakeWordBannerTimer: 0,
  codexNoticeTitle: '',
  codexNoticeTimer: 0,
  hasCompass: false,
  miniMap: null,
  gamepadConnected: false,
};

const BEST_SCORE_STORAGE_KEY = 'thornweaver_best_score_v1';

export default function App() {
  const [phase, setPhase] = useState<GamePhase>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [outcome, setOutcome] = useState<Exclude<GameOutcome, null>>('defeat');
  const [endStats, setEndStats] = useState<RunStats>({
    score: 0,
    bestScore: 0,
    elapsedSeconds: 0,
    enemiesDefeated: 0,
    pogosLanded: 0,
    wakeBurstsUsed: 0,
    damageTaken: 0,
    zoneReached: 'The Bramble Threshold',
    bossHpPct: 100,
  });
  const [bestScore, setBestScore] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      return saved ? Number(saved) || 0 : 0;
    } catch {
      return 0;
    }
  });
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() => loadAudioSettings());
  const audioSettingsRef = useRef<AudioSettings>(audioSettings);
  audioSettingsRef.current = audioSettings;
  const [keybinds, setKeybinds] = useState<KeybindMap>(() => loadKeybinds());
  const keybindsRef = useRef<KeybindMap>(keybinds);
  keybindsRef.current = keybinds;
  const isCapturingKeybindRef = useRef(false);
  const [wakeWord, setWakeWord] = useState('awaken');
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [showConfig, setShowConfig] = useState(false);
  const [showSaveSlots, setShowSaveSlots] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [activeSlotIdx, setActiveSlotIdx] = useState<number | null>(null);
  const [isSteelSoul, setIsSteelSoul] = useState(false);
  const isSteelSoulRef = useRef(false);
  isSteelSoulRef.current = isSteelSoul;
  const activeSlotIdxRef = useRef<number | null>(null);
  activeSlotIdxRef.current = activeSlotIdx;
  const [touchMode, setTouchMode] = useState<'auto' | 'on' | 'off'>('auto');

  const handleStartWithSaveSlot = (slotData: SaveSlotData | null, slotIndex: number, mode: GameMode) => {
    const steel = Boolean(slotData?.isSteelSoul);
    setActiveSlotIdx(slotIndex);
    activeSlotIdxRef.current = slotIndex;
    setIsSteelSoul(steel);
    isSteelSoulRef.current = steel;
    engineRef.current?.setSteelSoulMode(steel);
    setShowSaveSlots(false);
    startMode(mode);
  };

  const handleUpdateAudioSettings = useCallback((next: AudioSettings) => {
    soundEngine.unlock();
    audioSettingsRef.current = next;
    setAudioSettings(next);
    saveAudioSettings(next);
    applyAudioSettings(next);
  }, []);

  const handleMusicVolumeChange = useCallback(
    (vol: number) => {
      handleUpdateAudioSettings({ ...audioSettingsRef.current, choir: vol });
    },
    [handleUpdateAudioSettings]
  );

  const handleSfxVolumeChange = useCallback(
    (vol: number) => {
      handleUpdateAudioSettings({ ...audioSettingsRef.current, sfx: vol });
    },
    [handleUpdateAudioSettings]
  );

  const handleChangeKeybind = useCallback((action: KeybindAction, code: string) => {
    const next: KeybindMap = { ...keybindsRef.current, [action]: code };
    keybindsRef.current = next;
    setKeybinds(next);
    saveKeybinds(next);
    engineRef.current?.setKeybinds(next);
  }, []);

  const handleResetKeybinds = useCallback(() => {
    const next = resetKeybinds();
    keybindsRef.current = next;
    setKeybinds(next);
    engineRef.current?.setKeybinds(next);
  }, []);
  const [showCodex, setShowCodex] = useState(false);
  const [showCharms, setShowCharms] = useState(false);
  const [showTrials, setShowTrials] = useState(false);
  const [showMerchant, setShowMerchant] = useState(false);
  const [showPantheon, setShowPantheon] = useState(false);
  const [currentMode, setCurrentMode] = useState<GameMode>('expedition');
  const [codexUnread, setCodexUnread] = useState(0);
  const [initError, setInitError] = useState<string | null>(null);
  const [codexProgress, setCodexProgress] = useState<CodexProgress>(() => {
    try {
      return parseCodexProgress(localStorage.getItem(CODEX_STORAGE_KEY));
    } catch {
      return createEmptyCodexProgress();
    }
  });
  const [metaProgress, setMetaProgress] = useState<MetaProgress>(() => {
    try {
      return parseMetaProgress(localStorage.getItem(META_STORAGE_KEY));
    } catch {
      return createInitialMetaProgress();
    }
  });
  const [loadout, setLoadout] = useState<CrestLoadoutState>(() => {
    try {
      return parseLoadout(localStorage.getItem(LOADOUT_STORAGE_KEY));
    } catch {
      return createInitialLoadout();
    }
  });
  const [economy, setEconomy] = useState<EconomyProgress>(() => {
    try {
      return parseEconomyProgress(localStorage.getItem(ECONOMY_STORAGE_KEY));
    } catch {
      return createInitialEconomyProgress();
    }
  });
  const [pantheonRecords, setPantheonRecords] = useState<PantheonRecords>(() => {
    try {
      return parsePantheonRecords(localStorage.getItem(PANTHEON_STORAGE_KEY));
    } catch {
      return createInitialPantheonRecords();
    }
  });
  const [activeBindings, setActiveBindings] = useState<BindingId[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ThornweaverEngine | null>(null);
  const voiceRef = useRef<WakeWordListener | null>(null);
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const resumeOnOverlayCloseRef = useRef(false);
  const codexProgressRef = useRef<CodexProgress>(codexProgress);
  codexProgressRef.current = codexProgress;
  const metaProgressRef = useRef<MetaProgress>(metaProgress);
  metaProgressRef.current = metaProgress;
  const loadoutRef = useRef<CrestLoadoutState>(loadout);
  loadoutRef.current = loadout;
  const economyRef = useRef<EconomyProgress>(economy);
  economyRef.current = economy;
  const pantheonRecordsRef = useRef<PantheonRecords>(pantheonRecords);
  pantheonRecordsRef.current = pantheonRecords;
  const activeBindingsRef = useRef<BindingId[]>(activeBindings);
  activeBindingsRef.current = activeBindings;
  const sessionDeathsRef = useRef(0);

  const commitMeta = useCallback((next: MetaProgress, syncEngine = true) => {
    metaProgressRef.current = next;
    setMetaProgress(next);
    try {
      localStorage.setItem(META_STORAGE_KEY, serializeMetaProgress(next));
    } catch {
      // ignore storage errors
    }
    if (syncEngine) {
      engineRef.current?.setEquippedCharms(next.equippedCharmIds);
      engineRef.current?.setTotalShards(next.shards);
    }
  }, []);

  const commitLoadout = useCallback((next: CrestLoadoutState, syncEngine = true) => {
    loadoutRef.current = next;
    setLoadout(next);
    try {
      localStorage.setItem(LOADOUT_STORAGE_KEY, serializeLoadout(next));
    } catch {
      // ignore storage errors
    }
    if (syncEngine) {
      engineRef.current?.setLoadout(next);
    }
  }, []);

  const commitEconomy = useCallback((next: EconomyProgress, syncEngine = true) => {
    economyRef.current = next;
    setEconomy(next);
    try {
      localStorage.setItem(ECONOMY_STORAGE_KEY, serializeEconomyProgress(next));
    } catch {
      // ignore storage errors
    }
    if (syncEngine) {
      engineRef.current?.setEconomy(next);
    }
  }, []);

  const commitPantheonRecords = useCallback((next: PantheonRecords) => {
    pantheonRecordsRef.current = next;
    setPantheonRecords(next);
    try {
      localStorage.setItem(PANTHEON_STORAGE_KEY, serializePantheonRecords(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  // Keep body[data-state] synced with state machine
  useEffect(() => {
    try {
      document.body.dataset.state = phase;
    } catch {
      // ignore dataset write issues
    }
  }, [phase]);

  // Mount isolated Canvas2D engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: ThornweaverEngine;
    try {
      engine = new ThornweaverEngine(
        canvas,
        {
          onHudUpdate: (snap) => setHud(snap),
          onGameEnd: (endOutcome, stats) => {
            if (endOutcome === 'defeat') {
              sessionDeathsRef.current = stats.deaths ?? sessionDeathsRef.current + 1;
              engineRef.current?.setSessionDeaths(sessionDeathsRef.current);
              if (isSteelSoulRef.current && activeSlotIdxRef.current !== null) {
                const existing = loadSaveSlot(activeSlotIdxRef.current);
                if (existing) {
                  saveSaveSlot({
                    slotIndex: existing.slotIndex,
                    isSteelSoul: true,
                    isDead: true,
                    mode: existing.mode,
                    campaign: existing.campaign,
                    economy: existing.economy,
                    loadout: existing.loadout,
                    equippedCharms: existing.equippedCharms,
                    playtimeSeconds: Math.round(existing.playtimeSeconds + stats.elapsedSeconds),
                    completionPct: existing.completionPct,
                  });
                }
              }
            }
            setOutcome(endOutcome);
            setEndStats({
              ...stats,
              deaths: stats.deaths ?? sessionDeathsRef.current,
              equippedCharmIds: stats.equippedCharmIds ?? metaProgressRef.current.equippedCharmIds,
            });
            setBestScore(stats.bestScore);
            try {
              localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(stats.bestScore));
            } catch {
              // ignore storage errors
            }
            setPhase('gameover');
          },
          onPauseRequest: () => {
            setPhase((prev) => (prev === 'playing' ? 'paused' : prev));
          },
          onEnemyDefeated: (archetype) => {
            const { next, newlyUnlocked } = recordEnemyDefeat(codexProgressRef.current, archetype);
            codexProgressRef.current = next;
            setCodexProgress(next);
            try {
              localStorage.setItem(CODEX_STORAGE_KEY, serializeCodexProgress(next));
            } catch {
              // ignore storage errors
            }
            if (newlyUnlocked) {
              setCodexUnread((prev) => prev + 1);
              engineRef.current?.showCodexNotice(newlyUnlocked.name);
            }
          },
          onRelicFound: (relicId) => {
            const { next, newlyUnlocked } = recordItemFound(codexProgressRef.current, relicId);
            codexProgressRef.current = next;
            setCodexProgress(next);
            try {
              localStorage.setItem(CODEX_STORAGE_KEY, serializeCodexProgress(next));
            } catch {
              // ignore storage errors
            }
            if (newlyUnlocked) {
              setCodexUnread((prev) => prev + 1);
            }
          },
          onShardsCollected: (amount) => {
            const next: MetaProgress = {
              ...metaProgressRef.current,
              shards: metaProgressRef.current.shards + amount,
            };
            commitMeta(next, false);
          },
          onShardsUpdated: (totalShards) => {
            const next: MetaProgress = {
              ...metaProgressRef.current,
              shards: totalShards,
            };
            commitMeta(next, false);
          },
          onLoadoutChange: (nextLoadout) => {
            commitLoadout(nextLoadout, false);
          },
          onEconomyChange: (nextEconomy) => {
            commitEconomy(nextEconomy, false);
          },
          onModeCleared: (mode) => {
            const cur = metaProgressRef.current;
            const next: MetaProgress = {
              ...cur,
              dreamDefeats: mode === 'dream_vesper' ? cur.dreamDefeats + 1 : cur.dreamDefeats,
              scarletDefeats: mode === 'scarlet_cantor' ? cur.scarletDefeats + 1 : cur.scarletDefeats,
              pantheonClears: mode === 'pantheon' ? cur.pantheonClears + 1 : cur.pantheonClears,
            };
            commitMeta(next, false);
          },
          onPantheonClear: (timeMs, bindings, radiantBosses) => {
            const nextRec = recordPantheonClear(pantheonRecordsRef.current, timeMs, bindings, radiantBosses);
            commitPantheonRecords(nextRec);
          },
          onBenchRest: () => {
            if (phaseRef.current === 'playing') {
              resumeOnOverlayCloseRef.current = true;
              setPhase('paused');
              setShowCharms(true);
            }
          },
          onOpenMerchant: () => {
            if (phaseRef.current === 'playing') {
              resumeOnOverlayCloseRef.current = true;
              setPhase('paused');
              setShowMerchant(true);
            }
          },
          onOpenPantheon: () => {
            if (phaseRef.current === 'playing') {
              resumeOnOverlayCloseRef.current = true;
              setPhase('paused');
              setShowPantheon(true);
            }
          },
        },
        cavernBgUrl,
        bestScore,
        codexProgressRef.current.itemsFound,
        metaProgressRef.current.equippedCharmIds,
        metaProgressRef.current.shards,
        loadoutRef.current,
        economyRef.current,
        activeBindingsRef.current
      );
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Unable to initialize game renderer.');
      return;
    }

    engineRef.current = engine;
    engine.setKeybinds(keybindsRef.current);
    applyAudioSettings(audioSettingsRef.current);
    engine.setPhase(phaseRef.current);

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    applyAudioSettings(audioSettings);
  }, [audioSettings]);

  useEffect(() => {
    if (phase !== 'paused') {
      isCapturingKeybindRef.current = false;
    }
  }, [phase]);

  // Sync phase changes to engine and procedural sound engine
  useEffect(() => {
    engineRef.current?.setPhase(phase);
    if (phase === 'title') {
      soundEngine.setMusicState({ intensity: 'title', paused: false });
      soundEngine.updateLanternHum(0);
    } else if (phase === 'paused' || phase === 'gameover') {
      soundEngine.setMusicState({ intensity: 'exploration', paused: true });
      soundEngine.updateLanternHum(0);
    }
  }, [phase]);

  // Setup optional Wake-Word Voice Listener
  useEffect(() => {
    const listener = new WakeWordListener({
      onWakeWord: (word) => {
        engineRef.current?.triggerVoiceWakeWord(word);
      },
      onTranscript: (text) => {
        engineRef.current?.setTranscriptHint(text);
      },
      onStatus: (status) => {
        setVoiceStatus(status);
      },
    });
    if (!listener.isSupported()) {
      setVoiceStatus('unsupported');
    }
    voiceRef.current = listener;
    return () => {
      listener.stop();
    };
  }, []);

  useEffect(() => {
    voiceRef.current?.setWakeWord(wakeWord);
  }, [wakeWord]);

  const startMode = useCallback(
    (mode: GameMode) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setCurrentMode(mode);
      setShowConfig(false);
      setShowCodex(false);
      setShowCharms(false);
      setShowTrials(false);
      setShowMerchant(false);
      setShowPantheon(false);
      setShowControls(false);
      resumeOnOverlayCloseRef.current = false;
      engineRef.current?.setEquippedCharms(metaProgressRef.current.equippedCharmIds);
      engineRef.current?.setTotalShards(metaProgressRef.current.shards);
      engineRef.current?.setLoadout(loadoutRef.current);
      engineRef.current?.setEconomy(economyRef.current);
      engineRef.current?.setPantheonBindings(activeBindingsRef.current);
      engineRef.current?.setSessionDeaths(sessionDeathsRef.current);
      engineRef.current?.setSteelSoulMode(isSteelSoulRef.current);
      engineRef.current?.setKeybinds(keybindsRef.current);
      engineRef.current?.resetRun(bestScore, mode);
      setPhase('playing');
      canvasRef.current?.focus();
    },
    [bestScore]
  );

  const startGame = useCallback(() => {
    setActiveSlotIdx(null);
    activeSlotIdxRef.current = null;
    setIsSteelSoul(false);
    isSteelSoulRef.current = false;
    startMode('expedition');
  }, [startMode]);

  const openCodex = useCallback(() => {
    setCodexUnread(0);
    setShowConfig(false);
    setShowCharms(false);
    setShowTrials(false);
    setShowMerchant(false);
    setShowPantheon(false);
    if (phaseRef.current === 'playing') {
      resumeOnOverlayCloseRef.current = true;
      setPhase('paused');
    } else {
      resumeOnOverlayCloseRef.current = false;
    }
    setShowCodex(true);
  }, []);

  const closeCodex = useCallback(() => {
    setShowCodex(false);
    if (resumeOnOverlayCloseRef.current && phaseRef.current === 'paused') {
      resumeOnOverlayCloseRef.current = false;
      setPhase('playing');
      canvasRef.current?.focus();
    }
  }, []);

  const openCharms = useCallback(() => {
    setShowConfig(false);
    setShowCodex(false);
    setShowTrials(false);
    setShowMerchant(false);
    setShowPantheon(false);
    if (phaseRef.current === 'playing') {
      resumeOnOverlayCloseRef.current = true;
      setPhase('paused');
    } else {
      resumeOnOverlayCloseRef.current = false;
    }
    setShowCharms(true);
  }, []);

  const closeCharms = useCallback(() => {
    setShowCharms(false);
    if (resumeOnOverlayCloseRef.current && phaseRef.current === 'paused') {
      resumeOnOverlayCloseRef.current = false;
      setPhase('playing');
      canvasRef.current?.focus();
    }
  }, []);

  const closeMerchant = useCallback(() => {
    setShowMerchant(false);
    if (resumeOnOverlayCloseRef.current && phaseRef.current === 'paused') {
      resumeOnOverlayCloseRef.current = false;
      setPhase('playing');
      canvasRef.current?.focus();
    }
  }, []);

  const openPantheon = useCallback(() => {
    setShowConfig(false);
    setShowCodex(false);
    setShowCharms(false);
    setShowTrials(false);
    setShowMerchant(false);
    if (phaseRef.current === 'playing') {
      resumeOnOverlayCloseRef.current = true;
      setPhase('paused');
    } else {
      resumeOnOverlayCloseRef.current = false;
    }
    setShowPantheon(true);
  }, []);

  const closePantheon = useCallback(() => {
    setShowPantheon(false);
    if (resumeOnOverlayCloseRef.current && phaseRef.current === 'paused') {
      resumeOnOverlayCloseRef.current = false;
      setPhase('playing');
      canvasRef.current?.focus();
    }
  }, []);

  const openTrials = useCallback(() => {
    setShowConfig(false);
    setShowCodex(false);
    setShowCharms(false);
    setShowMerchant(false);
    setShowPantheon(false);
    setShowTrials(true);
  }, []);

  const handleToggleEquipCharm = useCallback(
    (id: CharmId) => {
      const { next, reason } = toggleEquipCharm(metaProgressRef.current, id);
      if (!reason) commitMeta(next);
      return { ok: !reason, reason };
    },
    [commitMeta]
  );

  const handleBuyCharm = useCallback(
    (id: CharmId) => {
      const { next, ok, reason } = buyCharm(metaProgressRef.current, id);
      if (ok) commitMeta(next);
      return { ok, reason };
    },
    [commitMeta]
  );

  const handleBuyNotch = useCallback(() => {
    const { next, ok, reason } = buyNotchUpgrade(metaProgressRef.current);
    if (ok) commitMeta(next);
    return { ok, reason };
  }, [commitMeta]);

  const handleEquipCrest = useCallback(
    (crestId: CrestId) => {
      const next = equipCrestInLoadout(loadoutRef.current, crestId);
      commitLoadout(next);
    },
    [commitLoadout]
  );

  const handleAssignTool = useCallback(
    (slot: 0 | 1, toolId: ToolId | null) => {
      const next = assignToolToSlot(loadoutRef.current, slot, toolId);
      commitLoadout(next);
    },
    [commitLoadout]
  );

  const handleSelectToolSlot = useCallback(
    (slot: 0 | 1) => {
      const next: CrestLoadoutState = {
        ...loadoutRef.current,
        activeToolSlot: slot,
      };
      commitLoadout(next);
    },
    [commitLoadout]
  );

  const handleReplenishTools = useCallback(() => {
    const res = replenishToolsAtBench(loadoutRef.current, metaProgressRef.current.shards);
    if (res.chargesRestored > 0) {
      commitLoadout(res.nextLoadout);
      commitMeta({ ...metaProgressRef.current, shards: res.remainingShards });
    }
    return { chargesRestored: res.chargesRestored, shardsSpent: res.shardsSpent };
  }, [commitLoadout, commitMeta]);

  const handleStringRosary = useCallback(() => {
    const res = stringRosaryNecklace(economyRef.current);
    if (res.ok) commitEconomy(res.next);
    return { ok: res.ok, reason: res.reason };
  }, [commitEconomy]);

  const handleUnstringRosary = useCallback(() => {
    const res = unstringRosaryNecklace(economyRef.current);
    if (res.ok) commitEconomy(res.next);
    return { ok: res.ok };
  }, [commitEconomy]);

  const handleBuyMerchantItem = useCallback(
    (itemId: MerchantItemDef['id']) => {
      const res = buyMerchantItem(economyRef.current, itemId);
      if (res.ok) {
        commitEconomy(res.next);
        if (itemId === 'shop_tool_upgrade') {
          const upgraded: CrestLoadoutState = {
            ...loadoutRef.current,
            toolUpgradeOwned: true,
            toolCharges: {
              straight_pins: loadoutRef.current.toolCharges.straight_pins + 2,
              sting_shard: loadoutRef.current.toolCharges.sting_shard + 2,
              flea_brew: loadoutRef.current.toolCharges.flea_brew + 2,
            },
          };
          commitLoadout(upgraded);
        }
      }
      return res;
    },
    [commitEconomy, commitLoadout]
  );

  const handleToggleBinding = useCallback((id: BindingId) => {
    setActiveBindings((prev) => {
      const next = prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id];
      activeBindingsRef.current = next;
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    handleUpdateAudioSettings({
      ...audioSettingsRef.current,
      muted: !audioSettingsRef.current.muted,
    });
  }, [handleUpdateAudioSettings]);

  const toggleVoice = useCallback(() => {
    const listener = voiceRef.current;
    if (!listener) return;
    if (voiceStatus === 'listening') {
      listener.stop();
    } else {
      listener.start();
    }
  }, [voiceStatus]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (isCapturingKeybindRef.current) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (isTyping) return;

      const binds = keybindsRef.current;

      if (showMerchant) {
        if (e.code === 'Escape') {
          e.preventDefault();
          closeMerchant();
        }
        return;
      }

      if (showPantheon) {
        if (e.code === 'Escape') {
          e.preventDefault();
          closePantheon();
        }
        return;
      }

      if (showCharms) {
        if (e.code === 'Escape' || e.code === binds.loadout) {
          e.preventDefault();
          closeCharms();
        }
        return;
      }

      if (showTrials) {
        if (e.code === 'Escape') setShowTrials(false);
        return;
      }

      if (showCodex) {
        if (e.code === 'Escape' || e.code === binds.codex) {
          e.preventDefault();
          closeCodex();
        }
        return;
      }

      if (showConfig) {
        if (e.code === 'Escape') setShowConfig(false);
        return;
      }

      if (e.code === binds.loadout) {
        e.preventDefault();
        openCharms();
        return;
      }

      if (e.code === binds.codex) {
        e.preventDefault();
        openCodex();
        return;
      }

      if (phaseRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startGame();
        return;
      }

      if (e.code === 'Escape' || e.key === 'Escape' || e.code === 'KeyP') {
        if (phaseRef.current === 'playing') {
          e.preventDefault();
          setPhase('paused');
          return;
        }
        if (phaseRef.current === 'paused') {
          e.preventDefault();
          setPhase('playing');
          return;
        }
      }

      if (e.code === 'KeyM') {
        toggleMute();
      } else if (e.code === 'KeyV') {
        toggleVoice();
      } else if (e.code === 'KeyH' && phaseRef.current === 'playing') {
        e.preventDefault();
        setShowControls((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [
    showMerchant,
    showPantheon,
    showCharms,
    showTrials,
    showCodex,
    showConfig,
    closeMerchant,
    closePantheon,
    closeCharms,
    closeCodex,
    openCharms,
    openCodex,
    startGame,
    toggleMute,
    toggleVoice,
  ]);

  const anyModalOpen = showConfig || showCodex || showCharms || showTrials || showMerchant || showPantheon;
  const activeSaveSlot = activeSlotIdx !== null ? loadSaveSlot(activeSlotIdx) : null;
  const pausePlaytimeSeconds = hud.elapsedSeconds + (activeSaveSlot?.playtimeSeconds ?? 0);
  const pauseCompletionPct = Math.max(hud.completionPct, activeSaveSlot?.completionPct ?? 0);

  return (
    <main className="relative h-screen w-screen overflow-hidden select-none bg-[#080a10]">
      {/* Isolated Canvas2D Container */}
      <div className="absolute inset-0 z-0 flex items-center justify-center overflow-hidden bg-[#080a10]">
        <canvas
          ref={canvasRef}
          data-testid="game-canvas"
          tabIndex={0}
          className="block h-full w-full object-contain outline-none"
        />
      </div>

      {initError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b0d14] p-6 text-center">
          <div className="w-full max-w-md rounded-xs border border-[#c89e52]/55 bg-[#111420] p-7">
            <h1 className="font-display text-lg font-semibold tracking-[0.16em] text-[#f3ede0]">
              RENDERER UNAVAILABLE
            </h1>
            <p className="mt-2 text-sm text-[#c7bfb0]">{initError}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 cursor-pointer rounded-xs border border-[#e5bd6f]/85 bg-[#a83232] px-5 py-2 text-sm font-semibold text-[#fbf6eb]"
            >
              Reload
            </button>
          </div>
        </div>
      )}

      {/* Title Screen */}
      {phase === 'title' && (
        <TitleScreen
          onStart={startGame}
          onOpenSaveSlots={() => setShowSaveSlots(true)}
          onOpenCharms={openCharms}
          onOpenTrials={openTrials}
          onOpenPantheon={openPantheon}
          onOpenCodex={openCodex}
          onOpenConfig={() => setShowConfig(true)}
          bestScore={bestScore}
        />
      )}

      {/* Playing HUD */}
      {(phase === 'playing' || phase === 'paused') && (
        <GameHud
          hud={hud}
          wakeWord={wakeWord}
          voiceStatus={voiceStatus}
          muted={audioSettings.muted}
          codexUnread={codexUnread}
          showControls={showControls}
          keybinds={keybinds}
          onToggleControls={() => setShowControls((prev) => !prev)}
          onToggleMute={toggleMute}
          onToggleVoice={toggleVoice}
          onSelectToolSlot={handleSelectToolSlot}
          onOpenCodex={openCodex}
          onOpenCharms={openCharms}
          onPause={() => setPhase('paused')}
          onManualWake={() => engineRef.current?.triggerVoiceWakeWord(wakeWord)}
        />
      )}

      {/* Virtual Mobile Touch Controls Overlay */}
      {phase === 'playing' && (
        <TouchControls
          touchMode={touchMode}
          onVirtualInput={(acts) => engineRef.current?.setVirtualInput(acts)}
        />
      )}

      {/* Pause Modal */}
      {phase === 'paused' && !anyModalOpen && (
        <PauseModal
          onResume={() => {
            isCapturingKeybindRef.current = false;
            setPhase('playing');
            canvasRef.current?.focus();
          }}
          onRestart={() => startMode(currentMode)}
          onOpenSaveSlots={() => setShowSaveSlots(true)}
          onOpenCharms={openCharms}
          onOpenTrials={openTrials}
          onOpenCodex={openCodex}
          onOpenConfig={() => setShowConfig(true)}
          onTitle={() => {
            isCapturingKeybindRef.current = false;
            sessionDeathsRef.current = 0;
            setActiveSlotIdx(null);
            activeSlotIdxRef.current = null;
            setIsSteelSoul(false);
            isSteelSoulRef.current = false;
            setShowControls(false);
            setPhase('title');
          }}
          touchMode={touchMode}
          onChangeTouchMode={setTouchMode}
          showControls={showControls}
          onToggleControls={() => setShowControls((prev) => !prev)}
          roomName={hud.zoneName}
          playtimeSeconds={pausePlaytimeSeconds}
          completionPct={pauseCompletionPct}
          maxCombo={hud.maxSilkCombo}
          isSteelSoul={isSteelSoul || hud.isSteelSoul}
          audioSettings={audioSettings}
          onUpdateAudioSettings={handleUpdateAudioSettings}
          keybinds={keybinds}
          onChangeKeybind={handleChangeKeybind}
          onResetKeybinds={handleResetKeybinds}
          onCapturingKeybindChange={(capturing) => {
            isCapturingKeybindRef.current = capturing;
          }}
        />
      )}

      {/* Victory / Defeat Modal */}
      {phase === 'gameover' && !anyModalOpen && (
        <EndGameModal
          outcome={outcome}
          stats={endStats}
          onRestart={() => startMode(currentMode)}
          onOpenCharms={openCharms}
          onOpenCodex={openCodex}
          onTitle={() => {
            sessionDeathsRef.current = 0;
            setActiveSlotIdx(null);
            activeSlotIdxRef.current = null;
            setIsSteelSoul(false);
            isSteelSoulRef.current = false;
            setShowControls(false);
            setPhase('title');
          }}
        />
      )}

      {/* Bench Loadout, Crests, Tools, Rosaries & Charms Modal */}
      {showCharms && (
        <CharmsModal
          meta={metaProgress}
          loadout={loadout}
          economy={economy}
          onToggleEquip={handleToggleEquipCharm}
          onBuyCharm={handleBuyCharm}
          onBuyNotch={handleBuyNotch}
          onEquipCrest={handleEquipCrest}
          onAssignTool={handleAssignTool}
          onReplenishTools={handleReplenishTools}
          onStringRosary={handleStringRosary}
          onUnstringRosary={handleUnstringRosary}
          onClose={closeCharms}
        />
      )}

      {/* Mender Grindle Merchant Modal */}
      {showMerchant && (
        <MerchantModal
          economy={economy}
          onBuyItem={handleBuyMerchantItem}
          onUnstringNecklace={handleUnstringRosary}
          onClose={closeMerchant}
        />
      )}

      {/* Godhome Pantheon Launcher Modal */}
      {showPantheon && (
        <PantheonModal
          records={pantheonRecords}
          activeBindings={activeBindings}
          onToggleBinding={handleToggleBinding}
          onStartPantheon={() => startMode('pantheon')}
          onClose={closePantheon}
        />
      )}

      {/* Sanctum Trials Modal */}
      {showTrials && (
        <TrialsModal
          meta={metaProgress}
          onStartMode={(mode) => startMode(mode)}
          onOpenPantheon={openPantheon}
          onClose={() => setShowTrials(false)}
        />
      )}

      {/* Codex & Lore Journal Modal */}
      {showCodex && (
        <CodexModal
          progress={codexProgress}
          onClose={closeCodex}
        />
      )}

      {/* Wake Word & Godot 4 GDScript Modal */}
      {showConfig && (
        <ConfigAndGodotModal
          wakeWord={wakeWord}
          voiceStatus={voiceStatus}
          musicVolume={audioSettings.choir}
          sfxVolume={audioSettings.sfx}
          onChangeWakeWord={setWakeWord}
          onToggleVoice={toggleVoice}
          onMusicVolumeChange={handleMusicVolumeChange}
          onSfxVolumeChange={handleSfxVolumeChange}
          onClose={() => setShowConfig(false)}
        />
      )}

      {/* Save Slots & JSON Backup Modal */}
      {showSaveSlots && (
        <SaveSlotsModal
          onStartWithSlot={handleStartWithSaveSlot}
          onClose={() => setShowSaveSlots(false)}
        />
      )}
    </main>
  );
}
