import type {
  AnchorBell,
  BossSubAction,
  Enemy,
  EnemyArchetype,
  Platform,
  PlayerState,
  RunStats,
  SlashDirection,
} from './types';

export const PHYSICS = {
  GRAVITY: 1680,
  MAX_FALL_SPEED: 840,
  WALL_SLIDE_SPEED: 145,
  MOVE_SPEED: 365,
  GROUND_ACCEL: 2950,
  GROUND_DECEL: 2700,
  AIR_ACCEL: 2100,
  AIR_DECEL: 1150,
  JUMP_VEL: -635,
  JUMP_CUT_MULT: 0.45,
  WALL_JUMP_VX: 420,
  WALL_JUMP_VY: -600,
  WALL_COYOTE_TIME: 0.11,
  WALL_JUMP_LOCK_TIME: 0.11,
  COYOTE_TIME: 0.11,
  INPUT_BUFFER: 0.12,
  DASH_SPEED: 880,
  DASH_DURATION: 0.16,
  DASH_COOLDOWN: 0.34,
  POGO_BOUNCE_VY: -615,
  POGO_REBOUND_VX: 110,
  HARPOON_RANGE: 440,
  HARPOON_PULL_SPEED: 1180,
  HARPOON_COOLDOWN: 0.48,
  SLASH_DURATION: 0.15,
  SLASH_COOLDOWN: 0.24,
  SLASH_REACH: 76,
  PARRY_HITSTOP: 0.06,
  PARRY_INVULN: 0.36,
  PARRY_SILK_GAIN: 10,
  PARRY_PLAYER_KNOCK_VX: 310,
  PARRY_PLAYER_LIFT_VY: -195,
  PARRY_ENEMY_KNOCK_VX: 340,
  PARRY_BOSS_KNOCK_VX: 190,
  RESONANCE_SILK_COST: 35,
  RESONANCE_DURATION: 6.5,
  RESONANCE_COOLDOWN: 2.5,
  RESONANCE_SHOCKWAVE_RADIUS: 255,
  SPELL_LANCE_COST: 33,
  SPELL_DIVE_COST: 33,
  BIND_SILK_COST: 45,
  BIND_DURATION: 0.55,
  SILK_PER_HIT: 14,
  INVULN_DURATION: 1.05,
} as const;

export const DEFAULT_WAKE_WORDS = ['awaken', 'weave', 'silk', 'chime'] as const;

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function approach(current: number, target: number, maxDelta: number): number {
  if (current < target) return Math.min(current + maxDelta, target);
  if (current > target) return Math.max(current - maxDelta, target);
  return target;
}

export function rectsOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const closestX = clamp(cx, rx, rx + rw);
  const closestY = clamp(cy, ry, ry + rh);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= cr * cr;
}

export function isPlatformSolid(p: Platform, resonanceActive: boolean): boolean {
  if (p.kind === 'hazard_bramble') return false;
  if (p.spectral && !resonanceActive) return false;
  return true;
}

export function isBellActive(b: AnchorBell, resonanceActive: boolean): boolean {
  if (b.spectral && !resonanceActive) return false;
  return true;
}

/**
 * Resolves Silksong-inspired directional slash direction, including
 * the signature 45-degree diagonal downward pogo dive.
 */
export function resolveSlashDirection(params: {
  facing: 1 | -1;
  grounded: boolean;
  upHeld: boolean;
  downHeld: boolean;
  pointerAimActive: boolean;
  playerCenterX: number;
  playerCenterY: number;
  aimWorldX: number;
  aimWorldY: number;
  pogoStyle?: 'diagonal' | 'vertical';
}): { dir: SlashDirection; angle: number; newFacing: 1 | -1 } {
  const {
    facing,
    grounded,
    upHeld,
    downHeld,
    pointerAimActive,
    playerCenterX,
    playerCenterY,
    aimWorldX,
    aimWorldY,
    pogoStyle = 'diagonal',
  } = params;

  if (downHeld && !grounded) {
    if (pogoStyle === 'vertical') {
      return { dir: 'down_vertical', angle: Math.PI * 0.5, newFacing: facing };
    }
    const dir: SlashDirection = facing === 1 ? 'down_diag_right' : 'down_diag_left';
    const angle = facing === 1 ? Math.PI * 0.25 : Math.PI * 0.75;
    return { dir, angle, newFacing: facing };
  }

  if (upHeld) {
    return { dir: 'up', angle: -Math.PI * 0.5, newFacing: facing };
  }

  if (pointerAimActive) {
    const dx = aimWorldX - playerCenterX;
    const dy = aimWorldY - playerCenterY;
    const rawAngle = Math.atan2(dy, dx);
    const newFacing: 1 | -1 = dx >= 0 ? 1 : -1;

    // Aimed downward while airborne -> Crest-configured pogo dive
    if (!grounded && dy > 24 && Math.abs(dy) > Math.abs(dx) * 0.55) {
      if (pogoStyle === 'vertical') {
        return { dir: 'down_vertical', angle: Math.PI * 0.5, newFacing };
      }
      const dir: SlashDirection = newFacing === 1 ? 'down_diag_right' : 'down_diag_left';
      const angle = newFacing === 1 ? Math.PI * 0.25 : Math.PI * 0.75;
      return { dir, angle, newFacing };
    }
    // Aimed strongly upward
    if (dy < -28 && Math.abs(dy) > Math.abs(dx) * 0.8) {
      return { dir: 'up', angle: -Math.PI * 0.5, newFacing: facing };
    }
    return {
      dir: newFacing === 1 ? 'right' : 'left',
      angle: rawAngle,
      newFacing,
    };
  }

  return {
    dir: facing === 1 ? 'right' : 'left',
    angle: facing === 1 ? 0 : Math.PI,
    newFacing: facing,
  };
}

export function isDiagonalPogo(dir: SlashDirection): boolean {
  return dir === 'down_diag_right' || dir === 'down_diag_left' || dir === 'down_vertical';
}

export function isPogoSlash(dir: SlashDirection): boolean {
  return isDiagonalPogo(dir);
}

export function getSlashHitbox(
  player: PlayerState,
  charmReachMult = 1.0,
  crestReachMult = 1.0
): {
  cx: number;
  cy: number;
  radius: number;
} {
  const reachMult = (player.resonanceTimer > 0 ? 1.45 : 1.0) * charmReachMult * crestReachMult;
  const reach = PHYSICS.SLASH_REACH * reachMult;
  const pcx = player.x + player.w * 0.5;
  const pcy = player.y + player.h * 0.5;

  return {
    cx: pcx + Math.cos(player.slashAngle) * (reach * 0.62),
    cy: pcy + Math.sin(player.slashAngle) * (reach * 0.62),
    radius: 42 * reachMult,
  };
}

export function applyPogoBounce(player: PlayerState, silkMult = 1.0, vyMult = 1.0): void {
  player.vy = PHYSICS.POGO_BOUNCE_VY * vyMult;
  player.canAirDash = true;
  player.canDoubleJump = true;
  player.harpoonCooldown = 0;
  player.dashTimer = 0;
  player.scaleX = 0.84;
  player.scaleY = 1.2;
  player.silk = Math.min(player.maxSilk, player.silk + Math.round(PHYSICS.SILK_PER_HIT * silkMult));
}

export const SILK_COMBO_TIMEOUT = 4.6;

/**
 * Pure Silk Flow combo multiplier scaling Silk gain per consecutive needle hit
 * without taking damage: 0-2 -> 1.0x, 3-5 -> 1.25x, 6-9 -> 1.5x, 10+ -> 2.0x.
 */
export function computeSilkFlowMultiplier(comboHits: number): number {
  if (comboHits >= 10) return 2.0;
  if (comboHits >= 6) return 1.5;
  if (comboHits >= 3) return 1.25;
  return 1.0;
}

export function getSilkFlowTier(comboHits: number): 0 | 1 | 2 | 3 {
  if (comboHits >= 10) return 3;
  if (comboHits >= 6) return 2;
  if (comboHits >= 3) return 1;
  return 0;
}

/**
 * Returns an enemy's active melee attack hitbox (used for Needle-to-Blade parrying).
 * Non-melee states and pure ranged enemies return null.
 */
export function getEnemyActiveMeleeHitbox(
  enemy: Enemy
): { x: number; y: number; w: number; h: number } | null {
  if (enemy.aiState !== 'attack') return null;

  switch (enemy.archetype) {
    case 'skitterer':
    case 'moss_pilgrim':
    case 'spindle_charger':
    case 'gloom_stalker': {
      const reach = enemy.archetype === 'spindle_charger' ? 28 : 24;
      const hx = enemy.facing === 1 ? enemy.x + enemy.w * 0.35 : enemy.x - reach;
      return {
        x: hx,
        y: enemy.y + 4,
        w: enemy.w * 0.65 + reach,
        h: enemy.h - 8,
      };
    }
    case 'boss_vesper': {
      if (enemy.subAction !== 'dash_cleave' && enemy.subAction !== 'bell_slam') return null;
      const reach = enemy.subAction === 'dash_cleave' ? 48 : 34;
      const hx = enemy.facing === 1 ? enemy.x + enemy.w * 0.2 : enemy.x - reach;
      return {
        x: hx,
        y: enemy.y + 6,
        w: enemy.w * 0.8 + reach,
        h: enemy.h - 10,
      };
    }
    case 'scarlet_cantor': {
      if (enemy.attackPatternIdx !== 0) return null;
      const reach = 42;
      const hx = enemy.facing === 1 ? enemy.x + enemy.w * 0.25 : enemy.x - reach;
      return {
        x: hx,
        y: enemy.y + 8,
        w: enemy.w * 0.75 + reach,
        h: enemy.h - 14,
      };
    }
    case 'lady_hornet': {
      if (
        enemy.subAction !== 'lunge' &&
        enemy.subAction !== 'aerial_dive' &&
        enemy.subAction !== 'thread_storm'
      ) {
        return null;
      }
      if (enemy.subAction === 'thread_storm') {
        return {
          x: enemy.x - 42,
          y: enemy.y - 26,
          w: enemy.w + 84,
          h: enemy.h + 52,
        };
      }
      const reach = enemy.subAction === 'lunge' ? 44 : 26;
      const hx = enemy.facing === 1 ? enemy.x + enemy.w * 0.15 : enemy.x - reach;
      return {
        x: hx,
        y: enemy.y + 4,
        w: enemy.w * 0.85 + reach,
        h: enemy.h - 6,
      };
    }
    default:
      return null;
  }
}

export function isParryOverlap(
  slash: { cx: number; cy: number; radius: number },
  enemy: Enemy
): boolean {
  const box = getEnemyActiveMeleeHitbox(enemy);
  if (!box) return false;
  return circleIntersectsRect(slash.cx, slash.cy, slash.radius, box.x, box.y, box.w, box.h);
}

/**
 * Normalizes spoken or typed wake-word transcripts and checks for a trigger match.
 */
export function matchWakeWord(transcript: string, customWakeWord: string): string | null {
  const clean = transcript.toLowerCase().replace(/[^a-z\s]/g, ' ').trim();
  if (!clean) return null;

  const customClean = customWakeWord.toLowerCase().replace(/[^a-z]/g, '').trim();
  const candidates = new Set<string>(DEFAULT_WAKE_WORDS);
  if (customClean.length >= 2) {
    candidates.add(customClean);
  }

  const words = clean.split(/\s+/);
  for (const w of words) {
    if (candidates.has(w)) return w;
  }

  for (const cand of candidates) {
    if (clean.includes(cand)) return cand;
  }

  return null;
}

export function canTriggerWakeResonance(player: PlayerState, costMult = 1.0): boolean {
  const cost = Math.round(PHYSICS.RESONANCE_SILK_COST * costMult);
  return (
    player.resonanceCooldown <= 0 &&
    player.silk >= cost &&
    player.masks > 0
  );
}

export function activateWakeResonance(
  player: PlayerState,
  costMult = 1.0,
  cooldownMult = 1.0
): boolean {
  if (!canTriggerWakeResonance(player, costMult)) return false;
  const cost = Math.round(PHYSICS.RESONANCE_SILK_COST * costMult);
  player.silk = Math.max(0, player.silk - cost);
  player.resonanceTimer = PHYSICS.RESONANCE_DURATION;
  player.resonanceCooldown = PHYSICS.RESONANCE_COOLDOWN * cooldownMult;
  player.shockwaveTimer = 0.45;
  player.shockwaveRadius = 12;
  player.canAirDash = true;
  player.scaleX = 1.24;
  player.scaleY = 0.82;
  return true;
}

export function canBindHeal(player: PlayerState): boolean {
  return (
    player.grounded &&
    player.bindTimer <= 0 &&
    player.masks < player.maxMasks &&
    player.silk >= PHYSICS.BIND_SILK_COST
  );
}

export function isBossArchetype(archetype: EnemyArchetype): boolean {
  return (
    archetype === 'boss_moss_mother' ||
    archetype === 'boss_forge_overseer' ||
    archetype === 'boss_vesper' ||
    archetype === 'scarlet_cantor' ||
    archetype === 'lady_hornet' ||
    archetype === 'boss_grand_weaver'
  );
}

/**
 * Guarantees fair boss contact hitboxes (no damage during entrance, stagger,
 * death, or Lady Hornet's wind-up/recovery pauses).
 */
export function isBossContactDamageActive(enemy: Enemy): boolean {
  if (enemy.aiState === 'dying' || enemy.aiState === 'staggered' || enemy.aiState === 'entering') {
    return false;
  }
  if (enemy.archetype === 'lady_hornet') {
    return enemy.aiState === 'attack';
  }
  return true;
}

export function isFrontalShieldBlock(
  enemy: Enemy,
  attackerCenterX: number,
  isOverheadPogo: boolean
): boolean {
  if (enemy.archetype !== 'moss_pilgrim') return false;
  if (enemy.aiState === 'staggered' || enemy.aiState === 'dying') return false;
  if (isOverheadPogo) return false;
  const ecx = enemy.x + enemy.w * 0.5;
  return (attackerCenterX - ecx) * enemy.facing > -6;
}

export function decideWardenAction(params: {
  boss: Enemy;
  distX: number;
  crowdedThreshold?: number;
  nearLeftWall: boolean;
  nearRightWall: boolean;
  playerOnRight: boolean;
}): { action: 'backstep' | 'roar' | 'dash_cleave' | 'bell_slam' | 'chime_volley'; cdMult: number } {
  const { boss, distX, crowdedThreshold = 145, nearLeftWall, nearRightWall, playerOnRight } = params;
  const dreamMult = boss.isDreamVariant ? 0.78 : 1.0;
  const cdMult = (boss.phase === 2 ? 0.62 : 1.0) * dreamMult;

  const canBackstep = playerOnRight ? !nearLeftWall : !nearRightWall;
  if (boss.roarQueued && boss.phase === 2) {
    return { action: 'roar', cdMult };
  }
  if (distX < crowdedThreshold && canBackstep && boss.aiState === 'idle') {
    return { action: 'backstep', cdMult };
  }

  const slots = boss.phase === 2 ? 4 : 3;
  const idx = (boss.attackPatternIdx + 1) % slots;
  if (idx === 0) return { action: 'dash_cleave', cdMult };
  if (idx === 1) return { action: 'bell_slam', cdMult };
  if (idx === 2) return { action: 'chime_volley', cdMult };
  return { action: 'roar', cdMult };
}

export function decideHornetNextAttack(params: {
  distX: number;
  lastMove?: BossSubAction;
  patternIdx: number;
}): BossSubAction {
  const { distX, lastMove, patternIdx } = params;
  const pool: BossSubAction[] =
    distX < 185
      ? ['thread_storm', 'lunge', 'aerial_dive', 'needle_throw']
      : distX < 360
        ? ['lunge', 'needle_throw', 'aerial_dive', 'thread_storm']
        : ['needle_throw', 'aerial_dive', 'lunge', 'thread_storm'];

  for (let i = 0; i < pool.length; i++) {
    const candidate = pool[(patternIdx + i) % pool.length];
    if (candidate !== lastMove) return candidate;
  }
  return 'lunge';
}

export function formatClearTime(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function damageEnemy(
  enemy: Enemy,
  damage: number,
  knockDir: 1 | -1
): { killed: boolean; phaseShifted: boolean; staggered: boolean } {
  if (enemy.aiState === 'dying' || enemy.aiState === 'entering') {
    return { killed: false, phaseShifted: false, staggered: false };
  }

  enemy.hp = Math.max(0, enemy.hp - damage);
  enemy.hitFlashTimer = 0.08;

  const isBoss = isBossArchetype(enemy.archetype);

  if (enemy.archetype !== 'weaver_pod' && !isBoss) {
    enemy.vx = knockDir * 220;
    if (enemy.grounded) enemy.vy = -120;
  }

  let phaseShifted = false;
  let staggered = false;

  if (isBoss && enemy.phase === 1 && enemy.hp <= enemy.maxHp * 0.5 && enemy.hp > 0) {
    enemy.phase = 2;
    enemy.aiState = 'staggered';
    enemy.stateTimer = enemy.archetype === 'boss_vesper' ? 0.95 : 0.85;
    if (enemy.archetype === 'boss_vesper') {
      enemy.roarQueued = true;
    }
    phaseShifted = true;
    staggered = true;
    enemy.staggerHits = 0;
  } else if (isBoss && enemy.hp > 0 && enemy.aiState !== 'staggered') {
    const threshold = enemy.staggerThreshold ?? 9;
    const hits = (enemy.staggerHits ?? 0) + 1;
    if (hits >= threshold) {
      enemy.staggerHits = 0;
      enemy.aiState = 'staggered';
      enemy.stateTimer = enemy.archetype === 'lady_hornet' ? 2.1 : 2.0;
      enemy.vx = 0;
      staggered = true;
    } else {
      enemy.staggerHits = hits;
    }
  }

  if (enemy.hp <= 0) {
    enemy.aiState = 'dying';
    enemy.koTimer = isBoss ? 0.95 : 0.38;
    enemy.vx = knockDir * 260;
    enemy.vy = -210;
    return { killed: true, phaseShifted, staggered };
  }

  return { killed: false, phaseShifted, staggered };
}

export function computeVictoryScore(stats: RunStats, masksRemaining: number): number {
  const timeBonus = Math.max(0, Math.round((240 - stats.elapsedSeconds) * 8));
  const maskBonus = masksRemaining * 150;
  return stats.score + timeBonus + maskBonus;
}

export function createInitialPlayer(spawnX: number, spawnY: number): PlayerState {
  return {
    x: spawnX,
    y: spawnY,
    w: 28,
    h: 46,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    wallDir: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    dashBufferTimer: 0,
    attackBufferTimer: 0,
    canAirDash: true,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: 1,
    slashTimer: 0,
    slashDuration: PHYSICS.SLASH_DURATION,
    slashCooldown: 0,
    slashDir: 'right',
    slashAngle: 0,
    slashHitIds: [],
    harpoonState: 'idle',
    harpoonTimer: 0,
    harpoonCooldown: 0,
    harpoonTargetX: spawnX,
    harpoonTargetY: spawnY,
    harpoonEnemyId: null,
    harpoonRingId: null,
    bindTimer: 0,
    masks: 5,
    maxMasks: 5,
    bonusMasks: 0,
    silk: 60,
    maxSilk: 100,
    silkGhost: 60,
    invulnTimer: 0,
    hitFlashTimer: 0,
    diveSlamActive: false,
    diveCooldown: 0,
    resonanceTimer: 0,
    resonanceCooldown: 0,
    shockwaveTimer: 0,
    shockwaveRadius: 0,
    equippedCrest: 'hunter',
    fleaBrewTimer: 0,
    canDoubleJump: true,
    scaleX: 1,
    scaleY: 1,
    gaitPhase: 0,
    checkpointX: spawnX,
    checkpointY: spawnY,
  };
}
