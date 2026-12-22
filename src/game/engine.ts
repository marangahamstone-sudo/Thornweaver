import {
  ArtCache,
  renderAdditiveLightingArt,
  renderBellArt,
  renderBellSoundwaveArt,
  renderCollectibleNodeArt,
  renderDeathCocoonArt,
  renderDestructibleArt,
  renderEnemyArt,
  renderFallingStalactitesArt,
  renderFarAtmosphericArches,
  renderGrappleRingArt,
  renderLeverGateArt,
  renderLoreTabletArt,
  renderLyraArt,
  renderMidgroundCathedral,
  renderMovingHazardArt,
  renderParryFlashArt,
  renderPlatformArt,
  renderPlayerSpellArt,
  renderProjectileArt,
  renderRainArt,
  renderRelicArt,
  renderResonanceDoorArt,
  renderRosaryDropArt,
  renderShardArt,
  renderShrineArt,
  renderSilkOrbDropArt,
  renderSilkRibbonTrailArt,
  renderSlashArcArt,
  renderStingShardTrapArt,
  renderThreadStormArt,
  renderThrownNeedleArt,
  renderToolPinArt,
  renderWorldProps as renderWorldPropsArt,
} from './art';
import { soundSynth } from './audio';
import {
  computeCharmModifiers,
  type CharmId,
  type CharmModifiers,
} from './charms';
import { getCodexEntryById } from './codex';
import {
  createInitialLoadout,
  getAllToolMaxCharges,
  getCrestDef,
  getToolDef,
  replenishToolsAtBench,
  type CrestLoadoutState,
} from './crests';
import {
  applyMaskShardPickup,
  applySpoolFragmentPickup,
  createInitialEconomyProgress,
  dropCocoonOnDeath,
  recoverCocoon,
  type EconomyProgress,
} from './economy';
import { GamepadPoller, pollBrowserGamepad } from './gamepad';
import { loadKeybinds, type KeybindMap } from './keybinds';
import {
  createArenaLevel,
  createCathedralLevel,
  createLadyHornetBossEnemy,
  createScarletCantorBossEnemy,
  createVesperBossEnemy,
  getZoneName,
  HUB_LANDMARKS,
  type LevelData,
} from './level';
import { applyBindingCaps, PANTHEON_BOSS_SEQUENCE } from './pantheon';
import {
  activateWakeResonance,
  applyPogoBounce,
  approach,
  canBindHeal,
  circleIntersectsRect,
  clamp,
  computeSilkFlowMultiplier,
  computeVictoryScore,
  createInitialPlayer,
  damageEnemy,
  decideHornetNextAttack,
  decideWardenAction,
  getEnemyActiveMeleeHitbox,
  getSilkFlowTier,
  getSlashHitbox,
  isBellActive,
  isBossArchetype,
  isBossContactDamageActive,
  isFrontalShieldBlock,
  isParryOverlap,
  isPlatformSolid,
  isPogoSlash,
  PHYSICS,
  rectsOverlap,
  resolveSlashDirection,
  SILK_COMBO_TIMEOUT,
} from './rules';
import type {
  ActorPos,
  BellSoundwave,
  BindingId,
  Enemy,
  EnemyArchetype,
  FallingStalactite,
  GameMode,
  GameOutcome,
  GamePhase,
  HudSnapshot,
  InputSnapshot,
  LightSource,
  MiniMapState,
  NpcSpeechBubble,
  ParryFlash,
  Platform,
  PlayerSpellProj,
  PlayerState,
  Projectile,
  RosaryDrop,
  RunStats,
  ShardDrop,
  SilkOrbDrop,
  SilkRibbonNode,
  StingShardTrap,
  ThreadStorm,
  ThrownNeedle,
  ToolId,
  ToolPinProj,
} from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

interface Afterimage {
  active: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  color: string;
}

const MAX_PARTICLES = 320;
const MAX_AFTERIMAGES = 16;
const VIRTUAL_HEIGHT = 720;

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameEnd: (outcome: Exclude<GameOutcome, null>, stats: RunStats) => void;
  onPauseRequest: () => void;
  onEnemyDefeated?: (archetype: EnemyArchetype) => void;
  onRelicFound?: (relicId: string) => void;
  onShardsCollected?: (amount: number) => void;
  onShardsUpdated?: (totalShards: number) => void;
  onModeCleared?: (mode: GameMode) => void;
  onBenchRest?: () => void;
  onOpenMerchant?: () => void;
  onOpenPantheon?: () => void;
  onLoadoutChange?: (loadout: CrestLoadoutState) => void;
  onEconomyChange?: (economy: EconomyProgress) => void;
  onPantheonClear?: (timeMs: number, bindings: BindingId[], radiantBosses: string[]) => void;
}

export class ThornweaverEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private phase: GamePhase = 'title';
  private mode: GameMode = 'expedition';
  private waveIndex = 0;
  private waveLabel = '';
  private waveTransitionTimer = 0;
  private rafId: number | null = null;
  private retryTimeoutId: number | null = null;
  private destroyed = false;
  private lastTime = 0;

  private level: LevelData;
  private player: PlayerState;
  private projectiles: Projectile[] = [];
  private playerSpells: PlayerSpellProj[] = [];
  private shardDrops: ShardDrop[] = [];
  private rosaryDrops: RosaryDrop[] = [];
  private silkOrbs: SilkOrbDrop[] = [];
  private toolPins: ToolPinProj[] = [];
  private stingTraps: StingShardTrap[] = [];
  private stalactites: FallingStalactite[] = [];
  private nextStalactiteId = 1;
  private thrownNeedle: ThrownNeedle = {
    active: false,
    ownerId: '',
    x: 0,
    y: 0,
    originX: 0,
    originY: 0,
    dir: 1,
    phase: 'out',
    timer: 0,
    maxDist: 540,
  };
  private threadStorm: ThreadStorm = {
    active: false,
    x: 0,
    y: 0,
    radius: 0,
    maxRadius: 142,
    timer: 0,
    maxTimer: 1.15,
    spin: 0,
  };
  private nextProjId = 1;
  private nextShardId = 1;
  private nextSpellId = 1;
  private nextDropId = 1;
  private sessionShards = 0;
  private sessionDeaths = 0;
  private charmMods: CharmModifiers = computeCharmModifiers(['longneedle']);
  private equippedCharms: CharmId[] = ['longneedle'];
  private loadout: CrestLoadoutState = createInitialLoadout();
  private economy: EconomyProgress = createInitialEconomyProgress();
  private pantheonBindings: BindingId[] = [];
  private pantheonElapsedMs = 0;
  private pantheonIntermissionActive = false;
  private pantheonIntermissionTimer = 0;
  private pantheonBossDamageTaken = 0;
  private pantheonRadiantBosses: string[] = [];
  private nearBench = false;
  private nearMerchant = false;
  private nearDreamStatue = false;
  private npcLine = '';
  private npcSpeech: NpcSpeechBubble | null = null;
  private activeNpcAnchor: { id: string; speaker: string; text: string; worldX: number; worldY: number } | null = null;
  private bellSoundwaves: BellSoundwave[] = [];
  private nextBellWaveId = 1;
  private silkComboHits = 0;
  private maxSilkCombo = 0;
  private silkComboTimer = 0;
  private keybinds: KeybindMap = loadKeybinds();
  private parryFlashes: ParryFlash[] = [];
  private parryGuardTimer = 0;
  private wallCoyoteTimer = 0;
  private lastWallDir: -1 | 0 | 1 = 0;
  private wallJumpLockTimer = 0;
  private wallSlideDustTimer = 0;
  private isWallSliding = false;
  private isSteelSoul = false;
  private loreBannerTitle = '';
  private loreBannerLines: string[] = [];
  private loreBannerTimer = 0;
  private collectNoticeTitle = '';
  private collectNoticeSubtitle = '';
  private collectNoticeTimer = 0;
  private gamepadPoller = new GamepadPoller();
  private gamepadConnected = false;

  // Fixed-size zero-GC pools
  private particles: Particle[] = [];
  private particleCursor = 0;
  private afterimages: Afterimage[] = [];
  private afterimageCursor = 0;
  private ambientMotes: Array<{ x: number; y: number; r: number; speed: number; phase: number }> = [];
  private fgDustMotes: Array<{ x: number; y: number; r: number; vx: number; vy: number; phase: number }> = [];

  // Cloak trailing nodes & silk ribbon trail for Lyra
  private cloakNodes: Array<{ x: number; y: number }> = [];
  private silkTrail: SilkRibbonNode[] = [];
  private lastFootstepHalfCycle = 0;

  // Reusable per-frame lighting & actor proximity arrays (zero GC churn)
  private frameLights: LightSource[] = [];
  private frameActors: ActorPos[] = [];

  // Camera & juice
  private camX = 0;
  private camY = 0;
  private trauma = 0;
  private hitstopTimer = 0;
  private bossTriggered = false;
  private bossArenaLocked = false;
  private room6GateUnlocked = false;
  private room6BossTriggered = false;
  private bossBannerTitle = '';
  private bossBannerSubtitle = '';
  private bossBannerTimer = 0;
  private infectionParticleTimer = 0;
  private deathDelayTimer = 0;
  private victoryDelayTimer = 0;
  private pendingOutcome: Exclude<GameOutcome, null> | null = null;

  // Run statistics
  private stats: RunStats = {
    score: 0,
    bestScore: 0,
    elapsedSeconds: 0,
    enemiesDefeated: 0,
    pogosLanded: 0,
    wakeBurstsUsed: 0,
    damageTaken: 0,
    zoneReached: 'The Bramble Threshold',
    bossHpPct: 100,
  };

  // Input state
  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private justReleased = new Set<string>();
  private mouseClientX = 640;
  private mouseClientY = 360;
  private mouseCanvasX = 640;
  private mouseCanvasY = 360;
  private pointerAimActive = false;
  private externalWakeQueued = false;
  private lastTranscript = '';
  private wakeBannerTimer = 0;
  private codexNoticeTitle = '';
  private codexNoticeTimer = 0;
  private discoveredRelicIds = new Set<string>();

  private virtualInput = {
    left: false,
    right: false,
    up: false,
    down: false,
    jump: false,
    slash: false,
    dash: false,
    harpoon: false,
    bind: false,
    spell: false,
    tool: false,
    wake: false,
    map: false,
    pause: false,
  };

  public setVirtualInput(v: typeof this.virtualInput): void {
    this.virtualInput = v;
    if (v.pause) {
      this.callbacks.onPauseRequest();
    }
  }

  // Canvas dimensions & backdrop
  private viewWidth = 1280;
  private viewHeight = 720;
  private dpr = 1;
  private resizeObserver: ResizeObserver | null = null;
  private bgImage: HTMLImageElement | null = null;
  private bgCacheCanvas: HTMLCanvasElement | null = null;
  private bgLoaded = false;
  private artCache = new ArtCache();

  // Throttled HUD emission
  private hudEmitTimer = 0;
  private lastEmittedZone = '';
  private lastHudSignature = '';
  private timeElapsed = 0;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: EngineCallbacks,
    cavernBgUrl: string,
    initialBestScore = 0,
    initialDiscoveredRelics: string[] = [],
    initialEquippedCharms: CharmId[] = ['longneedle'],
    initialTotalShards = 0,
    initialLoadout?: CrestLoadoutState,
    initialEconomy?: EconomyProgress,
    initialBindings: BindingId[] = []
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas2D context unavailable');
    this.ctx = context;
    this.callbacks = callbacks;
    this.stats.bestScore = initialBestScore;
    this.discoveredRelicIds = new Set(initialDiscoveredRelics);
    this.equippedCharms = [...initialEquippedCharms];
    this.charmMods = computeCharmModifiers(this.equippedCharms);
    this.sessionShards = initialTotalShards;
    if (initialLoadout) this.loadout = initialLoadout;
    if (initialEconomy) this.economy = initialEconomy;
    this.pantheonBindings = [...initialBindings];

    // Pre-allocate pools
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 3,
        color: '#ece6d8',
        gravity: 0,
      });
    }
    for (let i = 0; i < MAX_AFTERIMAGES; i++) {
      this.afterimages.push({
        active: false,
        x: 0,
        y: 0,
        facing: 1,
        alpha: 0,
        color: '#b83b3b',
      });
    }
    for (let i = 0; i < 85; i++) {
      this.ambientMotes.push({
        x: Math.random() * 4200,
        y: Math.random() * 680 - 60,
        r: 1.1 + Math.random() * 2.1,
        speed: 10 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
      });
    }
    for (let i = 0; i < 34; i++) {
      this.fgDustMotes.push({
        x: Math.random(),
        y: Math.random(),
        r: 1.1 + Math.random() * 1.9,
        vx: (Math.random() - 0.35) * 0.018,
        vy: -(0.01 + Math.random() * 0.022),
        phase: Math.random() * Math.PI * 2,
      });
    }

    const img = new Image();
    img.onload = () => {
      if (this.destroyed || img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
      this.bgLoaded = true;
      this.rebuildBgCache();
    };
    img.onerror = () => {
      this.bgLoaded = false;
    };
    img.src = cavernBgUrl;
    this.bgImage = img;

    this.level = createCathedralLevel();
    this.syncWorldPersistence();
    this.player = createInitialPlayer(this.level.spawnX, this.level.spawnY);
    this.player.equippedCrest = this.loadout.equippedCrest;
    this.applyCharmStatsToPlayer(true);
    this.initCloakNodes();
    this.attachEvents();
    this.handleResize();
    this.snapCamera();
  }

  public setEquippedCharms(charms: CharmId[]): void {
    this.equippedCharms = [...charms];
    this.charmMods = computeCharmModifiers(this.equippedCharms);
    this.applyCharmStatsToPlayer(this.nearBench || this.phase === 'title');
    this.emitHud(true);
  }

  public setLoadout(loadout: CrestLoadoutState): void {
    this.loadout = loadout;
    this.player.equippedCrest = loadout.equippedCrest;
    this.emitHud(true);
  }

  public setEconomy(economy: EconomyProgress): void {
    this.economy = economy;
    this.syncWorldPersistence();
    this.applyCharmStatsToPlayer(false);
    this.emitHud(true);
  }

  public setPantheonBindings(bindings: BindingId[]): void {
    this.pantheonBindings = [...bindings];
    this.applyCharmStatsToPlayer(this.phase === 'title');
    this.emitHud(true);
  }

  public setTotalShards(shards: number): void {
    this.sessionShards = shards;
    this.emitHud(true);
  }

  public setSessionDeaths(deaths: number): void {
    this.sessionDeaths = Math.max(0, Math.floor(deaths));
  }

  public setSteelSoulMode(isSteel: boolean): void {
    this.isSteelSoul = isSteel;
    this.emitHud(true);
  }

  public setKeybinds(binds: KeybindMap): void {
    this.keybinds = { ...binds };
    this.clearHeldInputs();
  }

  private showBossBanner(title: string, subtitle: string, duration = 3.2): void {
    this.bossBannerTitle = title;
    this.bossBannerSubtitle = subtitle;
    this.bossBannerTimer = duration;
    this.emitHud(true);
  }

  private showCollectNotice(title: string, subtitle: string, duration = 3.2): void {
    this.collectNoticeTitle = title;
    this.collectNoticeSubtitle = subtitle;
    this.collectNoticeTimer = duration;
    this.emitHud(true);
  }

  private applyCharmStatsToPlayer(refillDew: boolean): void {
    const rawMaxMasks = 5 + this.charmMods.extraMaxMasks + this.economy.permanentBonusMasks;
    const rawMaxSilk = 100 + this.economy.permanentBonusSilk;
    const caps =
      this.mode === 'pantheon'
        ? applyBindingCaps({
            baseMaxMasks: rawMaxMasks,
            baseMaxSilk: rawMaxSilk,
            bindings: this.pantheonBindings,
          })
        : { maxMasks: rawMaxMasks, maxSilk: rawMaxSilk, nailMult: 1.0, toolsDisabled: false };

    const oldMax = this.player.maxMasks;
    this.player.maxMasks = caps.maxMasks;
    if (caps.maxMasks > oldMax) {
      this.player.masks = Math.min(caps.maxMasks, this.player.masks + (caps.maxMasks - oldMax));
    } else if (this.player.masks > caps.maxMasks) {
      this.player.masks = caps.maxMasks;
    }

    this.player.maxSilk = caps.maxSilk;
    this.player.silk = Math.min(this.player.maxSilk, this.player.silk);
    this.player.silkGhost = Math.min(this.player.maxSilk, this.player.silkGhost);

    if (refillDew) {
      this.player.bonusMasks = this.mode === 'pantheon' && this.pantheonBindings.includes('shell')
        ? 0
        : this.charmMods.bonusDewMasks;
    } else {
      this.player.bonusMasks = Math.min(this.player.bonusMasks, this.charmMods.bonusDewMasks);
    }
  }

  private initCloakNodes(): void {
    this.cloakNodes = [];
    for (let i = 0; i < 7; i++) {
      this.cloakNodes.push({
        x: this.player.x + this.player.w * 0.5 - i * 4.5,
        y: this.player.y + 15 + i * 3.8,
      });
    }
  }

  private onWindowResize = (): void => {
    this.handleResize();
  };

  private onFullscreenChange = (): void => {
    this.handleResize();
  };

  private attachEvents(): void {
    const observeTarget = this.canvas.parentElement ?? this.canvas;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(observeTarget);
    }
    window.addEventListener('resize', this.onWindowResize);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    this.canvas.addEventListener('click', this.onClick);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopLoop();
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.onWindowResize);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.canvas.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    this.canvas.removeEventListener('click', this.onClick);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  private handleResize(): void {
    const container = this.canvas.parentElement;
    const rect = container?.getBoundingClientRect() ?? this.canvas.getBoundingClientRect();
    const cssWidth = Math.max(320, rect.width || window.innerWidth);
    const cssHeight = Math.max(240, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const bufferWidth = Math.max(320, Math.round(cssWidth * this.dpr));
    const bufferHeight = Math.max(240, Math.round(cssHeight * this.dpr));
    if (this.canvas.width !== bufferWidth || this.canvas.height !== bufferHeight) {
      this.canvas.width = bufferWidth;
      this.canvas.height = bufferHeight;
    }
    this.viewWidth = this.canvas.width / this.dpr;
    this.viewHeight = this.canvas.height / this.dpr;
    const mapped = this.clientToCanvas(this.mouseClientX, this.mouseClientY);
    this.mouseCanvasX = mapped.x;
    this.mouseCanvasY = mapped.y;
    this.rebuildBgCache();
    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.render();
    }
  }

  private rebuildBgCache(): void {
    if (!this.bgLoaded || !this.bgImage) return;
    const imgAspect = this.bgImage.width / Math.max(1, this.bgImage.height);
    const drawH = Math.max(240, Math.round(this.viewHeight));
    const drawW = Math.max(320, Math.round(drawH * imgAspect));
    const offscreen = document.createElement('canvas');
    offscreen.width = drawW;
    offscreen.height = drawH;
    const octx = offscreen.getContext('2d');
    if (!octx) return;
    octx.fillStyle = '#0b0d14';
    octx.fillRect(0, 0, drawW, drawH);
    octx.globalAlpha = 0.45;
    octx.drawImage(this.bgImage, 0, 0, drawW, drawH);
    this.bgCacheCanvas = offscreen;
  }

  private getCanvasContentRect(): {
    left: number;
    top: number;
    width: number;
    height: number;
    scaleX: number;
    scaleY: number;
  } {
    const rect = this.canvas.getBoundingClientRect();
    const safeRectW = rect.width > 0 ? rect.width : this.viewWidth;
    const safeRectH = rect.height > 0 ? rect.height : this.viewHeight;
    const canvasW = this.canvas.width > 0 ? this.canvas.width : safeRectW * this.dpr;
    const canvasH = this.canvas.height > 0 ? this.canvas.height : safeRectH * this.dpr;
    const canvasAspect = canvasW / canvasH;
    const rectAspect = safeRectW / safeRectH;

    let drawW = safeRectW;
    let drawH = safeRectH;
    let offsetX = 0;
    let offsetY = 0;
    if (Math.abs(canvasAspect - rectAspect) > 0.002) {
      if (rectAspect > canvasAspect) {
        drawW = safeRectH * canvasAspect;
        offsetX = (safeRectW - drawW) * 0.5;
      } else {
        drawH = safeRectW / canvasAspect;
        offsetY = (safeRectH - drawH) * 0.5;
      }
    }

    return {
      left: rect.left + offsetX,
      top: rect.top + offsetY,
      width: drawW,
      height: drawH,
      scaleX: canvasW / drawW,
      scaleY: canvasH / drawH,
    };
  }

  private clientToCanvas(clientX: number, clientY: number): { x: number; y: number } {
    const box = this.getCanvasContentRect();
    const gameX = (clientX - box.left) * box.scaleX;
    const gameY = (clientY - box.top) * box.scaleY;
    return { x: gameX, y: gameY };
  }

  public screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const { x: gameX, y: gameY } = this.clientToCanvas(clientX, clientY);
    const canvasH = this.canvas.height > 0 ? this.canvas.height : this.viewHeight * this.dpr;
    const worldScale = canvasH / VIRTUAL_HEIGHT;
    return {
      x: this.camX + gameX / worldScale,
      y: this.camY + gameY / worldScale,
    };
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.phase !== 'playing') return;
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)
    ) {
      e.preventDefault();
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      return;
    }
    if (!e.repeat && !this.keysHeld.has(e.code)) {
      this.justPressed.add(e.code);
    }
    this.keysHeld.add(e.code);
    if (
      ['KeyJ', 'KeyK', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight'].includes(
        e.code
      )
    ) {
      this.pointerAimActive = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
    this.justReleased.add(e.code);
  };

  private onWindowBlur = (): void => {
    this.clearHeldInputs();
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldInputs();
    }
  };

  private updatePointerFromMouseEvent(e: MouseEvent): void {
    this.mouseClientX = e.clientX;
    this.mouseClientY = e.clientY;
    const mapped = this.clientToCanvas(e.clientX, e.clientY);
    this.mouseCanvasX = mapped.x;
    this.mouseCanvasY = mapped.y;
    this.pointerAimActive = true;
  }

  private onMouseMove = (e: MouseEvent): void => {
    this.updatePointerFromMouseEvent(e);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    this.updatePointerFromMouseEvent(e);
    if (e.button === 0) {
      this.justPressed.add('Mouse0');
    } else if (e.button === 2) {
      this.justPressed.add('Mouse2');
    } else if (e.button === 1) {
      e.preventDefault();
      this.justPressed.add('Mouse1');
      if (!Object.values(this.keybinds).includes('Mouse1')) {
        this.justPressed.add(this.keybinds.wake);
      }
    }
  };

  private onClick = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    this.updatePointerFromMouseEvent(e);
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  public clearHeldInputs(): void {
    this.keysHeld.clear();
    this.justPressed.clear();
    this.justReleased.clear();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'playing') {
      this.clearHeldInputs();
      this.startLoop();
      this.emitHud(true);
    } else if (phase === 'title') {
      this.startLoop();
    } else {
      // paused or gameover — stop rAF loop and keep rendered frame visible
      this.stopLoop();
      this.clearHeldInputs();
      this.render();
    }
  }

  private syncWorldPersistence(): void {
    for (const r of this.level.relics) {
      r.collected = this.discoveredRelicIds.has(r.id);
    }
    for (const c of this.level.collectibles) {
      if (this.economy.collectedNodes.includes(c.id)) {
        c.collected = true;
      }
    }
    for (const d of this.level.destructibles) {
      if (this.economy.openedSecrets.includes(d.id)) {
        d.broken = true;
        d.hp = 0;
      }
    }
    for (const lg of this.level.leverGates) {
      if (this.economy.openedSecrets.includes(lg.id)) {
        lg.opened = true;
        lg.openProgress = 1;
      }
    }
    for (const t of this.level.loreTablets) {
      if (this.economy.resonatedTablets.includes(t.id)) {
        t.resonated = true;
      }
    }
  }

  public showCodexNotice(title: string): void {
    this.codexNoticeTitle = title;
    this.codexNoticeTimer = 3.2;
    this.emitHud(true);
  }

  public resetRun(bestScore?: number, mode: GameMode = 'expedition', bindingsOverride?: BindingId[]): void {
    this.mode = mode;
    if (bindingsOverride) {
      this.pantheonBindings = [...bindingsOverride];
    }
    this.waveIndex = mode === 'pantheon' ? 1 : 0;
    this.waveTransitionTimer = 0;
    this.pantheonElapsedMs = 0;
    this.pantheonIntermissionActive = false;
    this.pantheonIntermissionTimer = 0;
    this.pantheonBossDamageTaken = 0;
    this.pantheonRadiantBosses = [];
    this.waveLabel =
      mode === 'pantheon'
        ? 'Pantheon 1/3 · The Hollow Warden'
        : mode === 'dream_vesper'
          ? 'Dream Echo'
          : mode === 'scarlet_cantor'
            ? 'Ember Rite'
            : mode === 'crimson_spire'
              ? 'Room 6 · Spire Duel'
              : '';

    this.level =
      mode === 'expedition' ? createCathedralLevel() : createArenaLevel(mode);
    if (mode === 'expedition') {
      this.syncWorldPersistence();
    }
    this.player = createInitialPlayer(this.level.spawnX, this.level.spawnY);
    this.player.equippedCrest = this.loadout.equippedCrest;
    this.applyCharmStatsToPlayer(true);
    this.player.masks = this.player.maxMasks;
    this.initCloakNodes();
    this.projectiles = [];
    this.playerSpells = [];
    this.shardDrops = [];
    this.rosaryDrops = [];
    this.silkOrbs = [];
    this.toolPins = [];
    this.stingTraps = [];
    this.stalactites = [];
    this.thrownNeedle.active = false;
    this.threadStorm.active = false;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.bossTriggered = mode !== 'expedition';
    this.bossArenaLocked = mode !== 'expedition';
    this.room6GateUnlocked = mode === 'crimson_spire';
    this.room6BossTriggered = mode === 'crimson_spire';
    this.bossBannerTitle = '';
    this.bossBannerSubtitle = '';
    this.bossBannerTimer = 0;
    this.loreBannerTitle = '';
    this.loreBannerLines = [];
    this.loreBannerTimer = 0;
    this.collectNoticeTitle = '';
    this.collectNoticeSubtitle = '';
    this.collectNoticeTimer = 0;
    this.infectionParticleTimer = 0;
    this.deathDelayTimer = 0;
    this.victoryDelayTimer = 0;
    this.pendingOutcome = null;
    this.wakeBannerTimer = 0;
    this.codexNoticeTitle = '';
    this.codexNoticeTimer = 0;
    this.nearBench = false;
    this.nearMerchant = false;
    this.nearDreamStatue = false;
    this.npcLine = '';
    this.npcSpeech = null;
    this.activeNpcAnchor = null;
    this.bellSoundwaves = [];
    this.silkComboHits = 0;
    this.maxSilkCombo = 0;
    this.silkComboTimer = 0;
    this.parryFlashes = [];
    this.parryGuardTimer = 0;
    this.wallCoyoteTimer = 0;
    this.lastWallDir = 0;
    this.wallJumpLockTimer = 0;
    this.wallSlideDustTimer = 0;
    this.isWallSliding = false;
    this.silkTrail = [];
    this.lastFootstepHalfCycle = 0;
    this.lastEmittedZone = '';
    this.lastHudSignature = '';
    for (const p of this.particles) p.active = false;
    for (const a of this.afterimages) a.active = false;

    this.stats = {
      score: 0,
      bestScore: bestScore ?? this.stats.bestScore,
      elapsedSeconds: 0,
      enemiesDefeated: 0,
      pogosLanded: 0,
      wakeBurstsUsed: 0,
      damageTaken: 0,
      zoneReached:
        mode === 'expedition'
          ? 'The Bramble Threshold'
          : mode === 'crimson_spire'
            ? 'Crimson Spire Arena'
            : mode === 'pantheon'
              ? 'Godhome Pantheon'
              : 'Sanctum Trial',
      bossHpPct: 100,
    };

    if (mode === 'crimson_spire') {
      soundSynth.playHornetCue('entrance');
      this.showBossBanner('LADY HORNET OF THE SPIRE', 'Sentinel of the Crimson Loom', 3.4);
    } else if (mode === 'dream_vesper') {
      soundSynth.playBellChime(0.65);
      this.showBossBanner('THE HOLLOW WARDEN', 'Dream Echo of the Bell-Sanctum', 3.0);
    } else if (mode === 'scarlet_cantor') {
      soundSynth.playBellChime(1.1);
      this.showBossBanner('THE SCARLET CANTOR', 'Ember Rite of the Wick-Bearer', 3.0);
    } else if (mode === 'pantheon') {
      soundSynth.playBellChime(0.8);
      this.showBossBanner(
        PANTHEON_BOSS_SEQUENCE[0].title,
        PANTHEON_BOSS_SEQUENCE[0].subtitle,
        3.0
      );
    }

    this.snapCamera();
    this.emitHud(true);
  }

  public triggerVoiceWakeWord(spokenWord: string): void {
    if (this.phase !== 'playing') return;
    this.lastTranscript = spokenWord;
    this.externalWakeQueued = true;
  }

  public setTranscriptHint(text: string): void {
    this.lastTranscript = text;
    this.emitHud(true);
  }

  private startLoop(): void {
    if (this.destroyed || this.rafId !== null || this.retryTimeoutId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      this.rafId = null;
      if (this.destroyed || (this.phase !== 'playing' && this.phase !== 'title')) {
        return;
      }
      const frameStart = performance.now();
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.timeElapsed += dt;
      if (this.phase === 'title') {
        this.updateAmbientMotes(dt);
        this.render();
      } else if (this.phase === 'playing') {
        this.step(dt);
        this.render();
      }

      const elapsedMs = performance.now() - frameStart;
      if (!this.destroyed && (this.phase === 'playing' || this.phase === 'title')) {
        if (elapsedMs > 12) {
          this.retryTimeoutId = window.setTimeout(() => {
            this.retryTimeoutId = null;
            if (!this.destroyed && this.rafId === null && (this.phase === 'playing' || this.phase === 'title')) {
              this.rafId = requestAnimationFrame(tick);
            }
          }, 0);
        } else {
          this.rafId = requestAnimationFrame(tick);
        }
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.retryTimeoutId !== null) {
      window.clearTimeout(this.retryTimeoutId);
      this.retryTimeoutId = null;
    }
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readInputSnapshot(): InputSnapshot {
    const pad = pollBrowserGamepad(this.gamepadPoller);
    this.gamepadConnected = pad.connected;
    if (pad.pauseJustPressed) {
      this.callbacks.onPauseRequest();
    }

    const kb = this.keybinds;
    const allBoundCodes = new Set(Object.values(kb));
    const altFree = (code: string) => !allBoundCodes.has(code);

    const leftHeld =
      this.keysHeld.has(kb.moveLeft) || (kb.moveLeft === 'KeyA' && altFree('ArrowLeft') && this.keysHeld.has('ArrowLeft'));
    const rightHeld =
      this.keysHeld.has(kb.moveRight) || (kb.moveRight === 'KeyD' && altFree('ArrowRight') && this.keysHeld.has('ArrowRight'));
    const upHeld =
      this.keysHeld.has(kb.moveUp) || (kb.moveUp === 'KeyW' && altFree('ArrowUp') && this.keysHeld.has('ArrowUp'));
    const downHeld =
      this.keysHeld.has(kb.moveDown) || (kb.moveDown === 'KeyS' && altFree('ArrowDown') && this.keysHeld.has('ArrowDown'));

    const upJust =
      this.justPressed.has(kb.moveUp) || (kb.moveUp === 'KeyW' && altFree('ArrowUp') && this.justPressed.has('ArrowUp'));
    const upReleased =
      this.justReleased.has(kb.moveUp) || (kb.moveUp === 'KeyW' && altFree('ArrowUp') && this.justReleased.has('ArrowUp'));

    const worldAim = this.screenToWorld(this.mouseClientX, this.mouseClientY);
    const left = leftHeld || pad.left || this.virtualInput.left;
    const right = rightHeld || pad.right || this.virtualInput.right;
    const up = upHeld || pad.up || this.virtualInput.up;
    const down = downHeld || pad.down || this.virtualInput.down;
    const jumpHeld =
      this.keysHeld.has(kb.jump) ||
      (kb.jump === 'Space' && upHeld) ||
      pad.jumpHeld ||
      this.virtualInput.jump;

    const interactUpJustPressed =
      upJust || pad.interactUpJustPressed || this.virtualInput.up;
    const interactPriority =
      interactUpJustPressed &&
      (this.nearMerchant || this.nearDreamStatue || this.pantheonIntermissionActive);

    const toolSlotSwitch: InputSnapshot['toolSlotSwitch'] =
      kb.swapTool === 'Digit1'
        ? this.justPressed.has('Digit1')
          ? 0
          : altFree('Digit2') && this.justPressed.has('Digit2')
            ? 1
            : pad.cycleToolJustPressed
              ? 'cycle'
              : null
        : this.justPressed.has(kb.swapTool) || pad.cycleToolJustPressed
          ? 'cycle'
          : null;

    const snap: InputSnapshot = {
      left,
      right,
      up,
      down,
      jumpHeld,
      jumpJustPressed:
        !interactPriority &&
        (this.justPressed.has(kb.jump) ||
          (kb.jump === 'Space' && upJust) ||
          pad.jumpJustPressed ||
          this.virtualInput.jump),
      jumpJustReleased:
        this.justReleased.has(kb.jump) ||
        (kb.jump === 'Space' && upReleased) ||
        pad.jumpJustReleased,
      dashJustPressed:
        this.justPressed.has(kb.dash) ||
        (kb.dash === 'ShiftLeft' && altFree('ShiftRight') && this.justPressed.has('ShiftRight')) ||
        (kb.dash === 'ShiftLeft' && altFree('KeyL') && this.justPressed.has('KeyL')) ||
        pad.dashJustPressed ||
        this.virtualInput.dash,
      slashJustPressed:
        this.justPressed.has(kb.slash) ||
        (kb.slash === 'Mouse0' && altFree('KeyJ') && this.justPressed.has('KeyJ')) ||
        pad.slashJustPressed ||
        this.virtualInput.slash,
      harpoonJustPressed:
        this.justPressed.has(kb.harpoon) ||
        (kb.harpoon === 'Mouse2' && altFree('KeyK') && this.justPressed.has('KeyK')) ||
        pad.harpoonJustPressed ||
        this.virtualInput.harpoon,
      bindJustPressed:
        this.justPressed.has(kb.bindHeal) || pad.bindJustPressed || this.virtualInput.bind,
      spellJustPressed:
        this.justPressed.has(kb.lance) || pad.spellJustPressed || this.virtualInput.spell,
      toolJustPressed:
        this.justPressed.has(kb.useTool) || pad.toolJustPressed || this.virtualInput.tool,
      toolSlotSwitch,
      wakeJustPressed:
        this.justPressed.has(kb.wake) ||
        (altFree('KeyR') && this.justPressed.has('KeyR') && !this.nearBench) ||
        pad.wakeJustPressed ||
        this.externalWakeQueued ||
        this.virtualInput.wake,
      benchJustPressed: this.justPressed.has('KeyR') && this.nearBench,
      interactUpJustPressed,
      aimWorldX: worldAim.x,
      aimWorldY: worldAim.y,
      pointerAimActive: this.pointerAimActive,
    };

    this.justPressed.clear();
    this.justReleased.clear();
    this.externalWakeQueued = false;
    return snap;
  }

  private step(dt: number): void {
    // Always decay camera trauma, particles, and hit flashes in real dt
    this.trauma = Math.max(0, this.trauma - dt * 2.1);
    this.updateParticles(dt);
    this.updateAfterimages(dt);
    this.updateSilkTrail(dt);
    this.updateAmbientMotes(dt);
    this.wakeBannerTimer = Math.max(0, this.wakeBannerTimer - dt);
    this.loreBannerTimer = Math.max(0, this.loreBannerTimer - dt);
    if (this.loreBannerTimer === 0) {
      this.loreBannerTitle = '';
      this.loreBannerLines = [];
    }
    this.collectNoticeTimer = Math.max(0, this.collectNoticeTimer - dt);
    if (this.collectNoticeTimer === 0) {
      this.collectNoticeTitle = '';
      this.collectNoticeSubtitle = '';
    }
    if (this.bossBannerTimer > 0) {
      this.bossBannerTimer = Math.max(0, this.bossBannerTimer - dt);
      if (this.bossBannerTimer === 0) {
        this.bossBannerTitle = '';
        this.bossBannerSubtitle = '';
      }
    }
    if (this.codexNoticeTimer > 0) {
      this.codexNoticeTimer = Math.max(0, this.codexNoticeTimer - dt);
      if (this.codexNoticeTimer === 0) {
        this.codexNoticeTitle = '';
      }
    }

    for (const b of this.level.bells) {
      b.ringTimer = Math.max(0, b.ringTimer - dt);
    }
    for (const r of this.level.grappleRings) {
      r.pulseTimer = Math.max(0, r.pulseTimer - dt);
    }
    for (const d of this.level.destructibles) {
      d.hitFlashTimer = Math.max(0, d.hitFlashTimer - dt);
      if (d.revealedTimer && d.revealedTimer > 0) {
        d.revealedTimer = Math.max(0, d.revealedTimer - dt);
      }
    }
    for (const t of this.level.loreTablets) {
      t.glowTimer = Math.max(0, t.glowTimer - dt);
    }
    for (const lg of this.level.leverGates) {
      if (lg.opened && lg.openProgress < 1) {
        lg.openProgress = approach(lg.openProgress, 1, dt * 3.0);
      }
    }
    for (const door of this.level.resonanceDoors) {
      if (door.openTimer > 0) {
        door.openTimer = Math.max(0, door.openTimer - dt);
        door.openProgress = approach(door.openProgress, 1, dt * 4.2);
      } else if (door.openProgress > 0) {
        door.openProgress = approach(door.openProgress, 0, dt * 2.8);
      }
    }
    this.updateBellSoundwaves(dt);
    if (this.silkComboTimer > 0) {
      this.silkComboTimer = Math.max(0, this.silkComboTimer - dt);
      if (this.silkComboTimer === 0 && this.silkComboHits > 0) {
        this.silkComboHits = 0;
      }
    }
    for (const haz of this.level.movingHazards) {
      const s = Math.sin(this.timeElapsed * haz.speed + haz.phase);
      haz.x = haz.originX + s * haz.rangeX;
      haz.y = haz.originY + s * haz.rangeY;
    }

    if (this.pendingOutcome === 'defeat') {
      this.deathDelayTimer -= dt;
      if (this.deathDelayTimer <= 0) {
        this.finishRun('defeat');
      }
      return;
    }

    if (this.pendingOutcome === 'victory') {
      this.victoryDelayTimer -= dt;
      this.updateEnemies(dt * 0.45);
      if (this.victoryDelayTimer <= 0) {
        this.finishRun('victory');
      }
      return;
    }

    // Hitstop freeze for crunchy impact frames
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      return;
    }

    this.parryGuardTimer = Math.max(0, this.parryGuardTimer - dt);
    for (let i = this.parryFlashes.length - 1; i >= 0; i--) {
      const f = this.parryFlashes[i];
      f.radius += dt * 360;
      f.alpha = clamp(1 - f.radius / f.maxRadius, 0, 1);
      if (f.radius >= f.maxRadius) {
        this.parryFlashes.splice(i, 1);
      }
    }

    this.stats.elapsedSeconds += dt;
    if (this.mode === 'pantheon' && !this.pantheonIntermissionActive) {
      this.pantheonElapsedMs += dt * 1000;
    }

    const input = this.readInputSnapshot();

    this.updatePlayer(dt, input);
    this.updateEnemies(dt);
    this.updateFallingStalactites(dt);
    this.updateThrownNeedle(dt);
    this.updateThreadStorm(dt);
    this.updateProjectiles(dt);
    this.updatePlayerSpells(dt);
    this.updateToolPinsAndTraps(dt);
    this.updateShardDrops(dt);
    this.updateRosaryAndSilkOrbs(dt);
    this.updatePantheonWaves(dt, input.interactUpJustPressed);
    this.updateCamera(dt);
    this.checkShrines(input.benchJustPressed);
    this.checkRelics();
    this.checkCollectiblesAndCocoon();
    this.checkNpcProximity(input.interactUpJustPressed);
    this.updateDynamicAudioState();

    // Update trailing cloak nodes
    this.updateCloakNodes(dt);

    // Delayed silk ghost bar
    this.player.silkGhost = approach(this.player.silkGhost, this.player.silk, dt * 42);

    this.hudEmitTimer -= dt;
    const currentZone =
      this.mode === 'expedition'
        ? getZoneName(this.player.x)
        : this.mode === 'pantheon'
          ? 'Godhome Pantheon'
          : 'Sanctum Trial';
    if (this.mode === 'expedition' && !this.economy.visitedZones.includes(currentZone)) {
      this.economy = {
        ...this.economy,
        visitedZones: [...this.economy.visitedZones, currentZone],
      };
      this.callbacks.onEconomyChange?.(this.economy);
    }
    if (currentZone !== this.lastEmittedZone) {
      this.lastEmittedZone = currentZone;
      this.stats.zoneReached = currentZone;
      this.emitHud(true);
    } else if (this.hudEmitTimer <= 0) {
      this.hudEmitTimer = 0.08;
      this.emitHud(false);
    }
  }

  private updatePlayer(dt: number, input: InputSnapshot): void {
    const p = this.player;
    const crest = getCrestDef(this.loadout.equippedCrest);
    p.equippedCrest = crest.id;

    // Tool Slot Quick-Switch (1 / 2 or Gamepad Select)
    if (input.toolSlotSwitch !== null) {
      const nextSlot: 0 | 1 =
        input.toolSlotSwitch === 'cycle'
          ? this.loadout.activeToolSlot === 0
            ? 1
            : 0
          : input.toolSlotSwitch;
      if (nextSlot !== this.loadout.activeToolSlot) {
        this.loadout = { ...this.loadout, activeToolSlot: nextSlot };
        this.callbacks.onLoadoutChange?.(this.loadout);
        this.emitHud(true);
      }
    }

    // Timers
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
    this.wallCoyoteTimer = Math.max(0, this.wallCoyoteTimer - dt);
    this.wallJumpLockTimer = Math.max(0, this.wallJumpLockTimer - dt);
    this.wallSlideDustTimer = Math.max(0, this.wallSlideDustTimer - dt);
    p.jumpBufferTimer = input.jumpJustPressed
      ? PHYSICS.INPUT_BUFFER
      : Math.max(0, p.jumpBufferTimer - dt);
    p.dashBufferTimer = input.dashJustPressed
      ? PHYSICS.INPUT_BUFFER
      : Math.max(0, p.dashBufferTimer - dt);
    p.attackBufferTimer = input.slashJustPressed
      ? PHYSICS.INPUT_BUFFER
      : Math.max(0, p.attackBufferTimer - dt);

    p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    p.slashCooldown = Math.max(0, p.slashCooldown - dt);
    p.harpoonCooldown = Math.max(0, p.harpoonCooldown - dt);
    p.diveCooldown = Math.max(0, p.diveCooldown - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    p.resonanceTimer = Math.max(0, p.resonanceTimer - dt);
    p.resonanceCooldown = Math.max(0, p.resonanceCooldown - dt);
    p.fleaBrewTimer = Math.max(0, p.fleaBrewTimer - dt);
    if (p.fleaBrewTimer > 0 && Math.random() < 0.38) {
      this.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.55, 1, '#f5cc5d', 75, -90);
    }

    if (p.shockwaveTimer > 0) {
      p.shockwaveTimer = Math.max(0, p.shockwaveTimer - dt);
      p.shockwaveRadius += dt * 620;
    }

    // Damp squash/stretch back to 1
    p.scaleX = approach(p.scaleX, 1, dt * 6.5);
    p.scaleY = approach(p.scaleY, 1, dt * 6.5);

    // Wake Word Resonance activation
    if (
      input.wakeJustPressed &&
      activateWakeResonance(p, this.charmMods.spellCostMult, this.charmMods.wakeCooldownMult)
    ) {
      this.stats.wakeBurstsUsed += 1;
      this.stats.score += 75;
      this.wakeBannerTimer = 2.4;
      this.hitstopTimer = 0.045;
      this.trauma = Math.min(1, this.trauma + 0.42);
      soundSynth.playWakeResonance();
      this.spawnBurst(
        p.x + p.w * 0.5,
        p.y + p.h * 0.5,
        28,
        '#f2c96d',
        290,
        120
      );
      this.applyWakeShockwaveToWorld();
      this.emitHud(true);
    }

    // Craftable Sub-Weapon Tool Usage [F / Gamepad LB]
    const toolsDisabled = this.mode === 'pantheon' && this.pantheonBindings.includes('tools');
    if (input.toolJustPressed && !toolsDisabled && p.bindTimer <= 0) {
      const activeToolId = this.loadout.equippedTools[this.loadout.activeToolSlot];
      if (activeToolId && (this.loadout.toolCharges[activeToolId] ?? 0) > 0) {
        const nextCharges = {
          ...this.loadout.toolCharges,
          [activeToolId]: this.loadout.toolCharges[activeToolId] - 1,
        };
        this.loadout = { ...this.loadout, toolCharges: nextCharges };
        this.callbacks.onLoadoutChange?.(this.loadout);

        const pcx = p.x + p.w * 0.5;
        const pcy = p.y + p.h * 0.46;
        if (activeToolId === 'straight_pins') {
          this.toolPins.push({
            id: this.nextDropId++,
            x: pcx + p.facing * 18,
            y: pcy,
            vx: p.facing * 920,
            vy: 0,
            damage: Math.round(18 * (this.loadout.toolUpgradeOwned ? 1.15 : 1.0)),
            life: 0.95,
          });
          soundSynth.playPinThrow();
          this.spawnBurst(pcx + p.facing * 16, pcy, 6, '#e2e8f0', 140, 0);
        } else if (activeToolId === 'sting_shard') {
          this.stingTraps.push({
            id: this.nextDropId++,
            x: pcx + p.facing * 26,
            y: pcy - 6,
            timer: 4.0,
            spin: 0,
            armedTimer: 0.25,
          });
          soundSynth.playStingShardDeploy();
          this.spawnBurst(pcx + p.facing * 26, pcy - 6, 8, '#f2a463', 120, -20);
        } else if (activeToolId === 'flea_brew') {
          p.fleaBrewTimer = 6.0;
          soundSynth.playFleaBrew();
          this.spawnBurst(pcx, pcy, 20, '#f5cc5d', 200, -90);
        }
        this.emitHud(true);
      }
    }

    // Active Dive Slam (Desolate Dive-style plunge)
    if (p.diveSlamActive) {
      p.vx = approach(p.vx, 0, dt * 2400);
      p.vy = 1040;
      this.spawnAfterimage('#f7d982');
      this.emitSilkTrailNode();
      const wasGrounded = p.grounded;
      this.moveAndCollidePlayer(dt);
      if (p.grounded || (!wasGrounded && p.vy === 0)) {
        p.diveSlamActive = false;
        p.invulnTimer = Math.max(p.invulnTimer, 0.35);
        p.scaleX = 1.4;
        p.scaleY = 0.65;
        this.trauma = Math.min(1, this.trauma + 0.58);
        soundSynth.playDiveSlam();
        const cx = p.x + p.w * 0.5;
        const cy = p.y + p.h;
        this.spawnBurst(cx, cy - 4, 28, '#f7e4aa', 280, -140);
        // Shatter Fragile Slate Floors beneath Dive impact
        for (const d of this.level.destructibles) {
          if (!d.broken && d.kind === 'fragile_floor' && rectsOverlap(cx - 56, cy - 18, 112, 48, d.x, d.y, d.w, d.h)) {
            this.breakDestructibleSurface(d);
          }
        }
        const diveDmg = Math.round(46 * this.charmMods.spellDamageMult);
        for (const e of this.level.enemies) {
          if (e.aiState === 'dying') continue;
          if (Math.hypot(e.x + e.w * 0.5 - cx, e.y + e.h * 0.5 - cy) <= 155) {
            const dir: 1 | -1 = e.x + e.w * 0.5 >= cx ? 1 : -1;
            this.hitEnemy(e, diveDmg, dir, false);
          }
        }
        this.emitHud(true);
      }
      return;
    }

    // Spells: Dive Slam (S+G in air) or Thread Lance (G)
    if (input.spellJustPressed && p.bindTimer <= 0) {
      const spellCost = Math.round(PHYSICS.SPELL_LANCE_COST * this.charmMods.spellCostMult);
      if (!p.grounded && input.down && p.diveCooldown <= 0 && p.silk >= spellCost) {
        p.silk = Math.max(0, p.silk - spellCost);
        p.diveSlamActive = true;
        p.diveCooldown = 0.6;
        p.invulnTimer = Math.max(p.invulnTimer, 0.45);
        p.vy = -120;
        p.vx = 0;
        soundSynth.playDiveStart();
        this.emitHud(true);
        return;
      } else if (p.silk >= spellCost) {
        p.silk = Math.max(0, p.silk - spellCost);
        p.vx += -p.facing * (this.charmMods.noRecoil ? 0 : 95);
        soundSynth.playSpellLance();
        this.playerSpells.push({
          id: this.nextSpellId++,
          x: p.x + p.w * 0.5 + p.facing * 20,
          y: p.y + p.h * 0.46,
          vx: p.facing * 790,
          vy: 0,
          radius: 20,
          damage: Math.round(38 * this.charmMods.spellDamageMult),
          life: 0.72,
          hitIds: [],
          kind: 'thread_lance',
        });
        this.spawnBurst(p.x + p.w * 0.5 + p.facing * 18, p.y + p.h * 0.45, 10, '#f7e4aa', 180, 0);
        this.emitHud(true);
      }
    }

    // Bind (Silk Heal — Crest-differentiated speed & Reaper Silk refund)
    if (input.bindJustPressed && canBindHeal(p)) {
      const bindDur = this.charmMods.bindDuration * crest.bindDurationMult;
      p.bindTimer = bindDur;
      p.vx = 0;
      soundSynth.playBindStart(bindDur);
      this.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 14, crest.accent, 110, -80);
    }

    if (p.bindTimer > 0) {
      p.bindTimer -= dt;
      p.vx = approach(p.vx, 0, dt * 2400);
      if (p.bindTimer <= 0) {
        const silkRefund = crest.id === 'reaper' ? 8 : 0;
        p.silk = Math.min(p.maxSilk, Math.max(0, p.silk - PHYSICS.BIND_SILK_COST + silkRefund));
        p.masks = Math.min(p.maxMasks, p.masks + 1);
        p.scaleX = crest.id === 'reaper' ? 1.24 : 1.16;
        p.scaleY = crest.id === 'reaper' ? 0.82 : 0.88;
        soundSynth.playBindHeal();
        this.spawnBurst(
          p.x + p.w * 0.5,
          p.y + p.h * 0.5,
          crest.id === 'wanderer' ? 14 : 20,
          crest.arcInnerColor,
          170,
          -60
        );
        this.emitHud(true);
      }
      this.moveAndCollidePlayer(dt);
      return;
    }

    // Thread Harpoon (Clawline)
    if (
      input.harpoonJustPressed &&
      p.harpoonCooldown <= 0 &&
      p.harpoonState === 'idle'
    ) {
      this.tryLaunchHarpoon(input);
    }

    if (p.harpoonState === 'pulling') {
      p.harpoonTimer -= dt;
      const pcx = p.x + p.w * 0.5;
      const pcy = p.y + p.h * 0.5;
      const dx = p.harpoonTargetX - pcx;
      const dy = p.harpoonTargetY - pcy;
      const dist = Math.hypot(dx, dy);

      if (dist < 26 || p.harpoonTimer <= 0) {
        p.harpoonState = 'idle';
        const arrivedRing = p.harpoonRingId
          ? this.level.grappleRings.find((r) => r.id === p.harpoonRingId)
          : undefined;
        const isBramble = arrivedRing?.kind === 'bramble_node';
        p.vy = p.harpoonRingId ? (isBramble ? -495 : -440) : -340;
        p.canAirDash = true;
        if (p.harpoonRingId) {
          p.canDoubleJump = true;
          p.harpoonCooldown = 0;
          if (isBramble && arrivedRing) {
            this.spawnBurst(arrivedRing.x, arrivedRing.y, 16, '#6ee7b7', 190, -85);
          }
          p.harpoonRingId = null;
        }
        if (p.harpoonEnemyId) {
          const targetEnemy = this.level.enemies.find((e) => e.id === p.harpoonEnemyId);
          if (targetEnemy && targetEnemy.aiState !== 'dying') {
            this.hitEnemy(targetEnemy, 20, p.facing, false);
          }
        }
      } else {
        p.vx = (dx / dist) * PHYSICS.HARPOON_PULL_SPEED;
        p.vy = (dy / dist) * PHYSICS.HARPOON_PULL_SPEED;
        this.spawnAfterimage('#f2e8cf');
        this.emitSilkTrailNode();
      }
      this.moveAndCollidePlayer(dt);
      return;
    }

    // Gossamer Dash
    if (
      p.dashBufferTimer > 0 &&
      p.dashCooldown <= 0 &&
      (p.grounded || p.canAirDash)
    ) {
      p.dashBufferTimer = 0;
      p.dashTimer = PHYSICS.DASH_DURATION;
      p.dashCooldown = PHYSICS.DASH_COOLDOWN;
      if (input.left && !input.right) p.facing = -1;
      else if (input.right && !input.left) p.facing = 1;
      else if (p.wallDir !== 0 && !p.grounded) p.facing = (p.wallDir === 1 ? -1 : 1);
      p.dashDir = p.facing;
      if (!p.grounded) p.canAirDash = false;
      p.vy = 0;
      p.scaleX = 1.28;
      p.scaleY = 0.78;
      soundSynth.playDash();
      this.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.6, 8, '#e8dcc6', 180, 20);
      // Crimson Heart charm unleashes a scarlet ember orb on dash
      if (this.charmMods.dashFlameOrb) {
        this.playerSpells.push({
          id: this.nextSpellId++,
          x: p.x + p.w * 0.5,
          y: p.y + p.h * 0.45,
          vx: p.dashDir * 520,
          vy: -25,
          radius: 12,
          damage: Math.round(18 * this.charmMods.spellDamageMult),
          life: 0.45,
          hitIds: [],
          kind: 'crimson_orb',
        });
      }
    }

    const brewMoveMult = p.fleaBrewTimer > 0 ? 1.3 : 1.0;
    const brewAtkMult = p.fleaBrewTimer > 0 ? 0.77 : 1.0;

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      p.vx = p.dashDir * PHYSICS.DASH_SPEED;
      p.vy = 0;
      this.emitSilkTrailNode();
      if (Math.random() < 0.7) {
        this.spawnAfterimage('#b83b3b');
      }
    } else {
      // Standard run & air control (briefly lock opposing input during diagonal Wall Jump)
      const moveAxis = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (moveAxis !== 0 && this.wallJumpLockTimer <= 0) {
        p.facing = moveAxis as 1 | -1;
      }

      const accel = (p.grounded ? PHYSICS.GROUND_ACCEL : PHYSICS.AIR_ACCEL) * brewMoveMult;
      const decel = p.grounded ? PHYSICS.GROUND_DECEL : PHYSICS.AIR_DECEL;
      const targetVx = moveAxis * PHYSICS.MOVE_SPEED * brewMoveMult;
      if (this.wallJumpLockTimer <= 0) {
        p.vx = approach(p.vx, targetVx, (moveAxis !== 0 ? accel : decel) * dt);
      } else {
        p.vx = approach(p.vx, targetVx, accel * 0.22 * dt);
      }

      if (p.grounded && Math.abs(p.vx) > 25) {
        p.gaitPhase += Math.abs(p.vx) * dt * 0.045;
        const stepCycle = Math.floor(p.gaitPhase / Math.PI);
        if (stepCycle !== this.lastFootstepHalfCycle && Math.abs(p.vx) > 65) {
          this.lastFootstepHalfCycle = stepCycle;
          const surface = this.getGroundedSurfaceKind();
          soundSynth.playFootstep(surface);
          if (surface === 'moss') {
            soundSynth.playBrambleRustle(Math.min(1.1, Math.abs(p.vx) / 310));
          }
          this.spawnBurst(p.x + p.w * 0.5, p.y + p.h - 2, 3, '#a49e90', 65, -35);
        }
      }

      // Gravity + Sticky Wall Slide with subtle dust particles
      p.vy = Math.min(PHYSICS.MAX_FALL_SPEED, p.vy + PHYSICS.GRAVITY * dt);
      const pressingWall = moveAxis === p.wallDir;
      this.isWallSliding =
        !p.grounded &&
        p.wallDir !== 0 &&
        p.vy > 0 &&
        (pressingWall || p.vy > PHYSICS.WALL_SLIDE_SPEED * 1.1);
      if (this.isWallSliding) {
        const cap = pressingWall ? PHYSICS.WALL_SLIDE_SPEED : PHYSICS.WALL_SLIDE_SPEED * 1.32;
        if (p.vy > cap) p.vy = cap;
        p.scaleX = approach(p.scaleX, 0.91, dt * 8);
        p.scaleY = approach(p.scaleY, 1.09, dt * 8);
        if (this.wallSlideDustTimer <= 0) {
          this.wallSlideDustTimer = pressingWall ? 0.065 : 0.11;
          this.spawnBurst(
            p.wallDir === 1 ? p.x + p.w - 1 : p.x + 1,
            p.y + p.h * (0.28 + Math.random() * 0.45),
            1,
            '#b8becc',
            42,
            -38
          );
        }
      }

      // Jump (Coyote + Buffer + Crisp Diagonal Wall Jump refreshing Air Dash / Harpoon / Double Jump)
      if (p.jumpBufferTimer > 0) {
        const activeWallDir: -1 | 0 | 1 =
          p.wallDir !== 0 ? p.wallDir : this.wallCoyoteTimer > 0 ? this.lastWallDir : 0;
        if (p.coyoteTimer > 0) {
          p.vy = PHYSICS.JUMP_VEL;
          p.coyoteTimer = 0;
          p.jumpBufferTimer = 0;
          p.grounded = false;
          p.scaleX = 0.84;
          p.scaleY = 1.2;
          soundSynth.playJump();
          this.spawnBurst(p.x + p.w * 0.5, p.y + p.h, 6, '#b8b3a8', 110, -40);
        } else if (activeWallDir !== 0) {
          const awayDir = (-activeWallDir) as 1 | -1;
          p.vy = PHYSICS.WALL_JUMP_VY;
          p.vx = awayDir * PHYSICS.WALL_JUMP_VX;
          p.facing = awayDir;
          p.jumpBufferTimer = 0;
          p.wallDir = 0;
          this.wallCoyoteTimer = 0;
          this.wallJumpLockTimer = PHYSICS.WALL_JUMP_LOCK_TIME;
          this.isWallSliding = false;
          // Refresh mid-air mobility on wall jump
          p.canAirDash = true;
          p.canDoubleJump = true;
          p.harpoonCooldown = 0;
          p.scaleX = 0.84;
          p.scaleY = 1.2;
          soundSynth.playJump();
          this.spawnBurst(
            activeWallDir === 1 ? p.x + p.w : p.x,
            p.y + p.h * 0.5,
            8,
            '#ded7c7',
            165,
            -65
          );
        }
      }

      // Variable jump height cut
      if (input.jumpJustReleased && p.vy < 0) {
        p.vy *= PHYSICS.JUMP_CUT_MULT;
      }
    }

    // Needle Slash & Crest-Configured Pogo Dive
    if (p.attackBufferTimer > 0 && p.slashCooldown <= 0) {
      p.attackBufferTimer = 0;
      const resolved = resolveSlashDirection({
        facing: p.facing,
        grounded: p.grounded,
        upHeld: input.up,
        downHeld: input.down,
        pointerAimActive: input.pointerAimActive,
        playerCenterX: p.x + p.w * 0.5,
        playerCenterY: p.y + p.h * 0.5,
        aimWorldX: input.aimWorldX,
        aimWorldY: input.aimWorldY,
        pogoStyle: crest.pogoStyle,
      });

      p.facing = resolved.newFacing;
      p.slashDir = resolved.dir;
      p.slashAngle = resolved.angle;
      const swingDur = clamp(PHYSICS.SLASH_DURATION * crest.slashDurationMult * brewAtkMult, 0.09, 0.22);
      p.slashTimer = swingDur;
      p.slashDuration = swingDur;
      p.slashCooldown =
        PHYSICS.SLASH_COOLDOWN * this.charmMods.slashCooldownMult * crest.cooldownMult * brewAtkMult;
      p.slashHitIds = [];
      const pogo = isPogoSlash(p.slashDir);
      if (pogo && p.vy > 0 && crest.pogoStyle === 'diagonal') {
        p.vx += p.facing * 95;
      }
      if (crest.sparkTrails) {
        this.spawnDirectionalBurst(
          p.x + p.w * 0.5 + Math.cos(p.slashAngle) * 26,
          p.y + p.h * 0.5 + Math.sin(p.slashAngle) * 26,
          p.facing,
          6,
          '#bae6fd',
          240
        );
      }
      soundSynth.playSlash(pogo);
    }

    if (p.slashTimer > 0) {
      p.slashTimer = Math.max(0, p.slashTimer - dt);
      this.checkSlashHits();
    }

    const wasGrounded = p.grounded;
    this.moveAndCollidePlayer(dt);
    if (!wasGrounded && p.grounded) {
      p.scaleX = 1.22;
      p.scaleY = 0.78;
      soundSynth.playLand(this.getGroundedSurfaceKind());
      this.spawnBurst(p.x + p.w * 0.5, p.y + p.h, 7, '#a8a296', 110, -32);
    }

    // Trigger Room 5 Boss (The Hollow Warden) when crossing Sanctum threshold
    if (this.mode === 'expedition' && !this.bossTriggered && p.x >= 3120) {
      this.bossTriggered = true;
      this.bossArenaLocked = true;
      soundSynth.playBellChime(0.65);
      this.trauma = 0.35;
      this.showBossBanner('THE HOLLOW WARDEN', 'Keeper of the Gilded Bell-Sanctum', 3.1);
    }

    // Trigger Room 6 Boss (Lady Hornet of the Spire)
    if (
      this.mode === 'expedition' &&
      this.room6GateUnlocked &&
      !this.room6BossTriggered &&
      p.x >= 4460
    ) {
      this.room6BossTriggered = true;
      soundSynth.playHornetCue('entrance');
      this.trauma = 0.3;
      this.showBossBanner('LADY HORNET OF THE SPIRE', 'Sentinel of the Crimson Loom', 3.4);
    }
  }

  private tryLaunchHarpoon(input: InputSnapshot): void {
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const resActive = p.resonanceTimer > 0;

    let aimAngle = p.facing === 1 ? 0 : Math.PI;
    if (input.pointerAimActive) {
      aimAngle = Math.atan2(input.aimWorldY - pcy, input.aimWorldX - pcx);
    } else if (input.up) {
      aimAngle = p.facing === 1 ? -Math.PI * 0.25 : -Math.PI * 0.75;
    }

    let bestScore = Infinity;
    let bestTarget: { x: number; y: number; enemyId: string | null; bellIdx: number; ringId: string | null } | null = null;

    // Check Choir Anchor Bells
    this.level.bells.forEach((b, idx) => {
      if (!isBellActive(b, resActive)) return;
      const dx = b.x - pcx;
      const dy = b.y - pcy;
      const dist = Math.hypot(dx, dy);
      if (dist > PHYSICS.HARPOON_RANGE || dist < 24) return;
      const angleDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle), Math.cos(Math.atan2(dy, dx) - aimAngle)));
      if (angleDiff < 0.78) {
        const s = dist + angleDiff * 180;
        if (s < bestScore) {
          bestScore = s;
          bestTarget = { x: b.x, y: b.y, enemyId: null, bellIdx: idx, ringId: null };
        }
      }
    });

    // Check Suspended Golden Harpoon Grapple Rings
    for (const ring of this.level.grappleRings) {
      const dx = ring.x - pcx;
      const dy = ring.y - pcy;
      const dist = Math.hypot(dx, dy);
      if (dist > PHYSICS.HARPOON_RANGE * 1.08 || dist < 22) continue;
      const angleDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle), Math.cos(Math.atan2(dy, dx) - aimAngle)));
      if (angleDiff < 0.85) {
        const s = dist + angleDiff * 160;
        if (s < bestScore) {
          bestScore = s;
          bestTarget = { x: ring.x, y: ring.y, enemyId: null, bellIdx: -1, ringId: ring.id };
        }
      }
    }

    // Check Enemies
    for (const e of this.level.enemies) {
      if (e.aiState === 'dying') continue;
      const ecx = e.x + e.w * 0.5;
      const ecy = e.y + e.h * 0.5;
      const dx = ecx - pcx;
      const dy = ecy - pcy;
      const dist = Math.hypot(dx, dy);
      if (dist > PHYSICS.HARPOON_RANGE || dist < 28) continue;
      const angleDiff = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - aimAngle), Math.cos(Math.atan2(dy, dx) - aimAngle)));
      if (angleDiff < 0.65) {
        const s = dist + angleDiff * 200;
        if (s < bestScore) {
          bestScore = s;
          bestTarget = { x: ecx, y: ecy, enemyId: e.id, bellIdx: -1, ringId: null };
        }
      }
    }

    if (bestTarget) {
      p.harpoonState = 'pulling';
      p.harpoonTimer = 0.36;
      p.harpoonCooldown = PHYSICS.HARPOON_COOLDOWN;
      p.harpoonTargetX = bestTarget.x;
      p.harpoonTargetY = bestTarget.y;
      p.harpoonEnemyId = bestTarget.enemyId;
      p.harpoonRingId = bestTarget.ringId;
      p.facing = bestTarget.x >= pcx ? 1 : -1;
      if (bestTarget.bellIdx >= 0) {
        const bell = this.level.bells[bestTarget.bellIdx];
        this.emitBellSoundwave(bell, 1.15);
      } else if (bestTarget.ringId) {
        const ring = this.level.grappleRings.find((r) => r.id === bestTarget!.ringId);
        if (ring) ring.pulseTimer = 0.85;
        soundSynth.playBellChime(ring?.kind === 'bramble_node' ? 1.65 : 1.45, 0.9);
        this.spawnBurst(
          bestTarget.x,
          bestTarget.y,
          14,
          ring?.kind === 'bramble_node' ? '#6ee7b7' : '#fae29c',
          170,
          -25
        );
      } else {
        soundSynth.playHarpoon();
      }
      this.spawnBurst(bestTarget.x, bestTarget.y, 10, '#f2e8cf', 150, 0);
    }
  }

  private emitBellSoundwave(bell: (typeof this.level.bells)[number], pitch = 1.0): void {
    bell.ringTimer = 1.05;
    soundSynth.playBellChime(pitch, 1.15 * this.charmMods.nailDamageMult);
    this.trauma = Math.min(1, this.trauma + 0.22);
    this.spawnBurst(bell.x, bell.y + 6, 16, '#fae29c', 190, -35);
    this.spawnBurst(bell.x, bell.y + 10, 8, '#fff6dc', 120, 20);

    // Emit expanding golden resonance wave (stuns enemies, reveals secrets, opens resonance doors)
    this.bellSoundwaves.push({
      id: this.nextBellWaveId++,
      bellId: bell.id,
      x: bell.x,
      y: bell.y,
      radius: bell.radius + 8,
      maxRadius: 360,
      alpha: 1.0,
      hitEnemyIds: [],
    });

    // Trigger any linked or nearby timed Resonance Doors immediately
    for (const door of this.level.resonanceDoors) {
      const dist = Math.hypot(door.x + door.w * 0.5 - bell.x, door.y + door.h * 0.5 - bell.y);
      if (door.linkedBellId === bell.id || dist <= 460) {
        const wasClosed = door.openTimer <= 0;
        door.openTimer = door.duration;
        if (wasClosed) {
          soundSynth.playLeverGate();
          this.showCollectNotice(
            'RESONANCE DOOR UNSEALED',
            `Hurry through within ${door.duration.toFixed(1)}s`,
            2.4
          );
        }
      }
    }
  }

  private updateBellSoundwaves(dt: number): void {
    for (let i = this.bellSoundwaves.length - 1; i >= 0; i--) {
      const w = this.bellSoundwaves[i];
      w.radius += dt * 480;
      w.alpha = clamp(1 - w.radius / w.maxRadius, 0, 1);

      // Briefly stun nearby enemies hit by the expanding soundwave
      for (const e of this.level.enemies) {
        if (e.aiState === 'dying' || e.aiState === 'entering' || w.hitEnemyIds.includes(e.id)) continue;
        const ecx = e.x + e.w * 0.5;
        const ecy = e.y + e.h * 0.5;
        const dist = Math.hypot(ecx - w.x, ecy - w.y);
        if (dist <= w.radius) {
          w.hitEnemyIds.push(e.id);
          if (isBossArchetype(e.archetype)) {
            if (e.aiState !== 'staggered') {
              e.hitFlashTimer = 0.14;
              e.attackCooldown = Math.max(e.attackCooldown, 0.75);
              this.spawnBurst(ecx, ecy, 10, '#fae29c', 160, -50);
            }
          } else {
            e.aiState = 'staggered';
            e.stateTimer = Math.max(e.stateTimer, 1.65);
            e.hitFlashTimer = 0.18;
            e.vx = (ecx >= w.x ? 1 : -1) * 110;
            this.spawnBurst(ecx, ecy, 12, '#fae29c', 170, -60);
          }
        }
      }

      // Reveal secret breakable walls & fragile floors touched by the golden wave
      for (const d of this.level.destructibles) {
        if (d.broken) continue;
        const dcx = d.x + d.w * 0.5;
        const dcy = d.y + d.h * 0.5;
        if (Math.hypot(dcx - w.x, dcy - w.y) <= w.radius) {
          d.revealedTimer = Math.max(d.revealedTimer ?? 0, 6.5);
        }
      }

      if (w.radius >= w.maxRadius) {
        this.bellSoundwaves.splice(i, 1);
      }
    }
  }

  private breakDestructibleSurface(surf: (typeof this.level.destructibles)[number]): void {
    if (surf.broken) return;
    surf.broken = true;
    surf.hp = 0;
    soundSynth.playWallShatter();
    this.trauma = Math.min(1, this.trauma + 0.45);
    this.spawnBurst(surf.x + surf.w * 0.5, surf.y + surf.h * 0.5, 24, '#f2c96d', 230, -90);
    if (this.mode === 'expedition' && !this.economy.openedSecrets.includes(surf.id)) {
      this.economy = {
        ...this.economy,
        openedSecrets: [...this.economy.openedSecrets, surf.id],
      };
      this.callbacks.onEconomyChange?.(this.economy);
    }
    this.showCollectNotice('SECRET PASSAGE OPENED', 'Ancient stonework crumbles away', 2.4);
  }

  private checkSlashHits(): void {
    const p = this.player;
    const crest = getCrestDef(this.loadout.equippedCrest);
    const upgradeReachMult = this.loadout.toolUpgradeOwned ? 1.12 : 1.0;
    const hit = getSlashHitbox(p, this.charmMods.reachMult * upgradeReachMult, crest.reachMult);
    const pogo = isPogoSlash(p.slashDir);
    const resActive = p.resonanceTimer > 0;
    const bindingNailMult =
      this.mode === 'pantheon' && this.pantheonBindings.includes('nail') ? 0.75 : 1.0;
    const baseDmg = (pogo ? 24 : 18) + (resActive ? 8 : 0);
    const dmg = Math.round(baseDmg * this.charmMods.nailDamageMult * crest.damageMult * bindingNailMult);

    // 1. Enemies (Needle-to-Blade Parry check + Moss-Shell Pilgrim frontal shield deflection)
    for (const e of this.level.enemies) {
      if (e.aiState === 'dying' || p.slashHitIds.includes(e.id)) continue;
      const parryKey = `parry_${e.id}`;
      if (!p.slashHitIds.includes(parryKey) && isParryOverlap(hit, e)) {
        const box = getEnemyActiveMeleeHitbox(e);
        const clashX = box ? (hit.cx + (box.x + box.w * 0.5)) * 0.5 : hit.cx;
        const clashY = box ? (hit.cy + (box.y + box.h * 0.5)) * 0.5 : hit.cy;
        p.slashHitIds.push(parryKey);
        p.slashHitIds.push(e.id);
        this.triggerParry(e, clashX, clashY, pogo);
        continue;
      }
      if (circleIntersectsRect(hit.cx, hit.cy, hit.radius, e.x, e.y, e.w, e.h)) {
        p.slashHitIds.push(e.id);
        if (isFrontalShieldBlock(e, p.x + p.w * 0.5, pogo)) {
          soundSynth.playShieldClank();
          this.hitstopTimer = 0.03;
          p.vx = -e.facing * 210;
          this.spawnBurst(e.x + e.w * 0.5 + e.facing * 16, e.y + e.h * 0.48, 12, '#cbd5e1', 210, -40);
          continue;
        }
        const staggerBonus = e.aiState === 'staggered' && this.charmMods.noRecoil ? 1.15 : 1.0;
        this.hitEnemy(e, Math.round(dmg * staggerBonus), p.facing, pogo, true);
        if (pogo) {
          applyPogoBounce(p, this.charmMods.silkGainMult * crest.silkMult, crest.pogoBounceMult);
          soundSynth.playPogoClang();
          this.stats.pogosLanded += 1;
        } else if (!this.charmMods.noRecoil && p.grounded) {
          p.vx -= p.facing * 55;
        }
      }
    }

    // 1b. Destructible Cracked Walls
    for (const d of this.level.destructibles) {
      if (d.broken || d.kind !== 'cracked_wall' || p.slashHitIds.includes(d.id)) continue;
      if (circleIntersectsRect(hit.cx, hit.cy, hit.radius, d.x, d.y, d.w, d.h)) {
        p.slashHitIds.push(d.id);
        d.hp -= 1;
        d.hitFlashTimer = 0.14;
        this.spawnBurst(d.x + d.w * 0.5, d.y + d.h * 0.5, 10, '#f2c96d', 150, -40);
        if (d.hp <= 0) {
          this.breakDestructibleSurface(d);
        } else {
          soundSynth.playWallCrack();
        }
      }
    }

    // 1c. One-Way Iron Gate Levers
    for (const lg of this.level.leverGates) {
      if (lg.opened || p.slashHitIds.includes(lg.id)) continue;
      if (Math.hypot(hit.cx - lg.leverX, hit.cy - (lg.leverY - 14)) <= hit.radius + 22) {
        p.slashHitIds.push(lg.id);
        lg.opened = true;
        soundSynth.playLeverGate();
        this.trauma = Math.min(1, this.trauma + 0.3);
        this.spawnBurst(lg.leverX, lg.leverY - 16, 16, '#4ade80', 180, -70);
        if (this.mode === 'expedition' && !this.economy.openedSecrets.includes(lg.id)) {
          this.economy = {
            ...this.economy,
            openedSecrets: [...this.economy.openedSecrets, lg.id],
          };
          this.callbacks.onEconomyChange?.(this.economy);
        }
        this.showCollectNotice('SHORTCUT UNLOCKED', 'Choir Nave Iron Gate raised', 2.4);
      }
    }

    // 1d. Recover Death Cocoon on Slash
    if (this.mode === 'expedition' && this.economy.cocoon?.active && !p.slashHitIds.includes('death_cocoon')) {
      const c = this.economy.cocoon;
      if (Math.hypot(hit.cx - c.x, hit.cy - c.y) <= hit.radius + 26) {
        p.slashHitIds.push('death_cocoon');
        this.handleRecoverCocoon();
      }
    }

    // 2. Anchor Bells (emits expanding golden soundwave + allows pogo bounce!)
    for (const b of this.level.bells) {
      if (!isBellActive(b, resActive) || p.slashHitIds.includes(b.id)) continue;
      const dist = Math.hypot(hit.cx - b.x, hit.cy - b.y);
      if (dist <= hit.radius + b.radius) {
        p.slashHitIds.push(b.id);
        this.emitBellSoundwave(b, pogo ? 1.06 : 1.0);
        if (pogo) {
          applyPogoBounce(p, this.charmMods.silkGainMult * crest.silkMult, crest.pogoBounceMult);
          soundSynth.playPogoClang();
          this.stats.pogosLanded += 1;
        }
      }
    }

    // 3. Hazard Brambles & Moving Pendulums (Silksong pogo bounce off hazards!)
    if (pogo) {
      for (const plat of this.level.platforms) {
        if (plat.kind !== 'hazard_bramble' || p.slashHitIds.includes(plat.id)) continue;
        if (circleIntersectsRect(hit.cx, hit.cy, hit.radius, plat.x, plat.y, plat.w, plat.h)) {
          p.slashHitIds.push(plat.id);
          applyPogoBounce(p, this.charmMods.silkGainMult * crest.silkMult, crest.pogoBounceMult);
          soundSynth.playPogoClang();
          this.stats.pogosLanded += 1;
          soundSynth.playHit(false);
          this.spawnBurst(hit.cx, plat.y, 10, '#d9cfc1', 150, -90);
          break;
        }
      }
      for (const haz of this.level.movingHazards) {
        if (p.slashHitIds.includes(haz.id)) continue;
        if (Math.hypot(hit.cx - haz.x, hit.cy - haz.y) <= hit.radius + haz.radius + 6) {
          p.slashHitIds.push(haz.id);
          applyPogoBounce(p, this.charmMods.silkGainMult * crest.silkMult, crest.pogoBounceMult);
          soundSynth.playPogoClang();
          this.stats.pogosLanded += 1;
          this.spawnBurst(haz.x, haz.y, 10, '#fda4af', 160, -80);
          break;
        }
      }
    }

    // 4. Deflect hostile projectiles on slash!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      if (Math.hypot(hit.cx - proj.x, hit.cy - proj.y) <= hit.radius + proj.radius) {
        this.spawnBurst(proj.x, proj.y, 8, '#f2c96d', 140, 0);
        this.projectiles.splice(i, 1);
        soundSynth.playBellChime(1.35, 0.75);
        p.silk = Math.min(p.maxSilk, p.silk + Math.round(6 * this.charmMods.silkGainMult));
        if (pogo) {
          applyPogoBounce(p, this.charmMods.silkGainMult * crest.silkMult, crest.pogoBounceMult);
          soundSynth.playPogoClang();
        }
      }
    }

    // 5. Pogo off falling stalactites (shatter mid-air & bounce!)
    if (pogo) {
      for (const st of this.stalactites) {
        if (st.state !== 'falling') continue;
        const stKey = `stal_${st.id}`;
        if (p.slashHitIds.includes(stKey)) continue;
        if (circleIntersectsRect(hit.cx, hit.cy, hit.radius, st.x, st.y, st.w, st.h)) {
          p.slashHitIds.push(stKey);
          st.state = 'shattered';
          applyPogoBounce(p, this.charmMods.silkGainMult * crest.silkMult, crest.pogoBounceMult);
          soundSynth.playPogoClang();
          this.stats.pogosLanded += 1;
          soundSynth.playStalactiteShatter();
          this.spawnBurst(st.x + st.w * 0.5, st.y + st.h * 0.5, 14, '#ffb85c', 190, -80);
          break;
        }
      }
    }

    // 6. Parry or Pogo off Lady Hornet's thrown needle on either pass!
    if (this.thrownNeedle.active && !p.slashHitIds.includes('hornet_needle')) {
      const n = this.thrownNeedle;
      const minX = n.x - 28;
      const maxX = n.x + 28;
      if (circleIntersectsRect(hit.cx, hit.cy, hit.radius, minX, n.y - 10, maxX - minX, 20)) {
        p.slashHitIds.push('hornet_needle');
        if (pogo) {
          applyPogoBounce(p, this.charmMods.silkGainMult * crest.silkMult, crest.pogoBounceMult);
          soundSynth.playPogoClang();
          this.stats.pogosLanded += 1;
        } else {
          this.hitstopTimer = Math.max(this.hitstopTimer, PHYSICS.PARRY_HITSTOP);
          p.invulnTimer = Math.max(p.invulnTimer, PHYSICS.PARRY_INVULN);
          this.parryGuardTimer = 0.22;
          p.vx = -n.dir * PHYSICS.PARRY_PLAYER_KNOCK_VX;
          this.incrementSilkFlow(PHYSICS.PARRY_SILK_GAIN);
          soundSynth.playParry();
        }
        this.parryFlashes.push({
          x: n.x,
          y: n.y,
          radius: 10,
          maxRadius: 58,
          alpha: 1.0,
          angle: Math.random() * Math.PI,
        });
        this.spawnBurst(n.x, n.y, 16, '#ffffff', 280, -30);
        this.spawnBurst(n.x, n.y, 10, '#fde68a', 210, 20);
      }
    }
  }

  private incrementSilkFlow(baseSilk: number): number {
    const p = this.player;
    const crest = getCrestDef(this.loadout.equippedCrest);
    const prevTier = getSilkFlowTier(this.silkComboHits);
    this.silkComboHits += 1;
    if (this.silkComboHits > this.maxSilkCombo) {
      this.maxSilkCombo = this.silkComboHits;
    }
    this.silkComboTimer = SILK_COMBO_TIMEOUT;
    const nextTier = getSilkFlowTier(this.silkComboHits);
    const flowMult = computeSilkFlowMultiplier(this.silkComboHits);
    const gained = Math.round(baseSilk * this.charmMods.silkGainMult * crest.silkMult * flowMult);
    p.silk = Math.min(p.maxSilk, p.silk + gained);

    if (nextTier > prevTier) {
      this.spawnBurst(
        p.x + p.w * 0.5,
        p.y + p.h * 0.5,
        10 + nextTier * 3,
        nextTier >= 3 ? '#fff3c4' : '#f2c96d',
        165,
        -55
      );
      this.emitHud(true);
    }
    return flowMult;
  }

  private triggerParry(enemy: Enemy, clashX: number, clashY: number, isPogo: boolean): void {
    const p = this.player;
    const crest = getCrestDef(this.loadout.equippedCrest);
    const pcx = p.x + p.w * 0.5;
    const ecx = enemy.x + enemy.w * 0.5;
    const playerAway: 1 | -1 = pcx >= ecx ? 1 : -1;
    const isBoss = isBossArchetype(enemy.archetype);

    // 1. Negate damage & grant crisp post-parry invulnerability
    p.invulnTimer = Math.max(p.invulnTimer, PHYSICS.PARRY_INVULN);
    this.parryGuardTimer = 0.22;

    // 2. Mutual knockback (plus pogo lift if parrying with downward slash)
    p.vx = playerAway * PHYSICS.PARRY_PLAYER_KNOCK_VX;
    if (isPogo) {
      applyPogoBounce(p, 0, crest.pogoBounceMult);
      this.stats.pogosLanded += 1;
    } else if (!p.grounded) {
      p.vy = Math.min(p.vy, PHYSICS.PARRY_PLAYER_LIFT_VY);
      p.canAirDash = true;
    }
    if (!isBoss) {
      enemy.vx = -playerAway * PHYSICS.PARRY_ENEMY_KNOCK_VX;
      enemy.aiState = 'recover';
      enemy.stateTimer = Math.max(enemy.stateTimer, 0.42);
      enemy.hitFlashTimer = 0.14;
    } else {
      enemy.vx = -playerAway * PHYSICS.PARRY_BOSS_KNOCK_VX;
      enemy.hitFlashTimer = 0.1;
    }

    // 3. Exact 60ms hit-stop freeze frame & camera punch
    this.hitstopTimer = Math.max(this.hitstopTimer, PHYSICS.PARRY_HITSTOP);
    this.trauma = Math.min(1, this.trauma + 0.44);

    // 4. Bright metallic spark burst + expanding clash shockwave ring + audio
    this.parryFlashes.push({
      x: clashX,
      y: clashY,
      radius: 12,
      maxRadius: 72,
      alpha: 1.0,
      angle: Math.atan2(clashY - (p.y + p.h * 0.5), clashX - pcx),
    });
    this.spawnBurst(clashX, clashY, 20, '#ffffff', 320, -25);
    this.spawnBurst(clashX, clashY, 14, '#fde68a', 260, 15);
    this.spawnDirectionalBurst(clashX, clashY, playerAway, 10, '#cbd5e1', 340);
    soundSynth.playParry();

    // 5. Feed Silk Flow momentum toward the 100 spool cap
    this.incrementSilkFlow(PHYSICS.PARRY_SILK_GAIN);
    this.stats.score += 45;
    this.emitHud(true);
  }

  private spawnShards(x: number, y: number, totalValue: number): void {
    let remaining = totalValue;
    while (remaining > 0) {
      const val = remaining >= 10 ? 10 : remaining >= 5 ? 5 : remaining;
      remaining -= val;
      this.shardDrops.push({
        id: this.nextShardId++,
        x,
        y,
        vx: (Math.random() - 0.5) * 240,
        vy: -170 - Math.random() * 140,
        value: val,
        life: 16,
        grounded: false,
      });
    }
  }

  private spawnRosaries(x: number, y: number, totalValue: number): void {
    let remaining = totalValue;
    while (remaining > 0) {
      const val = remaining >= 8 ? 8 : remaining >= 4 ? 4 : remaining;
      remaining -= val;
      this.rosaryDrops.push({
        id: this.nextDropId++,
        x,
        y,
        vx: (Math.random() - 0.5) * 220,
        vy: -190 - Math.random() * 130,
        value: val,
        life: 18,
      });
    }
  }

  private hitEnemy(
    e: Enemy,
    dmg: number,
    knockDir: 1 | -1,
    isPogo: boolean,
    fromMelee = false
  ): void {
    const p = this.player;
    const crest = getCrestDef(this.loadout.equippedCrest);
    const res = damageEnemy(e, dmg, knockDir);
    if (e.archetype !== 'weaver_pod' && !isBossArchetype(e.archetype)) {
      e.vx *= crest.knockbackMult;
    }
    if (fromMelee) {
      this.incrementSilkFlow(PHYSICS.SILK_PER_HIT);
    } else {
      const flowMult = computeSilkFlowMultiplier(this.silkComboHits);
      p.silk = Math.min(
        p.maxSilk,
        p.silk + Math.round(PHYSICS.SILK_PER_HIT * this.charmMods.silkGainMult * flowMult)
      );
    }
    if (fromMelee && crest.spawnsSilkOrbs) {
      for (let k = 0; k < 2; k++) {
        this.silkOrbs.push({
          id: this.nextDropId++,
          x: e.x + e.w * 0.5 + (k === 0 ? -12 : 12),
          y: e.y + e.h * 0.35,
          vx: (k === 0 ? -1 : 1) * 140,
          vy: -160 - k * 40,
          silkAmount: 4,
          life: 6.0,
        });
      }
    }
    this.stats.score += isPogo ? 35 : 20;

    if (res.staggered && !res.killed) {
      soundSynth.playStagger();
      this.spawnBurst(e.x + e.w * 0.5, e.y + e.h * 0.4, 24, '#f7d982', 260, -100);
      this.hitstopTimer = 0.085;
      this.trauma = Math.min(1, this.trauma + 0.52);
    } else {
      this.hitstopTimer = res.killed || res.phaseShifted || isPogo ? 0.055 : 0.032;
      this.trauma = Math.min(1, this.trauma + (res.killed || res.phaseShifted ? 0.48 : 0.24));
      soundSynth.playHit(res.killed || res.phaseShifted);
    }

    const ecx = e.x + e.w * 0.5;
    const ecy = e.y + e.h * 0.5;
    this.spawnBurst(
      ecx,
      ecy,
      res.killed ? 20 : 8,
      res.killed ? '#f2c96d' : '#ece6d8',
      res.killed ? 250 : 170,
      90
    );
    this.spawnDirectionalBurst(
      ecx,
      ecy,
      knockDir,
      res.killed ? 14 : 7,
      isPogo || res.killed ? '#fff4d4' : '#f7d982',
      310
    );
    this.spawnDirectionalBurst(
      ecx,
      ecy,
      knockDir,
      res.killed ? 10 : 5,
      '#6b7694',
      210
    );

    if (res.killed) {
      this.stats.enemiesDefeated += 1;
      const isBoss = isBossArchetype(e.archetype);
      this.stats.score += isBoss ? 600 : 120;
      const shardReward = isBoss
        ? e.isDreamVariant
          ? 150
          : e.archetype === 'lady_hornet'
            ? 200
            : 120
        : e.archetype === 'spindle_charger' || e.archetype === 'moss_pilgrim'
          ? 28
          : e.archetype === 'gloom_stalker'
            ? 26
            : e.archetype === 'weaver_pod' || e.archetype === 'bell_hopper'
              ? 22
              : 16;
      this.spawnShards(ecx, ecy, shardReward);
      if (this.mode === 'expedition') {
        const rosaryReward = isBoss ? 55 : e.archetype === 'moss_pilgrim' || e.archetype === 'gloom_stalker' ? 18 : 11;
        this.spawnRosaries(ecx, ecy, rosaryReward);
      }
      this.callbacks.onEnemyDefeated?.(e.archetype);

      if (e.archetype === 'boss_vesper') {
        this.stalactites = [];
      } else if (e.archetype === 'lady_hornet') {
        this.thrownNeedle.active = false;
        this.threadStorm.active = false;
      }

      if (this.mode === 'pantheon') {
        if (isBoss && this.pantheonBossDamageTaken === 0 && !this.pantheonRadiantBosses.includes(e.name)) {
          this.pantheonRadiantBosses.push(e.name);
        }
        this.trauma = Math.min(1, this.trauma + (isBoss ? 0.7 : 0.3));
      } else if (this.mode === 'expedition' && e.archetype === 'boss_vesper') {
        // Unlock Room 6 (Crimson Spire Arena) instead of ending expedition
        this.room6GateUnlocked = true;
        this.bossArenaLocked = false;
        p.masks = Math.min(p.maxMasks, p.masks + 2);
        p.silk = Math.min(p.maxSilk, p.silk + 40);
        this.trauma = 0.72;
        soundSynth.playBellChime(1.0);
        this.spawnBurst(4160, 440, 26, '#f2c96d', 230, -80);
        this.showBossBanner('THE SPIRE GATE OPENS', 'Proceed East to the Crimson Spire Arena', 3.6);
      } else if (isBoss) {
        this.stats.bossDefeatedName = e.name;
        this.pendingOutcome = 'victory';
        this.victoryDelayTimer = 0.95;
        this.trauma = 0.85;
        soundSynth.playVictory();
      }
    }
  }

  private applyWakeShockwaveToWorld(): void {
    const pcx = this.player.x + this.player.w * 0.5;
    const pcy = this.player.y + this.player.h * 0.5;

    for (const b of this.level.bells) {
      if (Math.hypot(b.x - pcx, b.y - pcy) <= 420) {
        this.emitBellSoundwave(b, 1.08);
      }
    }

    for (const tab of this.level.loreTablets) {
      if (Math.hypot(tab.x - pcx, tab.y - 24 - pcy) <= 230) {
        tab.resonated = true;
        tab.glowTimer = 5.5;
        this.loreBannerTitle = tab.title;
        this.loreBannerLines = [...tab.lines];
        this.loreBannerTimer = 5.8;
        if (this.mode === 'expedition' && !this.economy.resonatedTablets.includes(tab.id)) {
          this.economy = {
            ...this.economy,
            resonatedTablets: [...this.economy.resonatedTablets, tab.id],
          };
          this.callbacks.onEconomyChange?.(this.economy);
        }
      }
    }

    for (const e of this.level.enemies) {
      if (e.aiState === 'dying' || e.aiState === 'entering') continue;
      const dist = Math.hypot(e.x + e.w * 0.5 - pcx, e.y + e.h * 0.5 - pcy);
      if (dist <= PHYSICS.RESONANCE_SHOCKWAVE_RADIUS) {
        const dir: 1 | -1 = e.x + e.w * 0.5 >= pcx ? 1 : -1;
        this.hitEnemy(e, 26, dir, false);
        if (e.hp > 0 && !isBossArchetype(e.archetype)) {
          e.aiState = 'staggered';
          e.stateTimer = 0.9;
        }
      }
    }

    // Clear nearby projectiles
    this.projectiles = this.projectiles.filter(
      (pr) => Math.hypot(pr.x - pcx, pr.y - pcy) > PHYSICS.RESONANCE_SHOCKWAVE_RADIUS
    );
  }

  private getSolidObstacles(resActive: boolean): Array<{ x: number; y: number; w: number; h: number; kind: Platform['kind'] }> {
    const out: Array<{ x: number; y: number; w: number; h: number; kind: Platform['kind'] }> = [];
    for (const plat of this.level.platforms) {
      if (isPlatformSolid(plat, resActive)) {
        out.push(plat);
      }
    }
    for (const d of this.level.destructibles) {
      if (!d.broken) {
        out.push({ x: d.x, y: d.y, w: d.w, h: d.h, kind: 'stone' });
      }
    }
    for (const lg of this.level.leverGates) {
      if (!lg.opened && lg.openProgress < 0.85) {
        const curH = lg.gateH * (1 - lg.openProgress);
        out.push({ x: lg.gateX, y: lg.gateY, w: lg.gateW, h: curH, kind: 'stone' });
      }
    }
    for (const door of this.level.resonanceDoors) {
      if (door.openProgress < 0.85) {
        const curH = door.h * (1 - door.openProgress);
        out.push({ x: door.x, y: door.y, w: door.w, h: curH, kind: 'stone' });
      }
    }
    return out;
  }

  private moveAndCollidePlayer(dt: number): void {
    const p = this.player;
    const resActive = p.resonanceTimer > 0;
    const solids = this.getSolidObstacles(resActive);

    // Horizontal move
    p.x += p.vx * dt;
    p.wallDir = 0;

    // Room 5 & Room 6 expedition arena barriers
    if (this.mode === 'expedition') {
      if (this.bossArenaLocked && p.x < 2990) {
        p.x = 2990;
        p.vx = 0;
      }
      if (!this.room6GateUnlocked && p.x + p.w > 4160) {
        p.x = 4160 - p.w;
        p.vx = 0;
      }
      if (this.room6BossTriggered && p.x < 4192) {
        p.x = 4192;
        p.vx = 0;
      }
    }

    for (const plat of solids) {
      if (rectsOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
        if (p.vx > 0) {
          p.x = plat.x - p.w;
          p.vx = 0;
          p.wallDir = 1;
        } else if (p.vx < 0) {
          p.x = plat.x + plat.w;
          p.vx = 0;
          p.wallDir = -1;
        }
      }
    }

    // Vertical move
    p.y += p.vy * dt;
    p.grounded = false;

    for (const plat of solids) {
      if (rectsOverlap(p.x, p.y, p.w, p.h, plat.x, plat.y, plat.w, plat.h)) {
        if (p.vy > 0) {
          p.y = plat.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.coyoteTimer = PHYSICS.COYOTE_TIME;
          p.canAirDash = true;
          p.canDoubleJump = true;
          this.isWallSliding = false;
          if (plat.kind !== 'silk_bridge' && plat.w >= 140) {
            p.checkpointX = clamp(p.x, plat.x + 24, plat.x + plat.w - p.w - 24);
            p.checkpointY = plat.y - p.h - 2;
          }
        } else if (p.vy < 0) {
          p.y = plat.y + plat.h;
          p.vy = 0;
        }
      }
    }

    // Sticky vertical wall proximity sensor (reliable wall-slide & wall-jump even when vx === 0)
    if (!p.grounded) {
      const wallProbe = 3;
      const minOverlapY = 12;
      if (p.wallDir === 0) {
        for (const plat of solids) {
          if (plat.kind === 'silk_bridge' || plat.h < 28) continue;
          const overlapY = Math.min(p.y + p.h, plat.y + plat.h) - Math.max(p.y, plat.y);
          if (overlapY < minOverlapY) continue;
          if (rectsOverlap(p.x + p.w, p.y + 4, wallProbe, p.h - 8, plat.x, plat.y, plat.w, plat.h)) {
            p.wallDir = 1;
            break;
          }
          if (rectsOverlap(p.x - wallProbe, p.y + 4, wallProbe, p.h - 8, plat.x, plat.y, plat.w, plat.h)) {
            p.wallDir = -1;
            break;
          }
        }
      }
      if (p.wallDir !== 0) {
        this.lastWallDir = p.wallDir;
        this.wallCoyoteTimer = PHYSICS.WALL_COYOTE_TIME;
      }
    } else {
      p.wallDir = 0;
      this.wallCoyoteTimer = 0;
    }

    // Hazard brambles & moving pendulums check
    for (const plat of this.level.platforms) {
      if (plat.kind !== 'hazard_bramble') continue;
      if (rectsOverlap(p.x + 4, p.y + 4, p.w - 8, p.h - 4, plat.x, plat.y, plat.w, plat.h)) {
        this.hurtPlayer(1, p.facing === 1 ? -1 : 1, true);
        return;
      }
    }
    for (const haz of this.level.movingHazards) {
      if (circleIntersectsRect(haz.x, haz.y, haz.radius - 2, p.x + 3, p.y + 4, p.w - 6, p.h - 6)) {
        const knock: 1 | -1 = p.x + p.w * 0.5 >= haz.x ? 1 : -1;
        this.hurtPlayer(1, knock, false);
        return;
      }
    }
  }

  private hurtPlayer(amount: number, knockDir: 1 | -1, respawnSafe = false): void {
    const p = this.player;
    if (
      p.invulnTimer > 0 ||
      this.parryGuardTimer > 0 ||
      p.dashTimer > 0 ||
      p.diveSlamActive ||
      this.pendingOutcome
    ) {
      return;
    }

    if (this.mode === 'pantheon') {
      this.pantheonBossDamageTaken += amount;
    }

    // Dewshell (Lifeblood-style) azure bonus masks absorb damage before porcelain masks!
    if (p.bonusMasks > 0) {
      const absorbed = Math.min(p.bonusMasks, amount);
      p.bonusMasks -= absorbed;
      const rem = amount - absorbed;
      if (rem > 0) p.masks = Math.max(0, p.masks - rem);
      this.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 16, '#63b3ed', 220, 90);
    } else {
      p.masks = Math.max(0, p.masks - amount);
      this.spawnBurst(p.x + p.w * 0.5, p.y + p.h * 0.5, 18, '#b83b3b', 240, 120);
    }

    p.invulnTimer = PHYSICS.INVULN_DURATION;
    p.hitFlashTimer = 0.14;
    p.bindTimer = 0;
    p.harpoonState = 'idle';
    // Reset Silk Flow momentum combo on taking damage
    this.silkComboHits = 0;
    this.silkComboTimer = 0;
    this.stats.damageTaken += amount;
    this.hitstopTimer = 0.06;
    this.trauma = Math.min(1, this.trauma + 0.62);
    soundSynth.playHurt();

    if (p.masks <= 0) {
      // Classic Mode Corpse Run: drop glowing Silk Cocoon at player's actual death coordinates
      if (this.mode === 'expedition' && !this.isSteelSoul && this.economy.looseRosaries > 0) {
        const deathX = clamp(p.x + p.w * 0.5, 64, this.level.width - 64);
        const deathY = clamp(p.y + p.h * 0.5 - 12, 90, 560);
        this.economy = dropCocoonOnDeath(this.economy, deathX, deathY);
        this.callbacks.onEconomyChange?.(this.economy);
      }
      this.pendingOutcome = 'defeat';
      this.deathDelayTimer = 0.55;
      p.vx = knockDir * 200;
      p.vy = -260;
      this.emitHud(true);
      return;
    }

    if (respawnSafe) {
      p.x = p.checkpointX;
      p.y = p.checkpointY;
      p.vx = 0;
      p.vy = -120;
    } else {
      p.vx = knockDir * 280;
      p.vy = -310;
    }
    this.emitHud(true);
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const resActive = p.resonanceTimer > 0;

    let activeAttackers = 0;
    for (const e of this.level.enemies) {
      if (e.aiState === 'telegraph' || e.aiState === 'attack') activeAttackers++;
    }

    for (let i = this.level.enemies.length - 1; i >= 0; i--) {
      const e = this.level.enemies[i];
      e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.aiState === 'dying') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vy += 900 * dt;
        if (e.koTimer <= 0) {
          this.level.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.aiState === 'staggered') {
        e.stateTimer -= dt;
        e.vx = approach(e.vx, 0, dt * 800);
        if (e.stateTimer <= 0) {
          e.aiState =
            isBossArchetype(e.archetype) || e.archetype === 'weaver_pod'
              ? 'idle'
              : 'patrol';
          e.attackCooldown = e.archetype === 'boss_vesper' && e.roarQueued ? 0 : 0.45;
          if (e.archetype === 'lady_hornet') {
            e.subAction = 'none';
            e.divePhase = undefined;
          }
        }
        this.applyEnemyPhysics(e, dt, resActive);
        continue;
      }

      const ecx = e.x + e.w * 0.5;
      const ecy = e.y + e.h * 0.5;
      const dist = Math.hypot(pcx - ecx, pcy - ecy);

      if (e.archetype === 'skitterer') {
        if (e.aiState === 'patrol') {
          e.vx = e.facing * 95;
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
          if (dist < 230 && Math.abs(pcy - ecy) < 90 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.34;
            e.facing = pcx >= ecx ? 1 : -1;
            e.vx = 0;
            soundSynth.playTelegraph();
          }
        } else if (e.aiState === 'telegraph') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.stateTimer = 0.36;
            e.vx = e.facing * 320;
            e.vy = -210;
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.45;
          }
        } else if (e.aiState === 'recover') {
          e.vx = approach(e.vx, 0, dt * 900);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'patrol';
            e.attackCooldown = 1.0;
          }
        }
        this.applyEnemyPhysics(e, dt, resActive);
      } else if (e.archetype === 'bell_moth') {
        const hoverY = e.homeY + Math.sin(this.timeElapsed * 2.4 + ecx * 0.01) * 16;
        e.y = approach(e.y, hoverY, dt * 75);
        if (e.aiState === 'patrol') {
          e.vx = e.facing * 70;
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
          e.x += e.vx * dt;
          if (dist < 420 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.48;
            e.facing = pcx >= ecx ? 1 : -1;
            e.aimAngle = Math.atan2(pcy - ecy, pcx - ecx);
            soundSynth.playTelegraph();
          }
        } else if (e.aiState === 'telegraph') {
          e.stateTimer -= dt;
          e.aimAngle = Math.atan2(pcy - ecy, pcx - ecx);
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.55;
            this.spawnProjectile(ecx, ecy, Math.cos(e.aimAngle) * 320, Math.sin(e.aimAngle) * 320, 9, 1, 'amber_chime');
            soundSynth.playBellChime(1.25);
          }
        } else if (e.aiState === 'recover') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'patrol';
            e.attackCooldown = 1.65;
          }
        }
      } else if (e.archetype === 'spindle_charger') {
        if (e.aiState === 'patrol') {
          e.vx = e.facing * 75;
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
          if (dist < 320 && Math.abs(pcy - ecy) < 85 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.52;
            e.facing = pcx >= ecx ? 1 : -1;
            e.vx = 0;
            soundSynth.playTelegraph();
          }
        } else if (e.aiState === 'telegraph') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.stateTimer = 0.52;
            e.vx = e.facing * 450;
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.x <= e.patrolMinX || e.x + e.w >= e.patrolMaxX) {
            e.vx = 0;
            e.stateTimer = 0;
          }
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.72;
          }
        } else if (e.aiState === 'recover') {
          e.vx = approach(e.vx, 0, dt * 1100);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'patrol';
            e.attackCooldown = 1.35;
          }
        }
        this.applyEnemyPhysics(e, dt, resActive);
      } else if (e.archetype === 'weaver_pod') {
        e.y = e.homeY + Math.sin(this.timeElapsed * 1.8) * 8;
        if (e.aiState === 'idle') {
          if (dist < 280 && e.attackCooldown <= 0) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.55;
            soundSynth.playTelegraph();
          }
        } else if (e.aiState === 'telegraph') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.6;
            const angles = [-2.5, -1.57, -0.6, 0.5, 2.6];
            for (const ang of angles) {
              this.spawnProjectile(ecx, ecy, Math.cos(ang) * 230, Math.sin(ang) * 230, 8, 1, 'spore_thorn');
            }
          }
        } else if (e.aiState === 'recover') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'idle';
            e.attackCooldown = 2.1;
          }
        }
      } else if (e.archetype === 'moss_pilgrim') {
        if (e.aiState === 'patrol') {
          e.vx = e.facing * 62;
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
          if (dist < 230 && Math.abs(pcy - ecy) < 95 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.44;
            e.facing = pcx >= ecx ? 1 : -1;
            e.vx = 0;
            soundSynth.playTelegraph();
          }
        } else if (e.aiState === 'telegraph') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'attack';
            e.stateTimer = 0.42;
            e.vx = e.facing * 260;
          }
        } else if (e.aiState === 'attack') {
          e.stateTimer -= dt;
          if (e.x <= e.patrolMinX || e.x + e.w >= e.patrolMaxX) {
            e.vx = 0;
          }
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.6;
          }
        } else if (e.aiState === 'recover') {
          e.vx = approach(e.vx, 0, dt * 850);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'patrol';
            e.attackCooldown = 1.2;
          }
        }
        this.applyEnemyPhysics(e, dt, resActive);
      } else if (e.archetype === 'bell_hopper') {
        const hoverY = e.homeY + Math.sin(this.timeElapsed * 3.1 + ecx * 0.015) * 18;
        e.y = approach(e.y, hoverY, dt * 110);
        if (e.aiState === 'patrol') {
          e.vx = e.facing * 88;
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
          e.x += e.vx * dt;
          if (dist < 440 && e.attackCooldown <= 0 && activeAttackers < 3) {
            e.aiState = 'telegraph';
            e.stateTimer = 0.42;
            e.facing = pcx >= ecx ? 1 : -1;
            soundSynth.playTelegraph();
          }
        } else if (e.aiState === 'telegraph') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'recover';
            e.stateTimer = 0.45;
            const dx = clamp(pcx - ecx, -280, 280);
            this.spawnProjectile(
              ecx,
              ecy + 4,
              dx * 1.15,
              -240,
              9,
              1,
              'amber_chime',
              760
            );
            soundSynth.playBellChime(1.38, 0.7);
          }
        } else if (e.aiState === 'recover') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'patrol';
            e.attackCooldown = 1.45;
          }
        }
      } else if (e.archetype === 'gloom_stalker') {
        if (e.clinging) {
          e.vx = 0;
          e.vy = 0;
          e.y = e.homeY;
          e.facing = pcx >= ecx ? 1 : -1;
          if (Math.abs(pcx - ecx) < 175 && pcy > ecy - 10 && pcy - ecy < 285) {
            e.clinging = false;
            e.aiState = 'telegraph';
            e.stateTimer = 0.34;
            e.comboStep = 0;
            soundSynth.playGloomScreech();
            this.spawnBurst(ecx, ecy, 12, '#fb7185', 160, 40);
          }
        } else {
          if (e.aiState === 'patrol') {
            e.vx = e.facing * 125;
            if (e.x <= e.patrolMinX) e.facing = 1;
            if (e.x + e.w >= e.patrolMaxX) e.facing = -1;
            if (dist < 240 && Math.abs(pcy - ecy) < 95 && e.attackCooldown <= 0 && activeAttackers < 3) {
              e.aiState = 'telegraph';
              e.stateTimer = 0.32;
              e.comboStep = 0;
              e.facing = pcx >= ecx ? 1 : -1;
              e.vx = 0;
              soundSynth.playTelegraph();
            }
          } else if (e.aiState === 'telegraph') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'attack';
              e.stateTimer = 0.24;
              e.facing = pcx >= ecx ? 1 : -1;
              e.vx = e.facing * 390;
              if (e.grounded) e.vy = -120;
            }
          } else if (e.aiState === 'attack') {
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              if ((e.comboStep ?? 0) === 0) {
                e.comboStep = 1;
                e.aiState = 'telegraph';
                e.stateTimer = 0.14;
                e.vx = 0;
                soundSynth.playTelegraph();
              } else {
                e.aiState = 'recover';
                e.stateTimer = 0.55;
              }
            }
          } else if (e.aiState === 'recover') {
            e.vx = approach(e.vx, 0, dt * 1100);
            e.stateTimer -= dt;
            if (e.stateTimer <= 0) {
              e.aiState = 'patrol';
              e.attackCooldown = 1.15;
            }
          }
          this.applyEnemyPhysics(e, dt, resActive);
        }
      } else if (e.archetype === 'boss_vesper') {
        this.updateBossVesper(e, dt, pcx, pcy, resActive);
      } else if (e.archetype === 'scarlet_cantor') {
        this.updateScarletCantor(e, dt, pcx, pcy, resActive);
      } else if (e.archetype === 'lady_hornet') {
        this.updateLadyHornet(e, dt, pcx, pcy, resActive);
      }

      // Fair contact damage check (with same-tick Needle-to-Blade Parry priority)
      if (!this.pendingOutcome && isBossContactDamageActive(e)) {
        const inset = e.archetype === 'lady_hornet' ? 7 : 4;
        if (
          rectsOverlap(
            p.x + 3,
            p.y + 4,
            p.w - 6,
            p.h - 6,
            e.x + inset,
            e.y + inset,
            e.w - inset * 2,
            e.h - inset * 2
          )
        ) {
          const parryKey = `parry_${e.id}`;
          if (p.slashTimer > 0 && !p.slashHitIds.includes(parryKey)) {
            const crest = getCrestDef(this.loadout.equippedCrest);
            const upgradeReachMult = this.loadout.toolUpgradeOwned ? 1.12 : 1.0;
            const activeHit = getSlashHitbox(
              p,
              this.charmMods.reachMult * upgradeReachMult,
              crest.reachMult
            );
            if (isParryOverlap(activeHit, e)) {
              const box = getEnemyActiveMeleeHitbox(e);
              const clashX = box ? (activeHit.cx + (box.x + box.w * 0.5)) * 0.5 : activeHit.cx;
              const clashY = box ? (activeHit.cy + (box.y + box.h * 0.5)) * 0.5 : activeHit.cy;
              p.slashHitIds.push(parryKey);
              p.slashHitIds.push(e.id);
              this.triggerParry(e, clashX, clashY, isPogoSlash(p.slashDir));
              continue;
            }
          }
          const knock: 1 | -1 = pcx >= ecx ? 1 : -1;
          this.hurtPlayer(1, knock, false);
        }
      }
    }
  }

  private spawnCeilingStalactites(boss: Enemy, count: number): void {
    const floorY = boss.homeY + boss.h;
    const minX = boss.patrolMinX + 40;
    const maxX = boss.patrolMaxX - 70;
    const span = Math.max(200, maxX - minX);
    const step = span / Math.max(1, count);
    for (let i = 0; i < count; i++) {
      const sx = minX + step * (i + 0.5) + (Math.random() - 0.5) * step * 0.45;
      this.stalactites.push({
        id: this.nextStalactiteId++,
        x: clamp(sx, minX, maxX),
        y: -48,
        w: 28,
        h: 52,
        vy: 0,
        state: 'telegraph',
        timer: 0.62 + i * 0.08,
        floorY,
      });
    }
    soundSynth.playStalactiteCrack();
  }

  private updateFallingStalactites(dt: number): void {
    const p = this.player;
    for (let i = this.stalactites.length - 1; i >= 0; i--) {
      const st = this.stalactites[i];
      if (st.state === 'telegraph') {
        st.timer -= dt;
        if (st.timer <= 0) {
          st.state = 'falling';
          st.vy = 160;
        }
      } else if (st.state === 'falling') {
        st.vy = Math.min(720, st.vy + 1450 * dt);
        st.y += st.vy * dt;
        if (
          !this.pendingOutcome &&
          rectsOverlap(p.x + 3, p.y + 4, p.w - 6, p.h - 6, st.x + 4, st.y + 4, st.w - 8, st.h - 6)
        ) {
          const knock: 1 | -1 = p.x + p.w * 0.5 >= st.x + st.w * 0.5 ? 1 : -1;
          this.hurtPlayer(1, knock, false);
          st.state = 'shattered';
          soundSynth.playStalactiteShatter();
          this.spawnBurst(st.x + st.w * 0.5, st.y + st.h * 0.5, 14, '#ffb85c', 180, -60);
        } else if (st.y + st.h >= st.floorY) {
          st.state = 'shattered';
          this.trauma = Math.min(1, this.trauma + 0.16);
          soundSynth.playStalactiteShatter();
          this.spawnBurst(st.x + st.w * 0.5, st.floorY - 6, 12, '#8b7b7c', 160, -100);
        }
      } else {
        this.stalactites.splice(i, 1);
      }
    }
  }

  private updateThrownNeedle(dt: number): void {
    const n = this.thrownNeedle;
    if (!n.active) return;

    const owner = this.level.enemies.find((e) => e.id === n.ownerId && e.aiState !== 'dying');
    if (!owner || owner.aiState === 'staggered') {
      n.active = false;
      return;
    }

    n.originX = owner.x + owner.w * 0.5;
    n.originY = owner.y + owner.h * 0.56;

    if (n.phase === 'out') {
      n.x += n.dir * 690 * dt;
      if (Math.abs(n.x - n.originX) >= n.maxDist || n.x <= owner.patrolMinX + 20 || n.x >= owner.patrolMaxX - 20) {
        n.phase = 'pause';
        n.timer = 0.18;
      }
    } else if (n.phase === 'pause') {
      n.timer -= dt;
      if (n.timer <= 0) {
        n.phase = 'return';
        soundSynth.playHornetCue('recall');
      }
    } else {
      const dx = n.originX - n.x;
      const step = 780 * dt;
      if (Math.abs(dx) <= step + 18) {
        n.active = false;
        return;
      }
      n.x += Math.sign(dx) * step;
    }

    // Check damage against player on both passes
    const p = this.player;
    if (
      !this.pendingOutcome &&
      rectsOverlap(p.x + 3, p.y + 4, p.w - 6, p.h - 6, n.x - 24, n.y - 8, 48, 16)
    ) {
      this.hurtPlayer(1, n.dir, false);
    }
  }

  private updateThreadStorm(dt: number): void {
    const s = this.threadStorm;
    if (!s.active) return;
    s.timer -= dt;
    s.spin += dt * 11.5;
    s.radius = approach(s.radius, s.maxRadius, dt * 620);

    if (s.timer <= 0) {
      s.active = false;
      return;
    }

    const p = this.player;
    if (!this.pendingOutcome && p.dashTimer <= 0 && p.invulnTimer <= 0) {
      if (circleIntersectsRect(s.x, s.y, s.radius * 0.9, p.x + 3, p.y + 4, p.w - 6, p.h - 6)) {
        const knock: 1 | -1 = p.x + p.w * 0.5 >= s.x ? 1 : -1;
        this.hurtPlayer(1, knock, false);
      }
    }
  }

  private updateBossVesper(
    boss: Enemy,
    dt: number,
    pcx: number,
    pcy: number,
    resActive: boolean
  ): void {
    if (!this.bossTriggered) return;

    const bcx = boss.x + boss.w * 0.5;
    const bcy = boss.y + boss.h * 0.5;
    const distX = Math.abs(pcx - bcx);
    const dreamSpeedMult = boss.isDreamVariant ? 0.78 : 1.0;
    const cdMult = (boss.phase === 2 ? 0.62 : 1.0) * dreamSpeedMult;

    // Continuous orange infection embers rising during Phase 2
    if (boss.phase === 2) {
      this.infectionParticleTimer -= dt;
      if (this.infectionParticleTimer <= 0) {
        this.infectionParticleTimer = 0.085;
        this.spawnBurst(
          bcx + (Math.random() - 0.5) * 34,
          bcy + (Math.random() - 0.5) * 40,
          1,
          Math.random() > 0.4 ? '#ff8c2a' : '#ffcf5c',
          65,
          -120
        );
      }
    }

    if (boss.aiState === 'backstep') {
      boss.stateTimer -= dt;
      boss.facing = pcx >= bcx ? 1 : -1;
      boss.vx = -boss.facing * (boss.phase === 2 ? 390 : 320);
      if (boss.stateTimer <= 0) {
        boss.vx = 0;
        boss.aiState = 'idle';
        boss.stateTimer = 0.14 * cdMult;
        boss.attackCooldown = 0.12 * cdMult;
      }
    } else if (boss.aiState === 'idle') {
      boss.facing = pcx >= bcx ? 1 : -1;
      // Adaptive spacing: stalk forward when far, hold or backstep when crowded
      if (distX > 210) {
        boss.vx = boss.facing * (boss.phase === 2 ? 175 : 112);
      } else {
        boss.vx = approach(boss.vx, 0, dt * 600);
      }
      boss.stateTimer -= dt;

      if (boss.roarQueued && boss.phase === 2) {
        boss.roarQueued = false;
        boss.subAction = 'roar';
        boss.aiState = 'telegraph';
        boss.stateTimer = 0.72;
        boss.vx = 0;
        soundSynth.playWardenRoar();
        this.trauma = Math.min(1, this.trauma + 0.55);
        this.spawnBurst(bcx, bcy - 10, 26, '#ff942e', 240, -60);
        this.spawnCeilingStalactites(boss, 6);
      } else if (boss.stateTimer <= 0 && boss.attackCooldown <= 0) {
        const decision = decideWardenAction({
          boss,
          distX,
          nearLeftWall: boss.x <= boss.patrolMinX + 65,
          nearRightWall: boss.x + boss.w >= boss.patrolMaxX - 65,
          playerOnRight: pcx >= bcx,
        });
        if (decision.action === 'backstep') {
          boss.aiState = 'backstep';
          boss.stateTimer = 0.28;
          this.spawnBurst(bcx, boss.y + boss.h, 8, '#c89e52', 120, -40);
        } else {
          boss.attackPatternIdx = (boss.attackPatternIdx + 1) % (boss.phase === 2 ? 4 : 3);
          boss.subAction = decision.action;
          boss.aiState = 'telegraph';
          boss.vx = 0;
          boss.aimAngle = Math.atan2(pcy - bcy, pcx - bcx);
          if (decision.action === 'roar') {
            boss.stateTimer = 0.72;
            soundSynth.playWardenRoar();
            this.trauma = Math.min(1, this.trauma + 0.48);
            this.spawnBurst(bcx, bcy - 12, 22, '#ff942e', 220, -60);
            this.spawnCeilingStalactites(boss, 5);
          } else {
            boss.stateTimer = boss.phase === 2 ? 0.36 : 0.52;
            soundSynth.playTelegraph();
          }
        }
      }
    } else if (boss.aiState === 'telegraph') {
      boss.stateTimer -= dt;
      boss.facing = pcx >= bcx ? 1 : -1;
      if (boss.stateTimer <= 0) {
        boss.aiState = 'attack';
        if (boss.subAction === 'roar') {
          boss.stateTimer = 0.25;
        } else if (boss.subAction === 'dash_cleave') {
          boss.stateTimer = 0.42;
          boss.vx = boss.facing * (boss.phase === 2 ? 650 : 500);
          soundSynth.playDash();
        } else if (boss.subAction === 'bell_slam') {
          boss.stateTimer = 0.85;
          boss.vx = boss.facing * (boss.phase === 2 ? 290 : 240);
          boss.vy = -590;
          boss.grounded = false;
          soundSynth.playBellChime(0.75);
        } else {
          boss.stateTimer = 0.35;
          const count = boss.phase === 2 ? 5 : 3;
          for (let k = 0; k < count; k++) {
            const offset = (k - (count - 1) / 2) * 0.28;
            const ang = boss.aimAngle + offset;
            this.spawnProjectile(
              bcx,
              bcy - 10,
              Math.cos(ang) * (boss.phase === 2 ? 390 : 350),
              Math.sin(ang) * (boss.phase === 2 ? 390 : 350),
              11,
              1,
              'amber_chime'
            );
          }
          soundSynth.playBellChime(1.1);
        }
      }
    } else if (boss.aiState === 'attack') {
      boss.stateTimer -= dt;
      if (
        boss.subAction === 'bell_slam' &&
        boss.grounded &&
        boss.vy === 0 &&
        boss.stateTimer < 0.72
      ) {
        this.trauma = Math.min(1, this.trauma + 0.5);
        soundSynth.playHit(true);
        this.spawnBurst(
          bcx,
          boss.y + boss.h,
          20,
          boss.phase === 2 ? '#ff942e' : '#f2c96d',
          240,
          -140
        );
        this.spawnProjectile(bcx - 20, boss.y + boss.h - 14, -340, 0, 12, 1, 'bell_shockwave');
        this.spawnProjectile(bcx + 20, boss.y + boss.h - 14, 340, 0, 12, 1, 'bell_shockwave');
        boss.aiState = 'recover';
        boss.stateTimer = 0.52 * cdMult;
      } else if (boss.stateTimer <= 0) {
        boss.aiState = 'recover';
        boss.stateTimer = 0.45 * cdMult;
      }
    } else if (boss.aiState === 'recover') {
      boss.vx = approach(boss.vx, 0, dt * 1100);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.subAction = 'none';
        boss.aiState = 'idle';
        // Faster attack chaining in Phase 2
        if (boss.phase === 2 && (boss.phase2ChainLeft ?? 0) > 0) {
          boss.phase2ChainLeft = (boss.phase2ChainLeft ?? 1) - 1;
          boss.stateTimer = 0.14;
          boss.attackCooldown = 0.14;
        } else {
          boss.phase2ChainLeft = boss.phase === 2 ? 1 : 0;
          boss.stateTimer = 0.42 * cdMult;
          boss.attackCooldown = 0.54 * cdMult;
        }
      }
    }

    this.applyEnemyPhysics(boss, dt, resActive);
    boss.x = clamp(boss.x, boss.patrolMinX, boss.patrolMaxX - boss.w);
  }

  private updateLadyHornet(
    boss: Enemy,
    dt: number,
    pcx: number,
    pcy: number,
    resActive: boolean
  ): void {
    const active = this.mode === 'crimson_spire' || this.room6BossTriggered;
    if (!active) return;

    const bcx = boss.x + boss.w * 0.5;
    const bcy = boss.y + boss.h * 0.5;
    const speedMult = boss.phase === 2 ? 1.14 : 1.0;
    const cdMult = boss.phase === 2 ? 0.72 : 1.0;

    // Dramatic silk-drop entrance animation
    if (boss.aiState === 'entering') {
      boss.stateTimer -= dt;
      const dur = 1.35;
      const t = clamp(1 - boss.stateTimer / dur, 0, 1);
      const easeOut = 1 - Math.pow(1 - t, 3);
      const startY = boss.entranceStartY ?? -90;
      boss.y = startY + (boss.homeY - startY) * easeOut;
      if (boss.stateTimer <= 0) {
        boss.y = boss.homeY;
        boss.grounded = true;
        boss.aiState = 'idle';
        boss.stateTimer = 0.55;
        boss.attackCooldown = 0.45;
        this.trauma = Math.min(1, this.trauma + 0.35);
        this.spawnBurst(bcx, boss.y + boss.h, 18, '#f5efe0', 220, -90);
        soundSynth.playHit(false);
      }
      return;
    }

    if (boss.aiState === 'idle') {
      boss.facing = pcx >= bcx ? 1 : -1;
      const distX = Math.abs(pcx - bcx);
      boss.vx = distX > 220 ? boss.facing * 200 * speedMult : approach(boss.vx, 0, dt * 800);
      boss.stateTimer -= dt;

      if (boss.stateTimer <= 0 && boss.attackCooldown <= 0) {
        const nextMove = decideHornetNextAttack({
          distX,
          lastMove: boss.lastBossMove,
          patternIdx: boss.attackPatternIdx++,
        });
        boss.lastBossMove = nextMove;
        boss.subAction = nextMove;
        boss.aiState = 'telegraph';
        boss.vx = 0;

        if (nextMove === 'lunge') {
          boss.stateTimer = 0.42 * cdMult;
          soundSynth.playHornetCue('lunge');
        } else if (nextMove === 'aerial_dive') {
          boss.divePhase = 'leap';
          boss.stateTimer = 0.46;
          boss.vy = -650;
          boss.vx = (pcx >= bcx ? -1 : 1) * 180;
          boss.grounded = false;
          soundSynth.playHornetCue('dive');
        } else if (nextMove === 'thread_storm') {
          boss.stateTimer = 0.48 * cdMult;
          boss.vy = -440;
          boss.grounded = false;
          soundSynth.playHornetCue('storm');
        } else {
          boss.stateTimer = 0.36 * cdMult;
          soundSynth.playHornetCue('throw');
        }
      }
      this.applyEnemyPhysics(boss, dt, resActive);
    } else if (boss.aiState === 'telegraph') {
      boss.stateTimer -= dt;
      boss.facing = pcx >= bcx ? 1 : -1;

      if (boss.subAction === 'aerial_dive') {
        if (boss.divePhase === 'leap') {
          this.applyEnemyPhysics(boss, dt, resActive);
          if (boss.vy >= -40 || boss.stateTimer <= 0) {
            boss.divePhase = 'pause';
            boss.vx = 0;
            boss.vy = 0;
            boss.targetX = pcx;
            boss.targetY = pcy;
            boss.aimAngle = Math.atan2(pcy - bcy, pcx - bcx);
            boss.stateTimer = 0.38 * cdMult;
            this.spawnBurst(bcx, bcy, 8, '#fff1d0', 140, 0);
          }
        } else if (boss.divePhase === 'pause') {
          boss.vx = 0;
          boss.vy = 0;
          if (boss.stateTimer <= 0) {
            boss.divePhase = 'dive';
            boss.aiState = 'attack';
            boss.stateTimer = 0.68;
            const ang = boss.aimAngle;
            boss.vx = Math.cos(ang) * 820 * speedMult;
            boss.vy = Math.sin(ang) * 820 * speedMult;
            soundSynth.playDash();
          }
        }
      } else if (boss.subAction === 'thread_storm') {
        boss.y = approach(boss.y, boss.homeY - 120, dt * 360);
        boss.vx = 0;
        boss.vy = 0;
        if (boss.stateTimer <= 0) {
          boss.aiState = 'attack';
          boss.stateTimer = 1.15;
          this.threadStorm = {
            active: true,
            x: bcx,
            y: bcy,
            radius: 26,
            maxRadius: boss.phase === 2 ? 156 : 140,
            timer: 1.15,
            maxTimer: 1.15,
            spin: 0,
          };
          this.spawnBurst(bcx, bcy, 16, '#f5efe0', 220, 0);
        }
      } else if (boss.subAction === 'lunge') {
        this.applyEnemyPhysics(boss, dt, resActive);
        if (boss.stateTimer <= 0) {
          boss.aiState = 'attack';
          boss.stateTimer = 0.38;
          boss.vx = boss.facing * 790 * speedMult;
          soundSynth.playDash();
        }
      } else if (boss.subAction === 'needle_throw') {
        this.applyEnemyPhysics(boss, dt, resActive);
        if (boss.stateTimer <= 0) {
          boss.aiState = 'attack';
          boss.stateTimer = 1.35;
          this.thrownNeedle = {
            active: true,
            ownerId: boss.id,
            x: bcx + boss.facing * 26,
            y: boss.y + boss.h * 0.58,
            originX: bcx,
            originY: boss.y + boss.h * 0.58,
            dir: boss.facing,
            phase: 'out',
            timer: 0,
            maxDist: 540,
          };
        }
      }
    } else if (boss.aiState === 'attack') {
      boss.stateTimer -= dt;
      if (boss.subAction === 'lunge') {
        if (Math.random() < 0.65) {
          this.spawnBurst(bcx, bcy, 1, '#e04f4f', 50, 0);
        }
        this.applyEnemyPhysics(boss, dt, resActive);
        if (boss.stateTimer <= 0 || boss.x <= boss.patrolMinX + 10 || boss.x + boss.w >= boss.patrolMaxX - 10) {
          boss.aiState = 'recover';
          boss.stateTimer = 0.42 * cdMult;
        }
      } else if (boss.subAction === 'aerial_dive') {
        boss.x += boss.vx * dt;
        boss.y += boss.vy * dt;
        if (boss.y >= boss.homeY) {
          boss.y = boss.homeY;
          boss.vx = 0;
          boss.vy = 0;
          boss.grounded = true;
          this.trauma = Math.min(1, this.trauma + 0.34);
          soundSynth.playHit(false);
          this.spawnBurst(bcx, boss.y + boss.h, 16, '#f5efe0', 210, -110);
          boss.aiState = 'recover';
          boss.stateTimer = 0.48 * cdMult;
          boss.divePhase = undefined;
        } else if (boss.stateTimer <= 0) {
          boss.aiState = 'recover';
          boss.stateTimer = 0.44 * cdMult;
          boss.divePhase = undefined;
        }
      } else if (boss.subAction === 'thread_storm') {
        boss.vx = 0;
        boss.vy = 0;
        this.threadStorm.x = bcx;
        this.threadStorm.y = bcy;
        if (!this.threadStorm.active || boss.stateTimer <= 0) {
          this.threadStorm.active = false;
          boss.aiState = 'recover';
          boss.stateTimer = 0.56 * cdMult;
        }
      } else if (boss.subAction === 'needle_throw') {
        boss.vx = 0;
        this.applyEnemyPhysics(boss, dt, resActive);
        if (!this.thrownNeedle.active || boss.stateTimer <= 0) {
          this.thrownNeedle.active = false;
          boss.aiState = 'recover';
          boss.stateTimer = 0.4 * cdMult;
        }
      }
    } else if (boss.aiState === 'recover') {
      boss.vx = approach(boss.vx, 0, dt * 1400);
      boss.stateTimer -= dt;
      this.applyEnemyPhysics(boss, dt, resActive);
      if (boss.stateTimer <= 0) {
        boss.subAction = 'none';
        boss.aiState = 'idle';
        boss.stateTimer = 0.36 * cdMult;
        boss.attackCooldown = 0.46 * cdMult;
      }
    }

    boss.x = clamp(boss.x, boss.patrolMinX, boss.patrolMaxX - boss.w);
  }

  private updateScarletCantor(
    boss: Enemy,
    dt: number,
    pcx: number,
    pcy: number,
    resActive: boolean
  ): void {
    const bcx = boss.x + boss.w * 0.5;
    const bcy = boss.y + boss.h * 0.5;
    const cdMult = boss.phase === 2 ? 0.68 : 0.92;

    if (boss.aiState === 'idle') {
      boss.facing = pcx >= bcx ? 1 : -1;
      boss.vx = boss.facing * (boss.phase === 2 ? 175 : 130);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0 && boss.attackCooldown <= 0) {
        boss.attackPatternIdx = (boss.attackPatternIdx + 1) % 3;
        boss.aiState = 'telegraph';
        boss.stateTimer = boss.phase === 2 ? 0.34 : 0.44;
        boss.vx = 0;
        boss.aimAngle = Math.atan2(pcy - bcy, pcx - bcx);
        soundSynth.playTelegraph();
      }
    } else if (boss.aiState === 'telegraph') {
      boss.stateTimer -= dt;
      boss.facing = pcx >= bcx ? 1 : -1;
      if (boss.stateTimer <= 0) {
        boss.aiState = 'attack';
        if (boss.attackPatternIdx === 0) {
          // Scarlet Flame Lunge
          boss.stateTimer = 0.38;
          boss.vx = boss.facing * (boss.phase === 2 ? 680 : 580);
          soundSynth.playDash();
        } else if (boss.attackPatternIdx === 1) {
          // Wick-Fire Bat Fan Volley
          boss.stateTimer = 0.32;
          const count = boss.phase === 2 ? 5 : 3;
          for (let k = 0; k < count; k++) {
            const offset = (k - (count - 1) / 2) * 0.24;
            const ang = boss.aimAngle + offset;
            this.spawnProjectile(
              bcx,
              bcy - 14,
              Math.cos(ang) * 410,
              Math.sin(ang) * 410,
              10,
              1,
              'spore_thorn'
            );
          }
          soundSynth.playBellChime(1.4);
        } else {
          // Ritual Ember Leap Teleport across arena
          boss.stateTimer = 0.72;
          boss.vy = -560;
          boss.vx = (pcx > 620 ? -1 : 1) * 320;
          boss.grounded = false;
          this.spawnBurst(bcx, bcy, 16, '#ff6b52', 200, -40);
          soundSynth.playJump();
        }
      }
    } else if (boss.aiState === 'attack') {
      boss.stateTimer -= dt;
      if (boss.attackPatternIdx === 2 && boss.grounded && boss.vy === 0 && boss.stateTimer < 0.6) {
        this.spawnProjectile(bcx - 18, boss.y + boss.h - 14, -370, 0, 12, 1, 'bell_shockwave');
        this.spawnProjectile(bcx + 18, boss.y + boss.h - 14, 370, 0, 12, 1, 'bell_shockwave');
        this.spawnBurst(bcx, boss.y + boss.h, 18, '#ff6b52', 240, -140);
        this.trauma = Math.min(1, this.trauma + 0.42);
        soundSynth.playHit(true);
        boss.aiState = 'recover';
        boss.stateTimer = 0.52 * cdMult;
      } else if (boss.stateTimer <= 0) {
        boss.aiState = 'recover';
        boss.stateTimer = 0.46 * cdMult;
      }
    } else if (boss.aiState === 'recover') {
      boss.vx = approach(boss.vx, 0, dt * 1300);
      boss.stateTimer -= dt;
      if (boss.stateTimer <= 0) {
        boss.aiState = 'idle';
        boss.stateTimer = 0.36 * cdMult;
        boss.attackCooldown = 0.52 * cdMult;
      }
    }

    this.applyEnemyPhysics(boss, dt, resActive);
    boss.x = clamp(boss.x, boss.patrolMinX, boss.patrolMaxX - boss.w);
  }

  private applyEnemyPhysics(e: Enemy, dt: number, resActive: boolean): void {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vy = Math.min(840, e.vy + 1500 * dt);
    e.grounded = false;

    for (const plat of this.level.platforms) {
      if (!isPlatformSolid(plat, resActive) || plat.kind === 'silk_bridge') continue;
      if (rectsOverlap(e.x, e.y, e.w, e.h, plat.x, plat.y, plat.w, plat.h)) {
        if (e.vy > 0 && e.y + e.h - e.vy * dt <= plat.y + 18) {
          e.y = plat.y - e.h;
          e.vy = 0;
          e.grounded = true;
        }
      }
    }
  }

  private spawnProjectile(
    x: number,
    y: number,
    vx: number,
    vy: number,
    radius: number,
    damage: number,
    kind: Projectile['kind'],
    gravity?: number
  ): void {
    this.projectiles.push({
      id: this.nextProjId++,
      x,
      y,
      vx,
      vy,
      radius,
      damage,
      life: kind === 'bell_shockwave' ? 1.8 : 3.2,
      gravity,
      kind,
    });
  }

  private updateProjectiles(dt: number): void {
    const p = this.player;
    const speedScale = p.resonanceTimer > 0 ? 0.55 : 1.0;

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.gravity) {
        pr.vy += pr.gravity * dt * speedScale;
      }
      pr.x += pr.vx * dt * speedScale;
      pr.y += pr.vy * dt * speedScale;

      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (circleIntersectsRect(pr.x, pr.y, pr.radius, p.x + 4, p.y + 4, p.w - 8, p.h - 8)) {
        const knock: 1 | -1 = pr.vx >= 0 ? 1 : -1;
        this.hurtPlayer(pr.damage, knock, false);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private updatePlayerSpells(dt: number): void {
    for (let i = this.playerSpells.length - 1; i >= 0; i--) {
      const sp = this.playerSpells[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (sp.life <= 0) {
        this.playerSpells.splice(i, 1);
        continue;
      }
      if (sp.kind === 'thread_lance') {
        for (const d of this.level.destructibles) {
          if (d.broken || d.kind !== 'cracked_wall') continue;
          if (circleIntersectsRect(sp.x, sp.y, sp.radius, d.x, d.y, d.w, d.h)) {
            this.breakDestructibleSurface(d);
          }
        }
      }
      for (const e of this.level.enemies) {
        if (e.aiState === 'dying' || sp.hitIds.includes(e.id)) continue;
        if (circleIntersectsRect(sp.x, sp.y, sp.radius, e.x, e.y, e.w, e.h)) {
          sp.hitIds.push(e.id);
          const dir: 1 | -1 = sp.vx >= 0 ? 1 : -1;
          this.hitEnemy(e, sp.damage, dir, false);
          if (sp.kind === 'crimson_orb') {
            this.playerSpells.splice(i, 1);
            break;
          }
        }
      }
    }
  }

  private updateToolPinsAndTraps(dt: number): void {
    const solids = this.getSolidObstacles(this.player.resonanceTimer > 0);
    for (let i = this.toolPins.length - 1; i >= 0; i--) {
      const pin = this.toolPins[i];
      pin.life -= dt;
      pin.x += pin.vx * dt;
      pin.y += pin.vy * dt;
      if (pin.life <= 0) {
        this.toolPins.splice(i, 1);
        continue;
      }

      if (this.economy.cocoon && this.economy.cocoon.active) {
        if (Math.hypot(pin.x - this.economy.cocoon.x, pin.y - this.economy.cocoon.y) <= 22) {
          this.handleRecoverCocoon();
          this.toolPins.splice(i, 1);
          continue;
        }
      }

      let hitWall = false;
      for (const s of solids) {
        if (circleIntersectsRect(pin.x, pin.y, 4, s.x, s.y, s.w, s.h)) {
          hitWall = true;
          this.spawnBurst(pin.x, pin.y, 5, '#cbd5e1', 110, -40);
          break;
        }
      }
      if (hitWall) {
        this.toolPins.splice(i, 1);
        continue;
      }

      for (const e of this.level.enemies) {
        if (e.aiState === 'dying' || e.aiState === 'entering') continue;
        if (circleIntersectsRect(pin.x, pin.y, 6, e.x, e.y, e.w, e.h)) {
          const dir: 1 | -1 = pin.vx >= 0 ? 1 : -1;
          if (!pin.fromTrap && isFrontalShieldBlock(e, pin.x - pin.vx * dt, false)) {
            soundSynth.playShieldClank();
            this.spawnBurst(pin.x, pin.y, 7, '#f2c96d', 150, -60);
          } else {
            this.hitEnemy(e, pin.damage, dir, false);
          }
          this.toolPins.splice(i, 1);
          break;
        }
      }
    }

    for (let i = this.stingTraps.length - 1; i >= 0; i--) {
      const trap = this.stingTraps[i];
      trap.timer -= dt;
      trap.armedTimer = Math.max(0, trap.armedTimer - dt);
      trap.spin += dt * 4.5;

      let detonate = trap.timer <= 0;
      if (!detonate && trap.armedTimer <= 0) {
        for (const e of this.level.enemies) {
          if (e.aiState === 'dying' || e.aiState === 'entering') continue;
          if (circleIntersectsRect(trap.x, trap.y, 26, e.x, e.y, e.w, e.h)) {
            detonate = true;
            break;
          }
        }
      }

      if (detonate) {
        soundSynth.playStingShardDetonate();
        this.spawnBurst(trap.x, trap.y, 18, '#f2a463', 240, -60);
        const dmg = Math.round(16 * (this.loadout.toolUpgradeOwned ? 1.15 : 1.0));
        for (let k = 0; k < 5; k++) {
          const ang = (k * Math.PI * 2) / 5 - Math.PI * 0.5;
          this.toolPins.push({
            id: this.nextDropId++,
            x: trap.x,
            y: trap.y,
            vx: Math.cos(ang) * 640,
            vy: Math.sin(ang) * 640,
            damage: dmg,
            life: 0.45,
            fromTrap: true,
          });
        }
        this.stingTraps.splice(i, 1);
      }
    }
  }

  private updateShardDrops(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const magnetR = this.charmMods.shardMagnetRadius;

    for (let i = this.shardDrops.length - 1; i >= 0; i--) {
      const s = this.shardDrops[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shardDrops.splice(i, 1);
        continue;
      }
      const dx = pcx - s.x;
      const dy = pcy - s.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 26) {
        this.sessionShards += s.value;
        this.stats.score += s.value;
        this.callbacks.onShardsCollected?.(s.value);
        this.callbacks.onShardsUpdated?.(this.sessionShards);
        soundSynth.playShardPickup();
        this.shardDrops.splice(i, 1);
        this.emitHud(true);
        continue;
      }

      if (dist < magnetR) {
        const pull = 580 + (1 - dist / magnetR) * 420;
        s.vx = approach(s.vx, (dx / dist) * pull, dt * 2400);
        s.vy = approach(s.vy, (dy / dist) * pull, dt * 2400);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
      } else {
        s.vy = Math.min(620, s.vy + 1100 * dt);
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx = approach(s.vx, 0, dt * 280);
        for (const plat of this.level.platforms) {
          if (plat.kind === 'hazard_bramble' || plat.spectral) continue;
          if (
            s.x >= plat.x &&
            s.x <= plat.x + plat.w &&
            s.y >= plat.y - 4 &&
            s.y - s.vy * dt <= plat.y + 8
          ) {
            s.y = plat.y - 4;
            s.vy = -s.vy * 0.32;
            if (Math.abs(s.vy) < 40) s.vy = 0;
          }
        }
      }
    }
  }

  private updateRosaryAndSilkOrbs(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const magnetR = this.charmMods.shardMagnetRadius;

    for (let i = this.rosaryDrops.length - 1; i >= 0; i--) {
      const r = this.rosaryDrops[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rosaryDrops.splice(i, 1);
        continue;
      }
      const dx = pcx - r.x;
      const dy = pcy - r.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 26) {
        this.economy = {
          ...this.economy,
          looseRosaries: this.economy.looseRosaries + r.value,
        };
        this.callbacks.onEconomyChange?.(this.economy);
        soundSynth.playRosaryClink();
        this.rosaryDrops.splice(i, 1);
        this.emitHud(true);
        continue;
      }

      if (dist < magnetR) {
        const pull = 560 + (1 - dist / magnetR) * 400;
        r.vx = approach(r.vx, (dx / dist) * pull, dt * 2300);
        r.vy = approach(r.vy, (dy / dist) * pull, dt * 2300);
        r.x += r.vx * dt;
        r.y += r.vy * dt;
      } else {
        r.vy = Math.min(620, r.vy + 1100 * dt);
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vx = approach(r.vx, 0, dt * 260);
        for (const plat of this.level.platforms) {
          if (plat.kind === 'hazard_bramble' || plat.spectral) continue;
          if (
            r.x >= plat.x &&
            r.x <= plat.x + plat.w &&
            r.y >= plat.y - 4 &&
            r.y - r.vy * dt <= plat.y + 8
          ) {
            r.y = plat.y - 4;
            r.vy = -r.vy * 0.38;
            if (Math.abs(r.vy) < 40) r.vy = 0;
          }
        }
      }
    }

    for (let i = this.silkOrbs.length - 1; i >= 0; i--) {
      const orb = this.silkOrbs[i];
      orb.life -= dt;
      if (orb.life <= 0) {
        this.silkOrbs.splice(i, 1);
        continue;
      }
      const dx = pcx - orb.x;
      const dy = pcy - orb.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      if (dist <= 24) {
        p.silk = Math.min(p.maxSilk, p.silk + orb.silkAmount);
        soundSynth.playBellChime(1.65, 0.35);
        this.spawnBurst(pcx, pcy, 5, '#fffbeb', 100, -40);
        this.silkOrbs.splice(i, 1);
        this.emitHud(true);
        continue;
      }
      const pull = 390;
      orb.vx = approach(orb.vx, (dx / dist) * pull, dt * 1150);
      orb.vy = approach(orb.vy, (dy / dist) * pull, dt * 1150);
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
    }
  }

  private handleRecoverCocoon(): void {
    const res = recoverCocoon(this.economy);
    if (res.recoveredRosaries > 0) {
      this.economy = res.next;
      this.callbacks.onEconomyChange?.(this.economy);
      this.player.silk = this.player.maxSilk;
      soundSynth.playBenchChord();
      this.collectNoticeTitle = 'Cocoon Reclaimed';
      this.collectNoticeSubtitle = `+${res.recoveredRosaries} Rosaries & Full Silk Restored`;
      this.collectNoticeTimer = 3.2;
      this.spawnBurst(this.player.x + this.player.w * 0.5, this.player.y, 24, '#fda4af', 220, -100);
      this.emitHud(true);
    }
  }

  private checkCollectiblesAndCocoon(): void {
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;

    if (this.mode === 'expedition' && this.economy.cocoon && this.economy.cocoon.active) {
      if (Math.hypot(pcx - this.economy.cocoon.x, pcy - this.economy.cocoon.y) <= 36) {
        this.handleRecoverCocoon();
      }
    }

    for (const node of this.level.collectibles) {
      if (node.collected) continue;
      if (Math.hypot(pcx - node.x, pcy - node.y) <= 36) {
        node.collected = true;
        if (node.kind === 'mask_shard') {
          const res = applyMaskShardPickup(this.economy, node.id);
          this.economy = res.next;
          this.applyCharmStatsToPlayer(false);
          if (res.upgradedMask) {
            p.masks = p.maxMasks;
          }
          soundSynth.playShardCollect();
          this.collectNoticeTitle = res.upgradedMask ? 'Mask Forged (+1 Max Mask)' : 'Mask Shard Found';
          this.collectNoticeSubtitle = res.upgradedMask
            ? 'Vessel integrity permanently increased!'
            : `Shard ${this.economy.maskShards}/4 toward next Mask`;
          this.collectNoticeTimer = 3.4;
          this.spawnBurst(node.x, node.y, 20, '#93c5fd', 200, -90);
        } else if (node.kind === 'spool_fragment') {
          const res = applySpoolFragmentPickup(this.economy, node.id);
          this.economy = res.next;
          this.applyCharmStatsToPlayer(false);
          if (res.upgradedSilk) {
            p.silk = p.maxSilk;
          }
          soundSynth.playShardCollect();
          this.collectNoticeTitle = res.upgradedSilk
            ? 'Silk Spool Expanded (+25 Max Silk)'
            : 'Silk Spool Fragment Found';
          this.collectNoticeSubtitle = res.upgradedSilk
            ? 'Spool capacity permanently increased!'
            : `Fragment ${this.economy.spoolFragments}/4 toward next Expansion`;
          this.collectNoticeTimer = 3.4;
          this.spawnBurst(node.x, node.y, 20, '#f2c96d', 200, -90);
        } else {
          this.economy = {
            ...this.economy,
            looseRosaries: this.economy.looseRosaries + node.amount,
            collectedNodes: this.economy.collectedNodes.includes(node.id)
              ? this.economy.collectedNodes
              : [...this.economy.collectedNodes, node.id],
          };
          soundSynth.playRosaryClink();
          this.collectNoticeTitle = 'Rosary Cache';
          this.collectNoticeSubtitle = `+${node.amount} Crimson Rosaries`;
          this.collectNoticeTimer = 2.6;
          this.spawnBurst(node.x, node.y, 16, '#fda4af', 180, -80);
        }
        this.callbacks.onEconomyChange?.(this.economy);
        this.emitHud(true);
      }
    }
  }

  private updatePantheonWaves(dt: number, skipPressed: boolean): void {
    if (this.mode !== 'pantheon' || this.pendingOutcome) return;
    const living = this.level.enemies.filter((e) => e.aiState !== 'dying');
    if (living.length > 0) return;

    if (!this.pantheonIntermissionActive) {
      if (this.waveIndex >= 3) {
        this.pendingOutcome = 'victory';
        this.victoryDelayTimer = 0.85;
        this.trauma = 0.85;
        soundSynth.playVictory();
        return;
      }

      // Enter 6-second Intermission Bench between bosses!
      this.pantheonIntermissionActive = true;
      this.pantheonIntermissionTimer = 6.0;
      const caps = applyBindingCaps({
        baseMaxMasks: 5 + this.charmMods.extraMaxMasks + this.economy.permanentBonusMasks,
        baseMaxSilk: 100 + this.economy.permanentBonusSilk,
        bindings: this.pantheonBindings,
      });
      this.player.masks = caps.maxMasks;
      this.player.bonusMasks = this.charmMods.bonusDewMasks;
      this.player.silk = caps.maxSilk;
      const refilled = replenishToolsAtBench(this.loadout, Math.max(40, this.sessionShards));
      this.loadout = refilled.nextLoadout;
      this.callbacks.onLoadoutChange?.(this.loadout);
      this.waveLabel = `Intermission Bench · Stage ${this.waveIndex + 1}/3 Next`;
      soundSynth.playIntermissionBench();
      this.spawnBurst(this.player.x + this.player.w * 0.5, this.player.y + 12, 22, '#f2c96d', 180, -80);
      this.emitHud(true);
      return;
    }

    this.pantheonIntermissionTimer -= dt;
    if (skipPressed) {
      this.pantheonIntermissionTimer = 0;
    }
    if (this.pantheonIntermissionTimer > 0) return;

    this.pantheonIntermissionActive = false;
    this.pantheonBossDamageTaken = 0;
    this.waveIndex += 1;
    const nextStage = PANTHEON_BOSS_SEQUENCE[this.waveIndex - 1];
    this.waveLabel = `Stage ${this.waveIndex}/3 · ${nextStage.title}`;

    if (nextStage.archetype === 'scarlet_cantor') {
      this.level.enemies.push(createScarletCantorBossEnemy(880, 428, 60, 1180));
      soundSynth.playStagger();
      this.spawnBurst(880, 460, 28, '#ff6b52', 260, -120);
    } else if (nextStage.archetype === 'lady_hornet') {
      this.level.enemies.push(createLadyHornetBossEnemy(910, 452, 60, 1180));
      soundSynth.playHornetCue('lunge');
      this.spawnBurst(910, 470, 28, '#f43f5e', 270, -130);
    }
    this.showBossBanner(nextStage.title, nextStage.subtitle, 3.0);
    this.emitHud(true);
  }

  private checkShrines(benchJustPressed: boolean): void {
    const p = this.player;
    let close = false;
    for (const s of this.level.shrines) {
      if (Math.abs(p.x - s.x) < 66 && Math.abs(p.y + p.h - s.y) < 72) {
        close = true;
        if (!s.activated) {
          s.activated = true;
          p.masks = p.maxMasks;
          p.bonusMasks = this.charmMods.bonusDewMasks;
          p.silk = p.maxSilk;
          p.checkpointX = s.x - 10;
          p.checkpointY = s.y - p.h - 2;
          const ref = replenishToolsAtBench(this.loadout, this.sessionShards);
          if (ref.chargesRestored > 0) {
            this.loadout = ref.nextLoadout;
            this.sessionShards = ref.remainingShards;
            this.callbacks.onLoadoutChange?.(this.loadout);
            this.callbacks.onShardsUpdated?.(this.sessionShards);
          }
          this.stats.score += 100;
          soundSynth.playBenchChord();
          this.spawnBurst(s.x, s.y - 28, 22, '#f2c96d', 180, -80);
          this.emitHud(true);
        } else if (benchJustPressed) {
          p.masks = p.maxMasks;
          p.bonusMasks = this.charmMods.bonusDewMasks;
          p.silk = p.maxSilk;
          p.checkpointX = s.x - 10;
          p.checkpointY = s.y - p.h - 2;
          const ref = replenishToolsAtBench(this.loadout, this.sessionShards);
          if (ref.chargesRestored > 0) {
            this.loadout = ref.nextLoadout;
            this.sessionShards = ref.remainingShards;
            this.callbacks.onLoadoutChange?.(this.loadout);
            this.callbacks.onShardsUpdated?.(this.sessionShards);
          }
          soundSynth.playBenchChord();
          this.spawnBurst(s.x, s.y - 26, 20, '#f2c96d', 150, -90);
          this.callbacks.onBenchRest?.();
          this.emitHud(true);
        }
      }
    }
    this.nearBench = close;
  }

  private getGroundedSurfaceKind(): 'stone' | 'moss' {
    const p = this.player;
    const footX = p.x + p.w * 0.5;
    const footY = p.y + p.h + 4;
    for (const plat of this.level.platforms) {
      if (plat.kind === 'moss' && footX >= plat.x && footX <= plat.x + plat.w && Math.abs(footY - plat.y) < 16) {
        return 'moss';
      }
    }
    return 'stone';
  }

  private updateDynamicAudioState(): void {
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;

    // 1. Proximity hum to nearest hanging lantern
    const lanternSpots =
      this.mode !== 'expedition'
        ? [180, 420, 820, 1060].map((x) => ({ x: x + 12, y: 460 }))
        : [
            { x: 267, y: 460 },
            { x: 654, y: 460 },
            { x: 924, y: 440 },
            { x: 1487, y: 400 },
            { x: 2022, y: 400 },
            { x: 2940, y: 410 },
            { x: 3077, y: 460 },
            { x: 4027, y: 460 },
          ];
    let minLanternDist = Infinity;
    for (const l of lanternSpots) {
      const d = Math.hypot(pcx - l.x, pcy - l.y);
      if (d < minLanternDist) minLanternDist = d;
    }
    const humStrength = minLanternDist < 220 ? clamp(1 - minLanternDist / 220, 0, 1) : 0;
    soundSynth.updateLanternHum(humStrength);

    const biome: 'mossy_grotto' | 'whispering_foundry' | 'weeping_aqueducts' | 'pale_citadel' =
      this.mode === 'crimson_spire' || p.x >= 4150
        ? 'pale_citadel'
        : p.x >= 2800
          ? 'weeping_aqueducts'
          : p.x >= 1340
            ? 'whispering_foundry'
            : 'mossy_grotto';
    soundSynth.setBiome(biome);
    soundSynth.setBenchResting(this.nearBench);

    // 2. Dynamic music intensity (Boss > Active Combat > Exploration)
    const activeBoss = this.getActiveBossForHud();
    const bossEngaged = Boolean(
      activeBoss &&
        (activeBoss.archetype === 'lady_hornet'
          ? this.mode === 'crimson_spire' || this.mode === 'pantheon' || this.room6BossTriggered
          : this.bossTriggered)
    );
    if (bossEngaged && activeBoss) {
      soundSynth.setMusicState({
        intensity: 'boss',
        paused: this.phase !== 'playing',
        bossPhase2: activeBoss.phase === 2,
      });
      return;
    }

    let nearbyCombat = false;
    for (const e of this.level.enemies) {
      if (e.aiState === 'dying') continue;
      if (Math.hypot(e.x + e.w * 0.5 - pcx, e.y + e.h * 0.5 - pcy) < 340) {
        nearbyCombat = true;
        break;
      }
    }
    soundSynth.setMusicState({
      intensity: nearbyCombat ? 'combat' : 'exploration',
      paused: this.phase !== 'playing',
      bossPhase2: false,
    });
  }

  private checkNpcProximity(interactUpPressed: boolean): void {
    if (this.mode !== 'expedition') {
      this.npcLine = '';
      this.nearMerchant = false;
      this.nearDreamStatue = false;
      return;
    }
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pfoot = p.y + p.h;

    const atMerchant =
      Math.abs(pcx - HUB_LANDMARKS.merchantX) < 62 && Math.abs(pfoot - HUB_LANDMARKS.merchantY) < 68;
    const atDreamStatue =
      Math.abs(pcx - HUB_LANDMARKS.dreamStatueX) < 62 && Math.abs(pfoot - HUB_LANDMARKS.dreamStatueY) < 68;
    this.nearMerchant = atMerchant;
    this.nearDreamStatue = atDreamStatue;

    if (interactUpPressed) {
      if (atMerchant) {
        this.callbacks.onOpenMerchant?.();
      } else if (atDreamStatue) {
        this.callbacks.onOpenPantheon?.();
      }
    }

    if (atMerchant) {
      this.npcLine = 'Mender Grindle: "Rosaries jingle sweet, pale traveler! Care to browse shards and tools?"';
      this.activeNpcAnchor = {
        id: 'merchant',
        speaker: 'Mender Grindle',
        text: 'Rosaries jingle sweet, pale traveler! Care to browse shards and tools?',
        worldX: HUB_LANDMARKS.merchantX,
        worldY: HUB_LANDMARKS.merchantY - 82,
      };
    } else if (atDreamStatue) {
      this.npcLine = 'Godhome Resonator: Ascend the Pantheon of Thorn & Silk with optional Bindings.';
      this.activeNpcAnchor = {
        id: 'dream_statue',
        speaker: 'Godhome Resonator',
        text: 'Ascend the Pantheon of Thorn & Silk with optional Bindings.',
        worldX: HUB_LANDMARKS.dreamStatueX,
        worldY: HUB_LANDMARKS.dreamStatueY - 96,
      };
    } else if (Math.abs(p.x - 304) < 95 && Math.abs(pfoot - 520) < 70) {
      this.npcLine = 'The bells sleep heavier each season… Speak your wake-word when the silk grows thin.';
      this.activeNpcAnchor = {
        id: 'pilgrim',
        speaker: 'Elder Pilgrim',
        text: 'The bells sleep heavier each season… Speak your wake-word when the silk grows thin.',
        worldX: 304,
        worldY: 432,
      };
    } else if (Math.abs(p.x - 2760) < 88 && Math.abs(pfoot - 470) < 65) {
      this.npcLine = 'A quiet iron bench. Sit a moment to mend your masks and bind your charms.';
      this.activeNpcAnchor = {
        id: 'bench',
        speaker: 'Sanctuary Bench',
        text: 'A quiet iron bench. Sit a moment to mend your masks and bind your charms.',
        worldX: 2760,
        worldY: 404,
      };
    } else {
      this.npcLine = '';
      this.activeNpcAnchor = null;
    }
  }

  private checkRelics(): void {
    const p = this.player;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    for (const r of this.level.relics) {
      if (r.collected) continue;
      if (Math.hypot(pcx - r.x, pcy - r.y) <= 44) {
        r.collected = true;
        this.discoveredRelicIds.add(r.id);
        this.stats.score += 125;
        soundSynth.playBellChime(1.4);
        this.spawnBurst(r.x, r.y, 20, '#f2c96d', 175, -70);
        const entry = getCodexEntryById(r.id);
        if (entry) {
          this.codexNoticeTitle = entry.name;
          this.codexNoticeTimer = 3.2;
        }
        this.callbacks.onRelicFound?.(r.id);
        this.emitHud(true);
      }
    }
  }

  private updateCloakNodes(dt: number): void {
    const p = this.player;
    const anchorX = p.x + p.w * 0.5 - p.facing * 4;
    const anchorY = p.y + 15;
    this.cloakNodes[0].x = anchorX;
    this.cloakNodes[0].y = anchorY;

    const maxSegDist = 5.8;
    for (let i = 1; i < this.cloakNodes.length; i++) {
      const prev = this.cloakNodes[i - 1];
      const curr = this.cloakNodes[i];
      const wave = Math.sin(this.timeElapsed * 5.6 + i * 0.9) * (1.1 + i * 0.28);
      const targetX = prev.x - p.facing * 4.4 - clamp(p.vx * 0.009, -6, 6) + wave * 0.4;
      const targetY = prev.y + 3.4 + (p.vy < -60 ? 1.5 : 0) + wave * 0.25;
      const followRate = Math.min(1, dt * (22 - i * 1.1));
      curr.x += (targetX - curr.x) * followRate;
      curr.y += (targetY - curr.y) * followRate;

      // Rigid max-link distance constraint keeps cape natural even during 780px/s dashes
      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxSegDist) {
        const s = maxSegDist / dist;
        curr.x = prev.x + dx * s;
        curr.y = prev.y + dy * s;
      }
    }
  }

  private updateCamera(dt: number): void {
    const scale = this.viewHeight / VIRTUAL_HEIGHT;
    const virtualW = this.viewWidth / scale;
    const p = this.player;

    const targetX = p.x + p.w * 0.5 + p.facing * 85 - virtualW * 0.45;
    const targetY = p.y + p.h * 0.5 - VIRTUAL_HEIGHT * 0.54;

    const minCamX =
      this.mode === 'expedition'
        ? this.room6BossTriggered
          ? 4180
          : this.bossArenaLocked
            ? 2980
            : 0
        : 0;
    const maxCamX = Math.max(minCamX, this.level.width - virtualW);

    this.camX += (clamp(targetX, minCamX, maxCamX) - this.camX) * Math.min(1, dt * 6.5);
    this.camY += (clamp(targetY, -140, 80) - this.camY) * Math.min(1, dt * 5.5);
  }

  private snapCamera(): void {
    const scale = this.viewHeight / VIRTUAL_HEIGHT;
    const virtualW = this.viewWidth / scale;
    const p = this.player;
    const minCamX =
      this.mode === 'expedition'
        ? this.room6BossTriggered
          ? 4180
          : this.bossArenaLocked
            ? 2980
            : 0
        : 0;
    const maxCamX = Math.max(minCamX, this.level.width - virtualW);
    this.camX = clamp(p.x - virtualW * 0.35, minCamX, maxCamX);
    this.camY = clamp(p.y - VIRTUAL_HEIGHT * 0.56, -140, 80);
  }

  private getActiveBossForHud(): Enemy | undefined {
    const hornet = this.level.enemies.find((e) => e.archetype === 'lady_hornet' && e.hp > 0);
    if (hornet && (this.mode === 'crimson_spire' || this.room6BossTriggered || this.player.x >= 4180)) {
      return hornet;
    }
    return this.level.enemies.find((e) => isBossArchetype(e.archetype) && e.hp > 0);
  }

  private finishRun(outcome: Exclude<GameOutcome, null>): void {
    const boss = this.getActiveBossForHud();
    const bossHpPct = boss ? Math.round((boss.hp / boss.maxHp) * 100) : 0;
    const finalScore =
      outcome === 'victory'
        ? computeVictoryScore(this.stats, this.player.masks + this.player.bonusMasks)
        : this.stats.score;

    const finalStats: RunStats = {
      ...this.stats,
      score: finalScore,
      bestScore: Math.max(this.stats.bestScore, finalScore),
      bossHpPct,
      deaths: this.sessionDeaths + (outcome === 'defeat' ? 1 : 0),
      equippedCharmIds: [...this.equippedCharms],
      pantheonTimeMs: this.mode === 'pantheon' ? Math.round(this.pantheonElapsedMs) : undefined,
      pantheonBindings: this.mode === 'pantheon' ? [...this.pantheonBindings] : undefined,
      pantheonRadiantBosses: this.mode === 'pantheon' ? [...this.pantheonRadiantBosses] : undefined,
    };
    this.stats = finalStats;
    this.phase = 'gameover';
    if (outcome === 'victory') {
      this.callbacks.onModeCleared?.(this.mode);
      if (this.mode === 'pantheon') {
        this.callbacks.onPantheonClear?.(
          Math.round(this.pantheonElapsedMs),
          [...this.pantheonBindings],
          [...this.pantheonRadiantBosses]
        );
      }
    }
    this.callbacks.onGameEnd(outcome, finalStats);
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speed: number,
    biasVy: number
  ): void {
    for (let i = 0; i < count; i++) {
      const part = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      part.active = true;
      part.x = x;
      part.y = y;
      part.vx = Math.cos(ang) * spd;
      part.vy = Math.sin(ang) * spd + biasVy;
      part.maxLife = 0.25 + Math.random() * 0.35;
      part.life = part.maxLife;
      part.size = 2 + Math.random() * 3.5;
      part.color = color;
      part.gravity = 380;
    }
  }

  private spawnDirectionalBurst(
    x: number,
    y: number,
    dir: 1 | -1,
    count: number,
    color: string,
    speed: number
  ): void {
    const baseAngle = dir === 1 ? -0.18 : Math.PI + 0.18;
    for (let i = 0; i < count; i++) {
      const part = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const ang = baseAngle + (Math.random() - 0.5) * 0.95;
      const spd = speed * (0.45 + Math.random() * 0.75);
      part.active = true;
      part.x = x;
      part.y = y;
      part.vx = Math.cos(ang) * spd;
      part.vy = Math.sin(ang) * spd - 35;
      part.maxLife = 0.22 + Math.random() * 0.28;
      part.life = part.maxLife;
      part.size = 2 + Math.random() * 3.2;
      part.color = color;
      part.gravity = 420;
    }
  }

  private emitSilkTrailNode(): void {
    const p = this.player;
    this.silkTrail.push({
      x: p.x + p.w * 0.5,
      y: p.y + p.h * 0.48,
      life: 0.24,
      maxLife: 0.24,
    });
    if (this.silkTrail.length > 20) {
      this.silkTrail.shift();
    }
  }

  private updateSilkTrail(dt: number): void {
    for (let i = this.silkTrail.length - 1; i >= 0; i--) {
      this.silkTrail[i].life -= dt;
      if (this.silkTrail[i].life <= 0) {
        this.silkTrail.splice(i, 1);
      }
    }
  }

  private spawnAfterimage(color: string): void {
    const img = this.afterimages[this.afterimageCursor];
    this.afterimageCursor = (this.afterimageCursor + 1) % MAX_AFTERIMAGES;
    img.active = true;
    img.x = this.player.x;
    img.y = this.player.y;
    img.facing = this.player.facing;
    img.alpha = 0.45;
    img.color = color;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
    }
  }

  private updateAfterimages(dt: number): void {
    for (let i = 0; i < MAX_AFTERIMAGES; i++) {
      const img = this.afterimages[i];
      if (!img.active) continue;
      img.alpha -= dt * 2.6;
      if (img.alpha <= 0) img.active = false;
    }
  }

  private updateAmbientMotes(dt: number): void {
    for (const m of this.ambientMotes) {
      m.y -= m.speed * dt;
      m.x += Math.sin(this.timeElapsed * 0.9 + m.phase) * 8 * dt;
      if (m.y < -90) {
        m.y = 700;
      }
    }
    for (const fg of this.fgDustMotes) {
      fg.x += (fg.vx + Math.sin(this.timeElapsed * 0.7 + fg.phase) * 0.006) * dt;
      fg.y += fg.vy * dt;
      if (fg.y < -0.04) fg.y = 1.04;
      if (fg.x < -0.04) fg.x = 1.04;
      if (fg.x > 1.04) fg.x = -0.04;
    }
  }

  private emitHud(force: boolean): void {
    const p = this.player;
    const boss = this.getActiveBossForHud();
    const isBossVisible = Boolean(
      boss &&
        (boss.archetype === 'lady_hornet'
          ? this.mode === 'crimson_spire' || this.mode === 'pantheon' || this.room6BossTriggered
          : this.mode === 'pantheon' || this.bossTriggered)
    );
    const toolMaxCharges = getAllToolMaxCharges(this.loadout.toolUpgradeOwned);
    const miniMap: MiniMapState | null =
      this.economy.hasCompass && this.mode === 'expedition'
        ? {
            playerX: p.x + p.w * 0.5,
            playerY: p.y + p.h * 0.5,
            worldWidth: this.level.width,
            worldHeight: this.level.height,
            currentRoomId: 'room_1',
            currentBiome: 'mossy_grotto',
            discoveredRooms: ['room_1'],
            visitedZones: this.economy.visitedZones,
            benches: this.level.shrines.map((s) => ({
              x: s.x,
              y: s.y,
              activated: s.activated,
            })),
            portals: [],
            merchant: { x: HUB_LANDMARKS.merchantX, y: HUB_LANDMARKS.merchantY },
            dreamStatue: { x: HUB_LANDMARKS.dreamStatueX, y: HUB_LANDMARKS.dreamStatueY },
            cocoon:
              this.economy.cocoon && this.economy.cocoon.active
                ? { x: this.economy.cocoon.x, y: this.economy.cocoon.y }
                : null,
            wishMarkers: [],
          }
        : null;

    const box = this.getCanvasContentRect();
    const cssScale = box.height / VIRTUAL_HEIGHT;
    const projectedSpeech: NpcSpeechBubble | null = this.activeNpcAnchor
      ? {
          id: this.activeNpcAnchor.id,
          speaker: this.activeNpcAnchor.speaker,
          text: this.activeNpcAnchor.text,
          screenX: clamp(
            box.left + (this.activeNpcAnchor.worldX - this.camX) * cssScale,
            box.left + 150,
            box.left + Math.max(150, box.width - 150)
          ),
          screenY: clamp(
            box.top + (this.activeNpcAnchor.worldY - this.camY) * cssScale,
            box.top + 110,
            box.top + Math.max(110, box.height - 180)
          ),
        }
      : null;
    this.npcSpeech = projectedSpeech;

    const snap: HudSnapshot = {
      masks: p.masks,
      maxMasks: p.maxMasks,
      bonusMasks: p.bonusMasks,
      silk: Math.round(p.silk),
      maxSilk: p.maxSilk,
      silkGhost: Math.round(p.silkGhost),
      shards: this.sessionShards,
      looseRosaries: this.economy.looseRosaries,
      rosaryNecklaces: this.economy.rosaryNecklaces,
      activeCrest: this.loadout.equippedCrest,
      equippedTools: [...this.loadout.equippedTools] as [ToolId | null, ToolId | null],
      toolCharges: { ...this.loadout.toolCharges },
      toolMaxCharges,
      activeToolSlot: this.loadout.activeToolSlot,
      fleaBrewTimeLeft: Math.ceil(p.fleaBrewTimer),
      resonanceActive: p.resonanceTimer > 0,
      resonanceTimeLeft: Math.ceil(p.resonanceTimer),
      resonanceCooldownLeft: Math.ceil(p.resonanceCooldown),
      score: this.stats.score,
      zoneName:
        this.mode === 'expedition'
          ? getZoneName(p.x)
          : this.mode === 'crimson_spire'
            ? 'Crimson Spire Arena'
            : this.mode === 'pantheon'
              ? 'Godhome Pantheon'
              : 'Sanctum Trial',
      biome: 'mossy_grotto',
      roomId: 'room_1',
      mode: this.mode,
      waveLabel: this.waveLabel,
      nearBench: this.nearBench,
      nearMerchant: this.nearMerchant,
      nearDreamStatue: this.nearDreamStatue,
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
      pantheonActive: this.mode === 'pantheon',
      pantheonElapsedMs: Math.round(this.pantheonElapsedMs),
      pantheonIntermissionLeft: this.pantheonIntermissionActive
        ? Math.max(0, Math.ceil(this.pantheonIntermissionTimer))
        : 0,
      pantheonBindings: [...this.pantheonBindings],
      npcLine: this.npcLine,
      npcSpeech: projectedSpeech,
      silkComboHits: this.silkComboHits,
      maxSilkCombo: this.maxSilkCombo,
      elapsedSeconds: this.stats.elapsedSeconds,
      silkFlowMult: computeSilkFlowMultiplier(this.silkComboHits),
      silkComboTimerPct: clamp(this.silkComboTimer / SILK_COMBO_TIMEOUT, 0, 1),
      isSteelSoul: this.isSteelSoul,
      loreBannerTitle: this.loreBannerTitle,
      loreBannerLines: [...this.loreBannerLines],
      loreBannerTimer: this.loreBannerTimer > 0 ? 1 : 0,
      collectNoticeTitle: this.collectNoticeTitle,
      collectNoticeSubtitle: this.collectNoticeSubtitle,
      collectNoticeTimer: this.collectNoticeTimer > 0 ? 1 : 0,
      bossActive: isBossVisible,
      bossName: boss?.name ?? 'The Hollow Warden',
      bossHp: boss ? Math.round(boss.hp) : 0,
      bossMaxHp: boss ? boss.maxHp : 420,
      bossBannerTitle: this.bossBannerTitle,
      bossBannerSubtitle: this.bossBannerSubtitle,
      bossBannerTimer: this.bossBannerTimer > 0 ? 1 : 0,
      lastTranscript: this.lastTranscript,
      wakeWordBannerTimer: this.wakeBannerTimer > 0 ? 1 : 0,
      codexNoticeTitle: this.codexNoticeTitle,
      codexNoticeTimer: this.codexNoticeTimer > 0 ? 1 : 0,
      hasCompass: this.economy.hasCompass,
      miniMap,
      gamepadConnected: this.gamepadConnected,
    };

    const sig = [
      snap.masks,
      snap.maxMasks,
      snap.bonusMasks,
      snap.silk,
      snap.silkGhost,
      snap.shards,
      snap.looseRosaries,
      snap.rosaryNecklaces,
      snap.activeCrest,
      snap.equippedTools.join(','),
      snap.toolCharges.straight_pins,
      snap.toolCharges.sting_shard,
      snap.toolCharges.flea_brew,
      snap.activeToolSlot,
      snap.fleaBrewTimeLeft,
      snap.resonanceActive,
      snap.resonanceTimeLeft,
      snap.resonanceCooldownLeft > 0 ? 1 : 0,
      snap.score,
      snap.zoneName,
      snap.mode,
      snap.waveLabel,
      snap.nearBench,
      snap.nearMerchant,
      snap.nearDreamStatue,
      snap.pantheonIntermissionLeft,
      Math.floor(snap.pantheonElapsedMs / 100),
      snap.loreBannerTimer,
      snap.loreBannerTitle,
      snap.collectNoticeTimer,
      snap.collectNoticeTitle,
      snap.npcLine,
      projectedSpeech ? `${Math.round(projectedSpeech.screenX / 4)},${Math.round(projectedSpeech.screenY / 4)}` : '',
      snap.silkComboHits,
      snap.maxSilkCombo,
      Math.floor(snap.elapsedSeconds),
      Math.round(snap.silkComboTimerPct * 20),
      snap.isSteelSoul ? 1 : 0,
      snap.bossActive,
      snap.bossName,
      snap.bossHp,
      snap.bossBannerTimer,
      snap.bossBannerTitle,
      snap.wakeWordBannerTimer,
      snap.codexNoticeTimer,
      snap.codexNoticeTitle,
      snap.lastTranscript,
      snap.hasCompass ? Math.round(p.x / 40) : 0,
      snap.gamepadConnected,
    ].join('|');

    if (force || sig !== this.lastHudSignature) {
      this.lastHudSignature = sig;
      this.callbacks.onHudUpdate(snap);
    }
  }

  // ==================== RENDERING ====================
  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Clear deep obsidian indigo cavern sky
    ctx.fillStyle = '#080a10';
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    const scale = this.viewHeight / VIRTUAL_HEIGHT;
    const shakePow = this.trauma * this.trauma;
    const shakeX = (Math.random() * 2 - 1) * 14 * shakePow;
    const shakeY = (Math.random() * 2 - 1) * 11 * shakePow;

    // 1. Parallax Backdrop Image (1:1 offscreen blit, alternating mirror to eliminate tile seams)
    if (this.bgCacheCanvas) {
      const drawW = this.bgCacheCanvas.width;
      const drawH = this.bgCacheCanvas.height;
      const scrollPx = this.camX * 0.18 * scale;
      const firstTile = Math.floor(scrollPx / drawW) - 1;
      const lastTile = Math.ceil((scrollPx + this.viewWidth) / drawW) + 1;
      for (let tileIdx = firstTile; tileIdx <= lastTile; tileIdx++) {
        const drawX = Math.round(tileIdx * drawW - scrollPx);
        if (Math.abs(tileIdx) % 2 === 1) {
          ctx.save();
          ctx.translate(drawX + drawW, 0);
          ctx.scale(-1, 1);
          ctx.drawImage(this.bgCacheCanvas, 0, 0, drawW, drawH);
          ctx.restore();
        } else {
          ctx.drawImage(this.bgCacheCanvas, drawX, 0, drawW, drawH);
        }
      }
    }

    // Subtle Zone atmospheric color wash differentiating the cathedral chambers
    if (this.mode === 'crimson_spire' || this.player.x >= 4180) {
      ctx.fillStyle = 'rgba(196, 52, 62, 0.08)';
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    } else if (this.player.x >= 2920) {
      ctx.fillStyle = 'rgba(214, 146, 56, 0.065)';
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    } else if (this.player.x >= 1340) {
      ctx.fillStyle = 'rgba(116, 102, 184, 0.055)';
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    }

    // Subtle resonance tint wash over world when Wake Word is active
    if (this.player.resonanceTimer > 0) {
      ctx.fillStyle = 'rgba(242, 201, 109, 0.055)';
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    }

    // 1b. Distant atmospheric slate-blue fogged arches
    renderFarAtmosphericArches(ctx, this.camX, this.viewWidth, this.viewHeight);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-this.camX + shakeX, -this.camY + shakeY);

    // Collect light sources & actor positions once per frame for additive bloom, rim lights & foliage bending
    this.collectFrameLightsAndActors();

    // 2. Midground Gothic Ribs, Light Shafts & Hanging Silk Banners
    this.renderMidgroundArchitecture(ctx);

    const resActive = this.player.resonanceTimer > 0;
    // 3. World Storytelling Props (Lanterns & Pale Bramble Clusters)
    this.renderWorldProps(ctx, resActive);

    // 4. Platforms, Destructible Surfaces, Lever Gates & Spectral Silk Bridges
    for (const plat of this.level.platforms) {
      this.renderPlatform(ctx, plat, resActive);
    }
    for (const d of this.level.destructibles) {
      renderDestructibleArt(ctx, d, this.timeElapsed);
    }
    for (const lg of this.level.leverGates) {
      renderLeverGateArt(ctx, lg);
    }
    for (const door of this.level.resonanceDoors) {
      renderResonanceDoorArt(ctx, door, this.timeElapsed);
    }

    // 4b. Sealed golden gate between Room 5 and Room 6 while Hollow Warden lives
    if (this.mode === 'expedition' && !this.room6GateUnlocked) {
      ctx.save();
      const pulse = 0.5 + Math.sin(this.timeElapsed * 4.5) * 0.25;
      ctx.strokeStyle = `rgba(242, 201, 109, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(4160, 140);
      ctx.lineTo(4160, 520);
      ctx.stroke();
      ctx.fillStyle = `rgba(242, 201, 109, ${pulse * 0.16})`;
      ctx.fillRect(4150, 140, 20, 380);
      ctx.restore();
    }

    // 5. Shrines, Lore Tablets, Choir Anchor Bells, Grapple Rings, Collectibles & Death Cocoon
    this.renderShrines(ctx);
    for (const tab of this.level.loreTablets) {
      renderLoreTabletArt(ctx, this.artCache, tab, this.timeElapsed);
    }
    this.renderBells(ctx, resActive);
    for (const w of this.bellSoundwaves) {
      renderBellSoundwaveArt(ctx, w);
    }
    for (const ring of this.level.grappleRings) {
      renderGrappleRingArt(ctx, this.artCache, ring, this.timeElapsed);
    }
    for (const node of this.level.collectibles) {
      renderCollectibleNodeArt(ctx, this.artCache, node, this.timeElapsed);
    }
    if (this.mode === 'expedition' && this.economy.cocoon && this.economy.cocoon.active) {
      renderDeathCocoonArt(ctx, this.artCache, this.economy.cocoon, this.timeElapsed);
    }
    this.renderRelics(ctx, resActive);

    // 6. Afterimages, Moving Hazards & Enemies + Boss Arena Hazards
    this.renderAfterimages(ctx);
    for (const haz of this.level.movingHazards) {
      renderMovingHazardArt(ctx, haz, this.timeElapsed);
    }
    renderThreadStormArt(ctx, this.threadStorm, this.timeElapsed);
    for (const e of this.level.enemies) {
      this.renderEnemy(ctx, e);
    }
    renderThrownNeedleArt(ctx, this.thrownNeedle);
    renderFallingStalactitesArt(ctx, this.stalactites, this.timeElapsed);

    // 7. Player (Lyra), Silk Ribbon Trail, Needle Slash Arc & Harpoon Line
    if (this.phase !== 'title') {
      this.renderHarpoonLine(ctx);
      renderSilkRibbonTrailArt(ctx, this.silkTrail);
      this.renderPlayer(ctx);
      this.renderSlashArc(ctx);
      for (const flash of this.parryFlashes) {
        renderParryFlashArt(ctx, flash);
      }
      this.renderWakeShockwave(ctx);
    }

    // 8. Shards, Rosaries, Silk Orbs, Tools, Player Spells, Projectiles, Particles, Motes & Additive Bloom Pass
    for (const s of this.shardDrops) {
      renderShardArt(ctx, s, this.timeElapsed);
    }
    for (const r of this.rosaryDrops) {
      renderRosaryDropArt(ctx, r, this.timeElapsed);
    }
    for (const orb of this.silkOrbs) {
      renderSilkOrbDropArt(ctx, orb, this.timeElapsed);
    }
    for (const trap of this.stingTraps) {
      renderStingShardTrapArt(ctx, trap, this.timeElapsed);
    }
    for (const pin of this.toolPins) {
      renderToolPinArt(ctx, pin);
    }
    for (const sp of this.playerSpells) {
      renderPlayerSpellArt(ctx, sp, this.timeElapsed);
    }
    this.renderProjectiles(ctx);
    this.renderParticles(ctx);
    this.renderAmbientMotes(ctx);
    renderAdditiveLightingArt(ctx, this.artCache, this.frameLights, this.camX);

    ctx.restore();

    // 8b. Perpetual diagonal rain in Zone 2 (Suspended Choir Nave)
    if (this.mode === 'expedition') {
      renderRainArt(ctx, this.camX, this.timeElapsed, this.viewWidth, this.viewHeight);
    }

    // 9. Foreground Parallax Silhouettes, Drifting Dust Motes & Dark Radial Vignette
    this.renderForegroundAtmosphere(ctx, scale);

    const frameVig = ctx.createRadialGradient(
      this.viewWidth * 0.5,
      this.viewHeight * 0.5,
      this.viewHeight * 0.42,
      this.viewWidth * 0.5,
      this.viewHeight * 0.5,
      Math.hypot(this.viewWidth * 0.54, this.viewHeight * 0.54)
    );
    frameVig.addColorStop(0, 'rgba(5, 7, 13, 0)');
    frameVig.addColorStop(0.72, 'rgba(5, 7, 13, 0.16)');
    frameVig.addColorStop(1, 'rgba(5, 7, 13, 0.48)');
    ctx.fillStyle = frameVig;
    ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);

    // 10. Low-HP peripheral crimson vignette (never over central playfield)
    if (this.phase === 'playing' && this.player.masks === 1) {
      const grad = ctx.createRadialGradient(
        this.viewWidth * 0.5,
        this.viewHeight * 0.5,
        this.viewHeight * 0.34,
        this.viewWidth * 0.5,
        this.viewHeight * 0.5,
        this.viewWidth * 0.65
      );
      grad.addColorStop(0, 'rgba(184, 59, 59, 0)');
      grad.addColorStop(1, 'rgba(140, 22, 28, 0.38)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    }

    // 11. Subtle mouse aim crosshair in playing mode
    if (this.phase === 'playing' && this.pointerAimActive) {
      this.renderAimReticle(ctx);
    }

    ctx.restore();
  }

  private collectFrameLightsAndActors(): void {
    const lights = this.frameLights;
    const actors = this.frameActors;
    lights.length = 0;
    actors.length = 0;

    const resActive = this.player.resonanceTimer > 0;
    const viewMinX = this.camX - 240;
    const viewMaxX = this.camX + 1850;

    // Actors that brush & part nearby brambles / grass blades
    if (this.phase !== 'title') {
      actors.push({
        x: this.player.x + this.player.w * 0.5,
        y: this.player.y + this.player.h * 0.85,
        vx: this.player.vx,
        radius: 26,
      });
    }
    if (this.mode === 'expedition' && 304 >= viewMinX && 304 <= viewMaxX) {
      actors.push({ x: 304, y: 510, vx: 0, radius: 18 });
    }
    for (const e of this.level.enemies) {
      if (e.aiState === 'dying') continue;
      if (e.x + e.w < viewMinX || e.x > viewMaxX) continue;
      actors.push({
        x: e.x + e.w * 0.5,
        y: e.y + e.h * 0.85,
        vx: e.vx,
        radius: Math.max(20, e.w * 0.45),
      });
    }

    // World hanging lanterns (matching art.ts coordinates)
    const lanternSpots =
      this.mode !== 'expedition'
        ? [
            { x: 180, y: 520 },
            { x: 420, y: 520 },
            { x: 820, y: 520 },
            { x: 1060, y: 520 },
          ]
        : [
            { x: 255, y: 520 },
            { x: 642, y: 520 },
            { x: 912, y: 500 },
            { x: 1475, y: 460 },
            { x: 2010, y: 460 },
            { x: 2928, y: 470 },
            { x: 3065, y: 520 },
            { x: 4015, y: 520 },
          ];
    for (const s of lanternSpots) {
      if (s.x < viewMinX || s.x > viewMaxX) continue;
      const flicker = 0.92 + Math.sin(this.timeElapsed * 5.2 + s.x) * 0.08;
      lights.push({
        x: s.x + 12,
        y: s.y - 60,
        radius: 175 * flicker,
        key: resActive ? 'add_lantern_res' : 'add_lantern_warm',
        innerRgba: resActive ? 'rgba(255, 224, 140, 0.34)' : 'rgba(255, 194, 108, 0.28)',
        midRgba: 'rgba(218, 144, 58, 0.1)',
        rimColor: resActive ? '#ffe6a3' : '#ffd28e',
        alpha: 0.88 * flicker,
      });
    }

    // Pilgrim staff lantern & benches
    if (this.mode === 'expedition' && 304 >= viewMinX && 304 <= viewMaxX) {
      lights.push({
        x: 319,
        y: 472,
        radius: 88,
        key: 'add_pilgrim_staff',
        innerRgba: 'rgba(248, 212, 128, 0.24)',
        midRgba: 'rgba(205, 152, 72, 0.06)',
        rimColor: '#f7d996',
        alpha: 0.8,
      });
    }
    for (const sh of this.level.shrines) {
      if (sh.x < viewMinX || sh.x > viewMaxX) continue;
      lights.push({
        x: sh.x,
        y: sh.y - 28,
        radius: sh.activated ? 165 : 115,
        key: sh.activated ? 'add_shrine_on' : 'add_shrine_dim',
        innerRgba: sh.activated ? 'rgba(247, 212, 126, 0.36)' : 'rgba(182, 174, 150, 0.18)',
        midRgba: 'rgba(196, 144, 68, 0.08)',
        rimColor: sh.activated ? '#ffe29c' : '#d2cbb6',
        alpha: 0.85,
      });
    }

    // Hanging Golden Choir Bells (extra intense shimmering halo when chiming)
    for (const b of this.level.bells) {
      if (b.x < viewMinX || b.x > viewMaxX) continue;
      if (!isBellActive(b, resActive)) continue;
      const ringing = b.ringTimer > 0;
      lights.push({
        x: b.x,
        y: b.y,
        radius: ringing ? 148 : 96,
        key: ringing ? 'add_bell_ring' : 'add_bell_idle',
        innerRgba: ringing ? 'rgba(255, 232, 154, 0.44)' : 'rgba(236, 194, 108, 0.22)',
        midRgba: 'rgba(214, 156, 66, 0.08)',
        rimColor: '#ffe79e',
        alpha: ringing ? 0.95 : 0.72,
      });
    }

    // Player Silk/Resonance/Slash light
    if (this.phase !== 'title') {
      const p = this.player;
      if (p.resonanceTimer > 0 || p.bindTimer > 0 || p.slashTimer > 0 || p.dashTimer > 0) {
        lights.push({
          x: p.x + p.w * 0.5,
          y: p.y + p.h * 0.45,
          radius: p.resonanceTimer > 0 ? 155 : 112,
          key: p.dashTimer > 0 ? 'add_silk_white' : 'add_silk_gold',
          innerRgba: p.dashTimer > 0 ? 'rgba(255, 248, 228, 0.34)' : 'rgba(255, 218, 134, 0.32)',
          midRgba: 'rgba(220, 178, 92, 0.08)',
          rimColor: '#fff1c8',
          alpha: 0.88,
        });
      }
    }

    // Active spells, chimes & Crimson / Phase 2 Boss glows
    for (const sp of this.playerSpells) {
      lights.push({
        x: sp.x,
        y: sp.y,
        radius: 82,
        key: sp.kind === 'crimson_orb' ? 'add_crimson_ember' : 'add_silk_gold',
        innerRgba: sp.kind === 'crimson_orb' ? 'rgba(255, 118, 96, 0.36)' : 'rgba(255, 226, 148, 0.34)',
        midRgba: 'rgba(220, 154, 72, 0.08)',
        rimColor: sp.kind === 'crimson_orb' ? '#ff9d8c' : '#ffe8a8',
        alpha: 0.85,
      });
    }
    for (const e of this.level.enemies) {
      if (e.aiState === 'dying' || e.x + e.w < viewMinX || e.x > viewMaxX) continue;
      if (e.archetype === 'boss_vesper' && e.phase === 2) {
        lights.push({
          x: e.x + e.w * 0.5,
          y: e.y + e.h * 0.45,
          radius: 170,
          key: 'add_infection_orange',
          innerRgba: 'rgba(255, 148, 52, 0.34)',
          midRgba: 'rgba(224, 96, 24, 0.1)',
          rimColor: '#ffb25c',
          alpha: 0.82,
        });
      } else if (e.archetype === 'lady_hornet' || e.archetype === 'scarlet_cantor') {
        lights.push({
          x: e.x + e.w * 0.5,
          y: e.y + e.h * 0.45,
          radius: 130,
          key: 'add_crimson_ember',
          innerRgba: 'rgba(244, 92, 92, 0.28)',
          midRgba: 'rgba(182, 46, 56, 0.08)',
          rimColor: '#ff9696',
          alpha: 0.78,
        });
      }
    }
  }

  private renderMidgroundArchitecture(ctx: CanvasRenderingContext2D): void {
    renderMidgroundCathedral(
      ctx,
      this.artCache,
      this.camX,
      this.timeElapsed,
      this.player.resonanceTimer > 0
    );
  }

  private renderWorldProps(ctx: CanvasRenderingContext2D, resActive: boolean): void {
    renderWorldPropsArt(
      ctx,
      this.artCache,
      this.camX,
      this.timeElapsed,
      resActive,
      this.mode !== 'expedition',
      this.frameActors
    );
  }

  private renderPlatform(
    ctx: CanvasRenderingContext2D,
    plat: Platform,
    resActive: boolean
  ): void {
    renderPlatformArt(
      ctx,
      this.artCache,
      plat,
      resActive,
      this.timeElapsed,
      this.frameLights,
      this.frameActors
    );
  }

  private renderShrines(ctx: CanvasRenderingContext2D): void {
    for (const s of this.level.shrines) {
      renderShrineArt(ctx, this.artCache, s, this.timeElapsed);
    }
  }

  private renderBells(ctx: CanvasRenderingContext2D, resActive: boolean): void {
    for (const b of this.level.bells) {
      renderBellArt(ctx, this.artCache, b, resActive, this.timeElapsed);
    }
  }

  private renderRelics(ctx: CanvasRenderingContext2D, resActive: boolean): void {
    for (const r of this.level.relics) {
      renderRelicArt(ctx, this.artCache, r, resActive, this.timeElapsed);
    }
  }

  private renderAfterimages(ctx: CanvasRenderingContext2D): void {
    for (const img of this.afterimages) {
      if (!img.active) continue;
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.55;
      ctx.fillStyle = img.color;
      ctx.beginPath();
      ctx.moveTo(img.x + 14, img.y + 10);
      ctx.lineTo(img.x + 28, img.y + 42);
      ctx.lineTo(img.x, img.y + 42);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      this.drawLyraBody(ctx, p);
      ctx.restore();
      return;
    }
    this.drawLyraBody(ctx, p);
  }

  private drawLyraBody(ctx: CanvasRenderingContext2D, p: PlayerState): void {
    renderLyraArt(ctx, this.artCache, p, this.cloakNodes, this.timeElapsed, this.frameLights);
  }

  private renderSlashArc(ctx: CanvasRenderingContext2D): void {
    const crest = getCrestDef(this.loadout.equippedCrest);
    const toolArcMult = this.loadout.toolUpgradeOwned ? 1.12 : 1.0;
    renderSlashArcArt(ctx, this.player, this.charmMods.reachMult * toolArcMult, crest);
  }

  private renderHarpoonLine(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    if (p.harpoonState !== 'pulling') return;
    const isBramble = Boolean(
      p.harpoonRingId &&
        this.level.grappleRings.find((r) => r.id === p.harpoonRingId)?.kind === 'bramble_node'
    );
    ctx.save();
    ctx.strokeStyle = isBramble ? '#6ee7b7' : '#f5efe0';
    ctx.lineWidth = isBramble ? 3 : 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x + p.w * 0.5, p.y + p.h * 0.45);
    ctx.lineTo(p.harpoonTargetX, p.harpoonTargetY);
    ctx.stroke();
    ctx.restore();
  }

  private renderWakeShockwave(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    if (p.shockwaveTimer <= 0) return;
    const pcx = p.x + p.w * 0.5;
    const pcy = p.y + p.h * 0.5;
    const alpha = p.shockwaveTimer / 0.45;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(pcx, pcy, p.shockwaveRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ece6d8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pcx, pcy, p.shockwaveRadius * 0.74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private renderEnemy(ctx: CanvasRenderingContext2D, e: Enemy): void {
    renderEnemyArt(ctx, this.artCache, e, this.timeElapsed);
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D): void {
    for (const pr of this.projectiles) {
      renderProjectileArt(ctx, pr);
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  private renderAmbientMotes(ctx: CanvasRenderingContext2D): void {
    const resActive = this.player.resonanceTimer > 0;
    for (let i = 0; i < this.ambientMotes.length; i++) {
      const m = this.ambientMotes[i];
      if (m.x < this.camX - 40 || m.x > this.camX + 1650) continue;
      const pulse = 0.25 + Math.abs(Math.sin(this.timeElapsed * 1.6 + m.phase)) * 0.35;
      ctx.fillStyle =
        resActive || i % 4 === 0
          ? `rgba(247, 214, 130, ${pulse})`
          : `rgba(232, 226, 214, ${pulse})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderForegroundAtmosphere(ctx: CanvasRenderingContext2D, scale: number): void {
    // Subtle dark abyssal mist at bottom edge so ground platforms blend into the depths
    const bottomFog = ctx.createLinearGradient(0, this.viewHeight - 96, 0, this.viewHeight);
    bottomFog.addColorStop(0, 'rgba(7, 8, 13, 0)');
    bottomFog.addColorStop(1, 'rgba(7, 8, 13, 0.82)');
    ctx.fillStyle = bottomFog;
    ctx.fillRect(0, this.viewHeight - 96, this.viewWidth, 96);

    // Top framing shadow
    const topFog = ctx.createLinearGradient(0, 0, 0, 64);
    topFog.addColorStop(0, 'rgba(7, 8, 13, 0.56)');
    topFog.addColorStop(1, 'rgba(7, 8, 13, 0)');
    ctx.fillStyle = topFog;
    ctx.fillRect(0, 0, this.viewWidth, 64);

    // Foreground parallax silhouette pillars, top hanging briar vines & bottom creeping stones (1.26x parallax)
    const fgSpacing = 740;
    const fgOffset = -((this.camX * 1.26 * scale) % fgSpacing);
    ctx.save();
    for (let fx = fgOffset - fgSpacing; fx < this.viewWidth + fgSpacing; fx += fgSpacing) {
      // Dark foreground silhouette edge pillar (kept strictly to narrow border framing)
      ctx.fillStyle = 'rgba(6, 7, 12, 0.72)';
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.lineTo(fx + 52, 0);
      ctx.quadraticCurveTo(fx + 22, 46, fx + 12, 108);
      ctx.lineTo(fx, 86);
      ctx.closePath();
      ctx.fill();

      // Gently swaying top silhouette vines
      const swayA = Math.sin(this.timeElapsed * 1.15 + fx * 0.01) * 7;
      const swayB = Math.sin(this.timeElapsed * 1.45 + fx * 0.02) * 9;
      ctx.strokeStyle = 'rgba(6, 7, 12, 0.76)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(fx + 148, 0);
      ctx.quadraticCurveTo(fx + 158 + swayA * 0.5, 42, fx + 142 + swayA, 84);
      ctx.moveTo(fx + 178, 0);
      ctx.quadraticCurveTo(fx + 168 + swayB * 0.4, 28, fx + 184 + swayB, 58);
      ctx.stroke();

      // Subtle foreground creeping bottom-edge rock silhouette & thorns
      ctx.fillStyle = 'rgba(6, 7, 12, 0.78)';
      ctx.beginPath();
      ctx.moveTo(fx + 210, this.viewHeight);
      ctx.quadraticCurveTo(fx + 255, this.viewHeight - 36, fx + 312, this.viewHeight);
      ctx.closePath();
      ctx.fill();
    }

    // Floating foreground dust & warm pollen motes drifting softly through light beams
    for (let i = 0; i < this.fgDustMotes.length; i++) {
      const m = this.fgDustMotes[i];
      const mx = m.x * this.viewWidth;
      const my = m.y * this.viewHeight;
      const pulse = 0.18 + Math.abs(Math.sin(this.timeElapsed * 1.4 + m.phase)) * 0.28;
      ctx.fillStyle =
        i % 3 === 0 ? `rgba(255, 224, 152, ${pulse})` : `rgba(220, 226, 240, ${pulse * 0.75})`;
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderAimReticle(ctx: CanvasRenderingContext2D): void {
    const x = this.mouseCanvasX / this.dpr;
    const y = this.mouseCanvasY / this.dpr;
    ctx.save();
    ctx.strokeStyle = 'rgba(236, 230, 216, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f2c96d';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
