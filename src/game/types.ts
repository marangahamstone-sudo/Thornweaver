export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameOutcome = 'victory' | 'defeat' | null;

export type GameMode =
  | 'expedition'
  | 'dream_vesper'
  | 'scarlet_cantor'
  | 'crimson_spire'
  | 'pantheon';

export type SlashDirection =
  | 'right'
  | 'left'
  | 'up'
  | 'down_diag_right'
  | 'down_diag_left'
  | 'down_vertical';

export type CrestId = 'hunter' | 'reaper' | 'wanderer';

export type ToolId = 'straight_pins' | 'sting_shard' | 'flea_brew';

export type BindingId = 'shell' | 'nail' | 'soul' | 'tools';

export type PlatformKind = 'stone' | 'moss' | 'silk_bridge' | 'hazard_bramble';

export interface Platform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  /** Spectral silk bridges only become solid when Wake Resonance is active */
  spectral?: boolean;
  zone?: string;
}

export interface DestructibleSurface {
  id: string;
  kind: 'cracked_wall' | 'fragile_floor';
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  broken: boolean;
  hitFlashTimer: number;
  /** Seconds remaining where a golden bell soundwave reveals hidden fractures */
  revealedTimer?: number;
}

export interface CollectibleNode {
  id: string;
  kind: 'mask_shard' | 'spool_fragment' | 'rosary_cache';
  x: number;
  y: number;
  amount: number;
  collected: boolean;
  bobPhase: number;
}

export interface LoreTablet {
  id: string;
  x: number;
  y: number;
  title: string;
  lines: string[];
  resonated: boolean;
  glowTimer: number;
}

export interface LeverGate {
  id: string;
  leverX: number;
  leverY: number;
  gateX: number;
  gateY: number;
  gateW: number;
  gateH: number;
  opened: boolean;
  openProgress: number; // 0 = closed, 1 = fully raised
}

export interface GrappleRing {
  id: string;
  x: number;
  y: number;
  radius: number;
  pulseTimer: number;
  /** Distinguishes golden choir hoops from luminous Bramble Nodes over spike pits */
  kind?: 'gold_ring' | 'bramble_node';
}

export interface BellSoundwave {
  id: number;
  bellId: string;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  hitEnemyIds: string[];
}

export interface ResonanceDoor {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  linkedBellId: string;
  duration: number;
  openTimer: number;
  openProgress: number;
}

export interface NpcSpeechBubble {
  id: string;
  speaker: string;
  text: string;
  /** Viewport screen coordinates (px) projected above the speaking NPC */
  screenX: number;
  screenY: number;
}

export interface ParryFlash {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  angle: number;
}

export interface MovingHazard {
  id: string;
  x: number;
  y: number;
  originX: number;
  originY: number;
  radius: number;
  rangeX: number;
  rangeY: number;
  speed: number;
  phase: number;
}

export interface AnchorBell {
  id: string;
  x: number;
  y: number;
  radius: number;
  /** Spectral bells require Wake Resonance to latch/pogo */
  spectral?: boolean;
  ringTimer: number;
}

export interface ShrineBench {
  id: string;
  x: number;
  y: number;
  activated: boolean;
}

export interface LoreRelic {
  id: string;
  x: number;
  y: number;
  collected: boolean;
  bobPhase: number;
}

export type BiomeId =
  | 'mossy_grotto'
  | 'whispering_foundry'
  | 'weeping_aqueducts'
  | 'pale_citadel';

export type EnemyArchetype =
  | 'skitterer'
  | 'bell_moth'
  | 'spindle_charger'
  | 'weaver_pod'
  | 'moss_pilgrim'
  | 'bell_hopper'
  | 'gloom_stalker'
  | 'boss_moss_mother'
  | 'boss_forge_overseer'
  | 'boss_vesper'
  | 'scarlet_cantor'
  | 'lady_hornet'
  | 'boss_grand_weaver';

export type EnemyAIState =
  | 'patrol'
  | 'idle'
  | 'entering'
  | 'backstep'
  | 'telegraph'
  | 'attack'
  | 'recover'
  | 'staggered'
  | 'dying';

export type BossSubAction =
  | 'none'
  | 'roar'
  | 'dash_cleave'
  | 'bell_slam'
  | 'chime_volley'
  | 'lunge'
  | 'aerial_dive'
  | 'thread_storm'
  | 'needle_throw'
  | 'swoop_slam'
  | 'spore_burst'
  | 'anvil_slam'
  | 'cinder_wave'
  | 'steam_vent'
  | 'loom_beams'
  | 'weaver_orbs'
  | 'thread_barrage';

export interface Enemy {
  id: string;
  archetype: EnemyArchetype;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  aiState: EnemyAIState;
  stateTimer: number;
  attackCooldown: number;
  patrolMinX: number;
  patrolMaxX: number;
  homeX: number;
  homeY: number;
  hitFlashTimer: number;
  koTimer: number;
  phase: 1 | 2;
  attackPatternIdx: number;
  /** Used for boss and ranged telegraphs */
  aimAngle: number;
  grounded: boolean;
  /** Dynamic stagger counter (consecutive hits trigger breather stagger) */
  staggerHits?: number;
  staggerThreshold?: number;
  /** Optional Dream Echo boss variant styling */
  isDreamVariant?: boolean;
  /** Extended boss choreography fields */
  subAction?: BossSubAction;
  phase2ChainLeft?: number;
  targetX?: number;
  targetY?: number;
  divePhase?: 'leap' | 'pause' | 'dive';
  entranceStartY?: number;
  roarQueued?: boolean;
  lastBossMove?: BossSubAction;
  /** Shield & Ceiling Stalker auxiliary timers */
  comboStep?: number;
  clinging?: boolean;
}

export interface FallingStalactite {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  state: 'telegraph' | 'falling' | 'shattered';
  timer: number;
  floorY: number;
}

export interface ThrownNeedle {
  active: boolean;
  ownerId: string;
  x: number;
  y: number;
  originX: number;
  originY: number;
  dir: 1 | -1;
  phase: 'out' | 'pause' | 'return';
  timer: number;
  maxDist: number;
}

export interface ThreadStorm {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  timer: number;
  maxTimer: number;
  spin: number;
}

export interface LightSource {
  x: number;
  y: number;
  radius: number;
  key: string;
  innerRgba: string;
  midRgba: string;
  rimColor: string;
  alpha: number;
}

export interface ActorPos {
  x: number;
  y: number;
  vx: number;
  radius: number;
}

export interface SilkRibbonNode {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface ShardDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
  grounded: boolean;
}

export interface RosaryDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  life: number;
}

export interface SilkOrbDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  silkAmount: number;
  life: number;
}

export interface DeathCocoon {
  active: boolean;
  x: number;
  y: number;
  rosaries: number;
  bobPhase: number;
}

export interface ToolPinProj {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  fromTrap?: boolean;
}

export interface StingShardTrap {
  id: number;
  x: number;
  y: number;
  timer: number;
  spin: number;
  armedTimer: number;
}

export interface PlayerSpellProj {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  hitIds: string[];
  kind: 'thread_lance' | 'crimson_orb';
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  gravity?: number;
  kind: 'amber_chime' | 'spore_thorn' | 'bell_shockwave';
}

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  wallDir: -1 | 0 | 1;
  coyoteTimer: number;
  jumpBufferTimer: number;
  dashBufferTimer: number;
  attackBufferTimer: number;
  canAirDash: boolean;
  dashTimer: number;
  dashCooldown: number;
  dashDir: 1 | -1;
  /** Active slash state */
  slashTimer: number;
  slashDuration: number;
  slashCooldown: number;
  slashDir: SlashDirection;
  slashAngle: number;
  slashHitIds: string[];
  /** Harpoon (Clawline) state */
  harpoonState: 'idle' | 'extending' | 'pulling';
  harpoonTimer: number;
  harpoonCooldown: number;
  harpoonTargetX: number;
  harpoonTargetY: number;
  harpoonEnemyId: string | null;
  harpoonRingId: string | null;
  /** Bind (Silk Heal) channel */
  bindTimer: number;
  /** Health & Silk */
  masks: number;
  maxMasks: number;
  /** Lifeblood-style bonus temporary shields granted by Dewshell charm */
  bonusMasks: number;
  silk: number;
  maxSilk: number;
  silkGhost: number;
  invulnTimer: number;
  hitFlashTimer: number;
  /** Dive Slam (Desolate Dive-style spell) */
  diveSlamActive: boolean;
  diveCooldown: number;
  /** Wake Word Resonance state */
  resonanceTimer: number;
  resonanceCooldown: number;
  shockwaveTimer: number;
  shockwaveRadius: number;
  /** Active Crest & Flea Brew tonic timer */
  equippedCrest: CrestId;
  fleaBrewTimer: number;
  /** Metroidvania ability unlocks & airborne double jump state */
  canDoubleJump: boolean;
  /** Visual squash/stretch & gait */
  scaleX: number;
  scaleY: number;
  gaitPhase: number;
  checkpointX: number;
  checkpointY: number;
}

export interface RunStats {
  score: number;
  bestScore: number;
  elapsedSeconds: number;
  enemiesDefeated: number;
  pogosLanded: number;
  wakeBurstsUsed: number;
  damageTaken: number;
  zoneReached: string;
  bossHpPct: number;
  deaths?: number;
  equippedCharmIds?: string[];
  bossDefeatedName?: string;
  pantheonTimeMs?: number;
  pantheonBindings?: BindingId[];
  pantheonRadiantBosses?: string[];
}

export interface MovingPlatform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  originX: number;
  originY: number;
  rangeX: number;
  rangeY: number;
  speed: number;
  phase: number;
  dx: number;
  dy: number;
  kind: 'iron_cog' | 'citadel_lift';
}

export interface SteamVent {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  liftVy: number;
}

export interface MagmaGate {
  id: string;
  switchX: number;
  switchY: number;
  gateX: number;
  gateY: number;
  gateW: number;
  gateH: number;
  openTimer: number;
  duration: number;
}

export interface LostFleaNode {
  id: string;
  name: string;
  x: number;
  y: number;
  rescued: boolean;
  bobPhase: number;
  roomId: string;
}

export interface WeaverBellNode {
  id: string;
  name: string;
  x: number;
  y: number;
  collected: boolean;
  bobPhase: number;
  roomId: string;
}

export interface BellwayStation {
  id: string;
  biome: BiomeId;
  name: string;
  x: number;
  y: number;
  unlockCost: number;
}

export interface WishBoardProp {
  id: string;
  x: number;
  y: number;
}

export interface FlowerShrineProp {
  id: string;
  kind: 'source' | 'altar';
  x: number;
  y: number;
}

export interface CitadelElevatorProp {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetRoomId: string;
  targetX: number;
  targetY: number;
}

export interface SilkTrialArena {
  id: string;
  title: string;
  triggerMinX: number;
  triggerMaxX: number;
  leftGateX: number;
  rightGateX: number;
  gateY: number;
  gateH: number;
  active: boolean;
  cleared: boolean;
  waveIndex: number;
  waveTotal: number;
  rewardNodeId?: string;
}

export interface RoomPortal {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  targetRoomId: string;
  targetX: number;
  targetY: number;
  label: string;
  direction: 'left' | 'right' | 'up' | 'down';
  requiresAbyssalKey?: boolean;
  requiresWallCling?: boolean;
}

export interface RoomDef {
  id: string;
  index: number;
  biome: BiomeId;
  name: string;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  /** Schematic coordinates on the 18-room Metroidvania map */
  mapRect: { col: number; row: number; w: number; h: number };
  platforms: Platform[];
  bells: AnchorBell[];
  shrines: ShrineBench[];
  relics: LoreRelic[];
  destructibles: DestructibleSurface[];
  collectibles: CollectibleNode[];
  loreTablets: LoreTablet[];
  leverGates: LeverGate[];
  grappleRings: GrappleRing[];
  movingHazards: MovingHazard[];
  movingPlatforms: MovingPlatform[];
  steamVents: SteamVent[];
  magmaGates: MagmaGate[];
  bellwayStation?: BellwayStation;
  wishBoard?: WishBoardProp;
  lostFleas: LostFleaNode[];
  weaverBells: WeaverBellNode[];
  flowerShrine?: FlowerShrineProp;
  citadelElevator?: CitadelElevatorProp;
  silkTrial?: SilkTrialArena;
  enemies: Enemy[];
  portals: RoomPortal[];
  hasMerchant?: boolean;
  hasDreamStatue?: boolean;
  hasRain?: boolean;
}

export interface RunStats {
  score: number;
  bestScore: number;
  elapsedSeconds: number;
  enemiesDefeated: number;
  pogosLanded: number;
  wakeBurstsUsed: number;
  damageTaken: number;
  zoneReached: string;
  bossHpPct: number;
  deaths?: number;
  equippedCharmIds?: string[];
  bossDefeatedName?: string;
  pantheonTimeMs?: number;
  pantheonBindings?: BindingId[];
  pantheonRadiantBosses?: string[];
  completionPct?: number;
  trueEnding?: boolean;
  wishesCompleted?: number;
  fleasRescued?: number;
  weaverBellsCollected?: number;
}

export interface MiniMapState {
  playerX: number;
  playerY: number;
  worldWidth: number;
  worldHeight: number;
  currentRoomId: string;
  currentBiome: BiomeId;
  discoveredRooms: string[];
  visitedZones: string[];
  benches: Array<{ x: number; y: number; activated: boolean }>;
  portals: Array<{ x: number; y: number; direction: RoomPortal['direction']; locked?: boolean }>;
  merchant: { x: number; y: number } | null;
  dreamStatue: { x: number; y: number } | null;
  cocoon: { x: number; y: number } | null;
  wishMarkers: Array<{ roomId: string; label: string; kind: 'flea' | 'bell' | 'flower' | 'boss' }>;
}

export interface HudSnapshot {
  masks: number;
  maxMasks: number;
  bonusMasks: number;
  silk: number;
  maxSilk: number;
  silkGhost: number;
  shards: number;
  looseRosaries: number;
  rosaryNecklaces: number;
  activeCrest: CrestId;
  equippedTools: [ToolId | null, ToolId | null];
  toolCharges: Record<ToolId, number>;
  toolMaxCharges: Record<ToolId, number>;
  activeToolSlot: 0 | 1;
  fleaBrewTimeLeft: number;
  resonanceActive: boolean;
  resonanceTimeLeft: number;
  resonanceCooldownLeft: number;
  score: number;
  zoneName: string;
  biome: BiomeId;
  roomId: string;
  mode: GameMode;
  waveLabel: string;
  nearBench: boolean;
  nearMerchant: boolean;
  nearDreamStatue: boolean;
  nearBellway: boolean;
  nearWishBoard: boolean;
  nearFlowerSource: boolean;
  nearFlowerAltar: boolean;
  nearElevator: boolean;
  nearPortalLabel: string;
  hasWallCling: boolean;
  hasDoubleJump: boolean;
  hasAbyssalKey: boolean;
  carryingFlower: boolean;
  flowerBroken: boolean;
  completionPct: number;
  pantheonActive: boolean;
  pantheonElapsedMs: number;
  pantheonIntermissionLeft: number;
  pantheonBindings: BindingId[];
  npcLine: string;
  npcSpeech?: NpcSpeechBubble | null;
  silkComboHits: number;
  maxSilkCombo: number;
  elapsedSeconds: number;
  silkFlowMult: number;
  silkComboTimerPct: number;
  isSteelSoul: boolean;
  loreBannerTitle: string;
  loreBannerLines: string[];
  loreBannerTimer: number;
  collectNoticeTitle: string;
  collectNoticeSubtitle: string;
  collectNoticeTimer: number;
  bossActive: boolean;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  bossBannerTitle: string;
  bossBannerSubtitle: string;
  bossBannerTimer: number;
  lastTranscript: string;
  wakeWordBannerTimer: number;
  codexNoticeTitle: string;
  codexNoticeTimer: number;
  hasCompass: boolean;
  miniMap: MiniMapState | null;
  gamepadConnected: boolean;
}

export interface InputSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  dashJustPressed: boolean;
  slashJustPressed: boolean;
  harpoonJustPressed: boolean;
  bindJustPressed: boolean;
  spellJustPressed: boolean;
  toolJustPressed: boolean;
  toolSlotSwitch: 0 | 1 | 'cycle' | null;
  wakeJustPressed: boolean;
  benchJustPressed: boolean;
  interactUpJustPressed: boolean;
  /** World coordinates of mouse pointer */
  aimWorldX: number;
  aimWorldY: number;
  /** True if player used mouse click for slash/harpoon */
  pointerAimActive: boolean;
}
