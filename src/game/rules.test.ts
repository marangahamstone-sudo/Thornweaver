import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activateWakeResonance,
  applyPogoBounce,
  canBindHeal,
  canTriggerWakeResonance,
  computeSilkFlowMultiplier,
  computeVictoryScore,
  createInitialPlayer,
  damageEnemy,
  decideHornetNextAttack,
  decideWardenAction,
  formatClearTime,
  getEnemyActiveMeleeHitbox,
  getSilkFlowTier,
  isBellActive,
  isBossContactDamageActive,
  isDiagonalPogo,
  isFrontalShieldBlock,
  isParryOverlap,
  isPlatformSolid,
  isPogoSlash,
  matchWakeWord,
  PHYSICS,
  resolveSlashDirection,
} from './rules';
import type { AnchorBell, Enemy, Platform, RunStats } from './types';

test('resolveSlashDirection triggers 45-degree diagonal pogo when airborne and holding down', () => {
  const rightPogo = resolveSlashDirection({
    facing: 1,
    grounded: false,
    upHeld: false,
    downHeld: true,
    pointerAimActive: false,
    playerCenterX: 100,
    playerCenterY: 100,
    aimWorldX: 200,
    aimWorldY: 100,
  });
  assert.equal(rightPogo.dir, 'down_diag_right');
  assert.equal(isDiagonalPogo(rightPogo.dir), true);

  const leftPogo = resolveSlashDirection({
    facing: -1,
    grounded: false,
    upHeld: false,
    downHeld: true,
    pointerAimActive: false,
    playerCenterX: 100,
    playerCenterY: 100,
    aimWorldX: 0,
    aimWorldY: 100,
  });
  assert.equal(leftPogo.dir, 'down_diag_left');
  assert.equal(isDiagonalPogo(leftPogo.dir), true);
});

test('applyPogoBounce rebounds upward, resets air dash & harpoon cooldown, and builds silk', () => {
  const p = createInitialPlayer(100, 200);
  p.vy = 400;
  p.canAirDash = false;
  p.harpoonCooldown = 0.4;
  p.silk = 20;

  applyPogoBounce(p);

  assert.equal(p.vy, PHYSICS.POGO_BOUNCE_VY);
  assert.equal(p.canAirDash, true);
  assert.equal(p.harpoonCooldown, 0);
  assert.equal(p.silk, 20 + PHYSICS.SILK_PER_HIT);
});

test('matchWakeWord matches default and custom wake words case-insensitively', () => {
  assert.equal(matchWakeWord('Now AWAKEN!', 'awaken'), 'awaken');
  assert.equal(matchWakeWord('let us weave the thread', 'awaken'), 'weave');
  assert.equal(matchWakeWord('Whispering bellspire!', 'bellspire'), 'bellspire');
  assert.equal(matchWakeWord('quiet cavern wind', 'awaken'), null);
});

test('activateWakeResonance spends silk, activates resonance timer, and awakens spectral geometry', () => {
  const p = createInitialPlayer(100, 200);
  p.silk = 50;
  p.canAirDash = false;

  const spectralBridge: Platform = {
    id: 'b1',
    x: 200,
    y: 300,
    w: 140,
    h: 18,
    kind: 'silk_bridge',
    spectral: true,
  };
  const spectralBell: AnchorBell = {
    id: 'bell1',
    x: 270,
    y: 200,
    radius: 22,
    spectral: true,
    ringTimer: 0,
  };

  assert.equal(isPlatformSolid(spectralBridge, false), false);
  assert.equal(isBellActive(spectralBell, false), false);

  assert.equal(canTriggerWakeResonance(p), true);
  const fired = activateWakeResonance(p);
  assert.equal(fired, true);
  assert.equal(p.silk, 50 - PHYSICS.RESONANCE_SILK_COST);
  assert.equal(p.resonanceTimer, PHYSICS.RESONANCE_DURATION);
  assert.equal(p.canAirDash, true);

  assert.equal(isPlatformSolid(spectralBridge, true), true);
  assert.equal(isBellActive(spectralBell, true), true);
});

test('canBindHeal requires grounded state, damaged masks, and enough silk', () => {
  const p = createInitialPlayer(0, 0);
  p.grounded = true;
  p.silk = 60;
  assert.equal(canBindHeal(p), false); // full masks

  p.masks = 3;
  assert.equal(canBindHeal(p), true);

  p.grounded = false;
  assert.equal(canBindHeal(p), false);
});

test('damageEnemy handles boss phase 2 shift and KO transition', () => {
  const boss: Enemy = {
    id: 'boss',
    archetype: 'boss_vesper',
    name: 'Vesper',
    x: 400,
    y: 300,
    w: 64,
    h: 92,
    vx: 0,
    vy: 0,
    hp: 260,
    maxHp: 460,
    facing: -1,
    aiState: 'idle',
    stateTimer: 1,
    attackCooldown: 1,
    patrolMinX: 100,
    patrolMaxX: 700,
    homeX: 400,
    homeY: 300,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: true,
  };

  const hit1 = damageEnemy(boss, 50, 1);
  assert.equal(hit1.phaseShifted, true);
  assert.equal(hit1.killed, false);
  assert.equal(boss.phase, 2);
  assert.equal(boss.aiState, 'staggered');

  const hit2 = damageEnemy(boss, 300, 1);
  assert.equal(hit2.killed, true);
  assert.equal(boss.aiState, 'dying');
  assert.ok(boss.koTimer > 0);
});

test('computeVictoryScore rewards fast clear and remaining masks', () => {
  const stats: RunStats = {
    score: 1000,
    bestScore: 1000,
    elapsedSeconds: 120,
    enemiesDefeated: 8,
    pogosLanded: 4,
    wakeBurstsUsed: 3,
    damageTaken: 1,
    zoneReached: 'Gilded Bell-Sanctum',
    bossHpPct: 0,
  };
  const total = computeVictoryScore(stats, 4);
  assert.equal(total, 1000 + 120 * 8 + 4 * 150);
});

test('damageEnemy triggers dynamic boss stagger breather after consecutive hits', () => {
  const cantor: Enemy = {
    id: 'cantor',
    archetype: 'scarlet_cantor',
    name: 'Scarlet Cantor',
    x: 500,
    y: 420,
    w: 58,
    h: 92,
    vx: 0,
    vy: 0,
    hp: 380,
    maxHp: 380,
    facing: -1,
    aiState: 'idle',
    stateTimer: 1,
    attackCooldown: 1,
    patrolMinX: 60,
    patrolMaxX: 1180,
    homeX: 500,
    homeY: 420,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: true,
    staggerHits: 0,
    staggerThreshold: 3,
  };

  assert.equal(damageEnemy(cantor, 10, 1).staggered, false);
  assert.equal(damageEnemy(cantor, 10, 1).staggered, false);
  const third = damageEnemy(cantor, 10, 1);
  assert.equal(third.staggered, true);
  assert.equal(cantor.aiState, 'staggered');
  assert.equal(cantor.stateTimer, 2.0);
  assert.equal(cantor.staggerHits, 0);
});

test('decideWardenAction backsteps when crowded and queues Phase 2 roar with faster cooldowns', () => {
  const warden: Enemy = {
    id: 'boss_vesper',
    archetype: 'boss_vesper',
    name: 'The Hollow Warden',
    x: 3400,
    y: 424,
    w: 64,
    h: 96,
    vx: 0,
    vy: 0,
    hp: 420,
    maxHp: 420,
    facing: -1,
    aiState: 'idle',
    stateTimer: 0,
    attackCooldown: 0,
    patrolMinX: 3040,
    patrolMaxX: 4080,
    homeX: 3780,
    homeY: 424,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: true,
  };

  const crowded = decideWardenAction({
    boss: warden,
    distX: 90,
    nearLeftWall: false,
    nearRightWall: false,
    playerOnRight: false,
  });
  assert.equal(crowded.action, 'backstep');
  assert.equal(crowded.cdMult, 1.0);

  warden.phase = 2;
  warden.roarQueued = true;
  const phase2Roar = decideWardenAction({
    boss: warden,
    distX: 260,
    nearLeftWall: false,
    nearRightWall: false,
    playerOnRight: false,
  });
  assert.equal(phase2Roar.action, 'roar');
  assert.ok(phase2Roar.cdMult < 0.7);
});

test('decideHornetNextAttack never repeats the immediately preceding move', () => {
  const first = decideHornetNextAttack({ distX: 120, patternIdx: 0 });
  const second = decideHornetNextAttack({ distX: 120, lastMove: first, patternIdx: 0 });
  assert.notEqual(second, first);

  const far = decideHornetNextAttack({ distX: 420, lastMove: 'lunge', patternIdx: 0 });
  assert.equal(far, 'needle_throw');
});

test('isBossContactDamageActive protects player during entrance, stagger, and Hornet pauses', () => {
  const hornet: Enemy = {
    id: 'boss_lady_hornet',
    archetype: 'lady_hornet',
    name: 'Lady Hornet of the Spire',
    x: 5000,
    y: 452,
    w: 38,
    h: 68,
    vx: 0,
    vy: 0,
    hp: 360,
    maxHp: 360,
    facing: -1,
    aiState: 'entering',
    stateTimer: 1,
    attackCooldown: 0,
    patrolMinX: 4240,
    patrolMaxX: 5340,
    homeX: 5000,
    homeY: 452,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: false,
  };

  assert.equal(isBossContactDamageActive(hornet), false);
  hornet.aiState = 'idle';
  assert.equal(isBossContactDamageActive(hornet), false);
  hornet.aiState = 'telegraph';
  assert.equal(isBossContactDamageActive(hornet), false);
  hornet.aiState = 'recover';
  assert.equal(isBossContactDamageActive(hornet), false);
  hornet.aiState = 'attack';
  assert.equal(isBossContactDamageActive(hornet), true);
  hornet.aiState = 'staggered';
  assert.equal(isBossContactDamageActive(hornet), false);
});

test('resolveSlashDirection uses down_vertical pogo under Reaper/Wanderer Crests and Moss-Shell Pilgrim blocks frontal strikes', () => {
  const verticalPogo = resolveSlashDirection({
    facing: 1,
    grounded: false,
    upHeld: false,
    downHeld: true,
    pointerAimActive: false,
    playerCenterX: 100,
    playerCenterY: 100,
    aimWorldX: 200,
    aimWorldY: 100,
    pogoStyle: 'vertical',
  });
  assert.equal(verticalPogo.dir, 'down_vertical');
  assert.equal(isPogoSlash(verticalPogo.dir), true);

  const pilgrim: Enemy = {
    id: 'mp_1',
    archetype: 'moss_pilgrim',
    name: 'Moss-Shell Pilgrim',
    x: 400,
    y: 400,
    w: 44,
    h: 52,
    vx: 0,
    vy: 0,
    hp: 68,
    maxHp: 68,
    facing: -1, // facing left
    aiState: 'patrol',
    stateTimer: 0,
    attackCooldown: 0,
    patrolMinX: 300,
    patrolMaxX: 600,
    homeX: 400,
    homeY: 400,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: true,
  };

  // Frontal horizontal hit from left -> blocked!
  assert.equal(isFrontalShieldBlock(pilgrim, 360, false), true);
  // Overhead pogo from left -> bypasses shield!
  assert.equal(isFrontalShieldBlock(pilgrim, 360, true), false);
  // Rear flank from right -> bypasses shield!
  assert.equal(isFrontalShieldBlock(pilgrim, 460, false), false);
});

test('formatClearTime produces MM:SS output', () => {
  assert.equal(formatClearTime(0), '0:00');
  assert.equal(formatClearTime(65), '1:05');
  assert.equal(formatClearTime(189.6), '3:10');
});

test('computeSilkFlowMultiplier and getSilkFlowTier scale across combo thresholds', () => {
  assert.equal(computeSilkFlowMultiplier(0), 1.0);
  assert.equal(computeSilkFlowMultiplier(2), 1.0);
  assert.equal(getSilkFlowTier(2), 0);

  assert.equal(computeSilkFlowMultiplier(3), 1.25);
  assert.equal(getSilkFlowTier(3), 1);

  assert.equal(computeSilkFlowMultiplier(6), 1.5);
  assert.equal(getSilkFlowTier(6), 2);

  assert.equal(computeSilkFlowMultiplier(10), 2.0);
  assert.equal(computeSilkFlowMultiplier(18), 2.0);
  assert.equal(getSilkFlowTier(10), 3);
});

test('getEnemyActiveMeleeHitbox and isParryOverlap detect blade clashes fairly', () => {
  const charger: Enemy = {
    id: 'sc_1',
    archetype: 'spindle_charger',
    name: 'Spindle Charger',
    x: 200,
    y: 400,
    w: 44,
    h: 48,
    vx: -450,
    vy: 0,
    hp: 60,
    maxHp: 60,
    facing: -1,
    aiState: 'patrol',
    stateTimer: 0,
    attackCooldown: 0,
    patrolMinX: 100,
    patrolMaxX: 500,
    homeX: 200,
    homeY: 400,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: true,
  };

  assert.equal(getEnemyActiveMeleeHitbox(charger), null);
  assert.equal(isParryOverlap({ cx: 180, cy: 420, radius: 40 }, charger), false);

  charger.aiState = 'attack';
  const box = getEnemyActiveMeleeHitbox(charger);
  assert.ok(box !== null);
  assert.equal(isParryOverlap({ cx: 180, cy: 420, radius: 36 }, charger), true);
  assert.equal(isParryOverlap({ cx: 400, cy: 420, radius: 30 }, charger), false);

  const moth: Enemy = {
    ...charger,
    id: 'bm_1',
    archetype: 'bell_moth',
    aiState: 'attack',
  };
  assert.equal(getEnemyActiveMeleeHitbox(moth), null);
  assert.equal(PHYSICS.PARRY_HITSTOP, 0.06);
});
