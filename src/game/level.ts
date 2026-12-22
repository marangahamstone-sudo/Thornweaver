import { RELIC_WORLD_POSITIONS } from './codex';
import type {
  AnchorBell,
  CollectibleNode,
  DestructibleSurface,
  Enemy,
  GameMode,
  GrappleRing,
  LeverGate,
  LoreRelic,
  LoreTablet,
  MovingHazard,
  Platform,
  ResonanceDoor,
  ShrineBench,
} from './types';

export interface LevelData {
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  platforms: Platform[];
  bells: AnchorBell[];
  shrines: ShrineBench[];
  relics: LoreRelic[];
  destructibles: DestructibleSurface[];
  collectibles: CollectibleNode[];
  loreTablets: LoreTablet[];
  leverGates: LeverGate[];
  grappleRings: GrappleRing[];
  resonanceDoors: ResonanceDoor[];
  movingHazards: MovingHazard[];
  enemies: Enemy[];
}

export const HUB_LANDMARKS = {
  merchantX: 1095,
  merchantY: 500,
  dreamStatueX: 1225,
  dreamStatueY: 500,
} as const;

export function getZoneName(x: number): string {
  if (x < 1350) return 'The Bramble Threshold';
  if (x < 2950) return 'Suspended Choir Nave';
  if (x < 4180) return 'Gilded Bell-Sanctum';
  return 'Crimson Spire Arena';
}

export function createCathedralLevel(): LevelData {
  const platforms: Platform[] = [
    // Boundary walls
    { id: 'wall_left', x: -40, y: -320, w: 60, h: 1200, kind: 'stone' },
    { id: 'wall_right', x: 5400, y: -320, w: 80, h: 1200, kind: 'stone' },
    { id: 'ceiling_sanctum', x: 2950, y: -60, w: 2530, h: 60, kind: 'stone' },

    // ZONE 1: The Bramble Threshold (0..1350)
    // Split around x:420..560 for the Fragile Slate Secret Crypt
    { id: 'z1_floor_start', x: 20, y: 520, w: 400, h: 240, kind: 'moss', zone: 'The Bramble Threshold' },
    { id: 'z1_crypt_floor', x: 420, y: 665, w: 140, h: 105, kind: 'stone' },
    { id: 'z1_crypt_step', x: 426, y: 605, w: 50, h: 18, kind: 'stone' },
    { id: 'z1_floor_start_r', x: 560, y: 520, w: 120, h: 240, kind: 'moss', zone: 'The Bramble Threshold' },
    { id: 'z1_step_1', x: 455, y: 420, w: 140, h: 24, kind: 'stone' },

    // Small bramble pit (pogo-able or jumpable)
    { id: 'z1_bramble_1', x: 680, y: 575, w: 180, h: 35, kind: 'hazard_bramble' },
    { id: 'z1_floor_mid', x: 680, y: 610, w: 200, h: 160, kind: 'stone' },
    // Crossroads Hub (Merchant + Dream Statue live safely here)
    { id: 'z1_floor_2', x: 860, y: 500, w: 500, h: 260, kind: 'moss' },

    // Upper Wake-Word spectral bridge shortcut + Cracked Wall Mask Shard Alcove
    { id: 'z1_spectral_1', x: 700, y: 340, w: 190, h: 20, kind: 'silk_bridge', spectral: true },
    { id: 'z1_high_ledge', x: 960, y: 310, w: 360, h: 26, kind: 'stone' },
    { id: 'z1_secret_roof', x: 1130, y: 185, w: 194, h: 24, kind: 'stone' },
    { id: 'z1_secret_back', x: 1300, y: 185, w: 24, h: 130, kind: 'stone' },

    // ZONE 2: Suspended Choir Nave (1350..2950)
    { id: 'z2_chasm_brambles', x: 1360, y: 650, w: 1260, h: 45, kind: 'hazard_bramble' },
    { id: 'z2_chasm_floor', x: 1360, y: 695, w: 1260, h: 120, kind: 'stone' },

    { id: 'z2_plat_1', x: 1440, y: 460, w: 210, h: 28, kind: 'stone', zone: 'Suspended Choir Nave' },
    // Spectral silk bridge awakened by Wake Word
    { id: 'z2_spectral_bridge_1', x: 1710, y: 420, w: 210, h: 20, kind: 'silk_bridge', spectral: true },
    // Solid lower stone island (keeps route passable even while Silk recharges)
    { id: 'z2_island_low', x: 1740, y: 540, w: 160, h: 26, kind: 'stone' },

    // Harpoon Gauntlet Overhead Bramble Pogo Beam & Secret Shrine (x: 1480..2345, y: 120..240)
    { id: 'z2_gauntlet_bramble', x: 1785, y: 215, w: 92, h: 22, kind: 'hazard_bramble' },
    { id: 'z2_gauntlet_shrine', x: 2215, y: 175, w: 130, h: 24, kind: 'stone' },

    // Long bronze bridge with Spindle Charger + Moss Pilgrim
    { id: 'z2_long_bridge', x: 1970, y: 460, w: 460, h: 34, kind: 'moss' },
    // Wall-jump tower + One-Way Shortcut Bridge underneath (y: 370..470 sealed by Lever Gate)
    { id: 'z2_tower_wall', x: 2490, y: 195, w: 44, h: 175, kind: 'stone' },
    { id: 'z2_gate_bridge', x: 2430, y: 470, w: 190, h: 28, kind: 'stone' },
    { id: 'z2_spectral_perch', x: 2290, y: 270, w: 170, h: 20, kind: 'silk_bridge', spectral: true },

    // Upper Secret Cracked Wall Alcove above Choir Nave
    { id: 'z2_secret_ledge', x: 2534, y: 285, w: 210, h: 24, kind: 'stone' },
    { id: 'z2_secret_roof', x: 2620, y: 165, w: 128, h: 24, kind: 'stone' },
    { id: 'z2_secret_back', x: 2724, y: 165, w: 24, h: 120, kind: 'stone' },

    // Sanctuary Bench Ledge before Boss
    { id: 'z2_shrine_ledge', x: 2620, y: 470, w: 360, h: 290, kind: 'moss' },
    // High Stalker alcove above Shrine Bench
    { id: 'z2_upper_alcove', x: 2795, y: 310, w: 125, h: 22, kind: 'stone' },

    // ZONE 3: Gilded Bell-Sanctum Boss Arena (Room 5: 2950..4160)
    { id: 'z3_arena_floor', x: 2980, y: 520, w: 1200, h: 250, kind: 'stone', zone: 'Gilded Bell-Sanctum' },
    { id: 'z3_side_plat_l', x: 3120, y: 375, w: 150, h: 22, kind: 'silk_bridge', spectral: true },
    { id: 'z3_side_plat_r', x: 3870, y: 375, w: 150, h: 22, kind: 'silk_bridge', spectral: true },

    // ROOM 6: Crimson Spire Arena (4180..5400) — Lady Hornet of the Spire
    { id: 'z4_spire_floor', x: 4180, y: 520, w: 1220, h: 250, kind: 'stone', zone: 'Crimson Spire Arena' },
    { id: 'z4_plat_l', x: 4410, y: 365, w: 145, h: 20, kind: 'silk_bridge', spectral: true },
    { id: 'z4_plat_r', x: 5040, y: 365, w: 145, h: 20, kind: 'silk_bridge', spectral: true },
  ];

  const bells: AnchorBell[] = [
    // Zone 1 harpoon bell over brambles
    { id: 'bell_z1_1', x: 770, y: 290, radius: 22, spectral: false, ringTimer: 0 },
    // Zone 2 Choir bells across chasm
    { id: 'bell_z2_1', x: 1680, y: 270, radius: 22, spectral: false, ringTimer: 0 },
    { id: 'bell_z2_2', x: 1930, y: 260, radius: 22, spectral: true, ringTimer: 0 },
    { id: 'bell_z2_3', x: 2560, y: 195, radius: 24, spectral: false, ringTimer: 0 },
    // Room 5 Boss Sanctum overhead choir bells
    { id: 'bell_z3_l', x: 3360, y: 250, radius: 24, spectral: false, ringTimer: 0 },
    { id: 'bell_z3_r', x: 3760, y: 250, radius: 24, spectral: false, ringTimer: 0 },
    // Room 6 Crimson Spire overhead anchor bells
    { id: 'bell_z4_l', x: 4620, y: 235, radius: 22, spectral: false, ringTimer: 0 },
    { id: 'bell_z4_r', x: 4980, y: 235, radius: 22, spectral: false, ringTimer: 0 },
  ];

  const shrines: ShrineBench[] = [
    { id: 'shrine_1', x: 2760, y: 470, activated: false },
    { id: 'shrine_spire', x: 4290, y: 520, activated: false },
  ];

  const destructibles: DestructibleSurface[] = [
    {
      id: 'secret_floor_z1',
      kind: 'fragile_floor',
      x: 420,
      y: 520,
      w: 140,
      h: 22,
      hp: 1,
      maxHp: 1,
      broken: false,
      hitFlashTimer: 0,
    },
    {
      id: 'secret_wall_z1',
      kind: 'cracked_wall',
      x: 1130,
      y: 209,
      w: 28,
      h: 101,
      hp: 3,
      maxHp: 3,
      broken: false,
      hitFlashTimer: 0,
    },
    {
      id: 'secret_wall_z2',
      kind: 'cracked_wall',
      x: 2620,
      y: 189,
      w: 28,
      h: 96,
      hp: 3,
      maxHp: 3,
      broken: false,
      hitFlashTimer: 0,
    },
  ];

  const collectibles: CollectibleNode[] = [
    // 3 world Mask Shards (+1 from Mender Grindle = 4)
    { id: 'mask_shard_1', kind: 'mask_shard', x: 1228, y: 274, amount: 1, collected: false, bobPhase: 0.2 },
    { id: 'mask_shard_2', kind: 'mask_shard', x: 2265, y: 140, amount: 1, collected: false, bobPhase: 1.4 },
    { id: 'mask_shard_3', kind: 'mask_shard', x: 2860, y: 274, amount: 1, collected: false, bobPhase: 2.3 },
    // 3 world Silk Spool Fragments (+1 from Mender Grindle = 4)
    { id: 'spool_frag_1', kind: 'spool_fragment', x: 495, y: 632, amount: 1, collected: false, bobPhase: 0.8 },
    { id: 'spool_frag_2', kind: 'spool_fragment', x: 1830, y: 175, amount: 1, collected: false, bobPhase: 1.9 },
    { id: 'spool_frag_3', kind: 'spool_fragment', x: 2685, y: 252, amount: 1, collected: false, bobPhase: 2.9 },
    // World Rosary Bead caches
    { id: 'rosary_crypt', kind: 'rosary_cache', x: 530, y: 638, amount: 24, collected: false, bobPhase: 0.5 },
    { id: 'rosary_nave', kind: 'rosary_cache', x: 1565, y: 428, amount: 20, collected: false, bobPhase: 1.7 },
    { id: 'rosary_resonance_vault', kind: 'rosary_cache', x: 2048, y: 428, amount: 30, collected: false, bobPhase: 2.1 },
    { id: 'rosary_gauntlet', kind: 'rosary_cache', x: 2310, y: 142, amount: 35, collected: false, bobPhase: 2.6 },
  ];

  const loreTablets: LoreTablet[] = [
    {
      id: 'tab_threshold',
      x: 625,
      y: 520,
      title: 'Threshold Weaver Stone',
      lines: [
        'When stone hums hollow beneath thy heel, descend with the Silk Dive.',
        'The oldest threads lie buried where moss refuses to cling.',
      ],
      resonated: false,
      glowTimer: 0,
    },
    {
      id: 'tab_nave',
      x: 1510,
      y: 460,
      title: 'Hymn of the Golden Rings',
      lines: [
        'Cast thy Clawline through suspended gold to renew both breath and dash.',
        'No chasm holds a weaver who keeps tempo with the bronze wind.',
      ],
      resonated: false,
      glowTimer: 0,
    },
    {
      id: 'tab_sanctum',
      x: 2875,
      y: 470,
      title: 'Cantor’s Final Margin',
      lines: [
        'Strike the iron lever to spare future climbs across the Nave.',
        'Beyond the gilded door awaits Vesper—beyond him, the Scarlet Spire.',
      ],
      resonated: false,
      glowTimer: 0,
    },
  ];

  const leverGates: LeverGate[] = [
    {
      id: 'gate_nave_shortcut',
      leverX: 2575,
      leverY: 470,
      gateX: 2494,
      gateY: 370,
      gateW: 36,
      gateH: 100,
      opened: false,
      openProgress: 0,
    },
  ];

  const grappleRings: GrappleRing[] = [
    // Luminous Bramble Nodes suspended over spike pits & chasms
    { id: 'bramble_z1_pit', x: 770, y: 455, radius: 19, pulseTimer: 0, kind: 'bramble_node' },
    { id: 'bramble_z2_chasm_1', x: 1685, y: 395, radius: 19, pulseTimer: 0, kind: 'bramble_node' },
    { id: 'bramble_z2_chasm_2', x: 1910, y: 365, radius: 19, pulseTimer: 0, kind: 'bramble_node' },
    { id: 'bramble_z2_tower', x: 2425, y: 345, radius: 19, pulseTimer: 0, kind: 'bramble_node' },
    // Suspended Golden Choir Grapple Rings in the upper gauntlet
    { id: 'ring_gauntlet_1', x: 1495, y: 185, radius: 18, pulseTimer: 0, kind: 'gold_ring' },
    { id: 'ring_gauntlet_2', x: 1705, y: 150, radius: 18, pulseTimer: 0, kind: 'gold_ring' },
    { id: 'ring_gauntlet_3', x: 1945, y: 150, radius: 18, pulseTimer: 0, kind: 'gold_ring' },
    { id: 'ring_gauntlet_4', x: 2150, y: 148, radius: 18, pulseTimer: 0, kind: 'gold_ring' },
  ];

  const resonanceDoors: ResonanceDoor[] = [
    {
      id: 'res_door_z2_vault',
      x: 1995,
      y: 356,
      w: 22,
      h: 104,
      linkedBellId: 'bell_z2_1',
      duration: 6.5,
      openTimer: 0,
      openProgress: 0,
    },
  ];

  const movingHazards: MovingHazard[] = [
    {
      id: 'haz_pendulum_1',
      x: 1615,
      y: 175,
      originX: 1615,
      originY: 175,
      radius: 17,
      rangeX: 0,
      rangeY: 54,
      speed: 2.3,
      phase: 0.4,
    },
    {
      id: 'haz_pendulum_2',
      x: 1835,
      y: 145,
      originX: 1835,
      originY: 145,
      radius: 17,
      rangeX: 38,
      rangeY: 0,
      speed: 2.7,
      phase: 1.8,
    },
    {
      id: 'haz_pendulum_3',
      x: 2055,
      y: 168,
      originX: 2055,
      originY: 168,
      radius: 17,
      rangeX: 0,
      rangeY: 52,
      speed: 2.5,
      phase: 3.1,
    },
  ];

  const enemies: Enemy[] = [
    // Zone 1: Bramble Skitterer & Moss Pilgrim (kept safely west of Merchant/Dream Statue)
    {
      id: 'e_skit_1',
      archetype: 'skitterer',
      name: 'Bramble Skitterer',
      x: 910,
      y: 468,
      w: 36,
      h: 32,
      vx: 0,
      vy: 0,
      hp: 45,
      maxHp: 45,
      facing: -1,
      aiState: 'patrol',
      stateTimer: 0,
      attackCooldown: 0.6,
      patrolMinX: 870,
      patrolMaxX: 1030,
      homeX: 910,
      homeY: 468,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: true,
    },
    {
      id: 'e_pilgrim_1',
      archetype: 'moss_pilgrim',
      name: 'Moss-Shell Pilgrim',
      x: 280,
      y: 474,
      w: 42,
      h: 46,
      vx: 0,
      vy: 0,
      hp: 75,
      maxHp: 75,
      facing: -1,
      aiState: 'patrol',
      stateTimer: 0,
      attackCooldown: 0.9,
      patrolMinX: 210,
      patrolMaxX: 400,
      homeX: 300,
      homeY: 474,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: true,
    },
    {
      id: 'e_stalker_1',
      archetype: 'gloom_stalker',
      name: 'Gloom-Loom Stalker',
      x: 1020,
      y: 336,
      w: 38,
      h: 38,
      vx: 0,
      vy: 0,
      hp: 64,
      maxHp: 64,
      facing: -1,
      aiState: 'idle',
      stateTimer: 0,
      attackCooldown: 1.0,
      patrolMinX: 910,
      patrolMaxX: 1180,
      homeX: 1020,
      homeY: 336,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: false,
      clinging: true,
      comboStep: 0,
    },
    {
      id: 'e_hopper_1',
      archetype: 'bell_hopper',
      name: 'Gilded Bell-Hopper',
      x: 1380,
      y: 265,
      w: 38,
      h: 40,
      vx: 0,
      vy: 0,
      hp: 52,
      maxHp: 52,
      facing: -1,
      aiState: 'patrol',
      stateTimer: 0,
      attackCooldown: 1.3,
      patrolMinX: 1290,
      patrolMaxX: 1520,
      homeX: 1380,
      homeY: 265,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: false,
    },

    // Zone 2: Choir Nave guardians
    {
      id: 'e_moth_2',
      archetype: 'bell_moth',
      name: 'Choir Bell-Moth',
      x: 1640,
      y: 265,
      w: 38,
      h: 34,
      vx: 0,
      vy: 0,
      hp: 45,
      maxHp: 45,
      facing: -1,
      aiState: 'patrol',
      stateTimer: 0,
      attackCooldown: 1.4,
      patrolMinX: 1460,
      patrolMaxX: 1860,
      homeX: 1640,
      homeY: 265,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: false,
    },
    {
      id: 'e_hopper_2',
      archetype: 'bell_hopper',
      name: 'Gilded Bell-Hopper',
      x: 1830,
      y: 310,
      w: 38,
      h: 40,
      vx: 0,
      vy: 0,
      hp: 52,
      maxHp: 52,
      facing: -1,
      aiState: 'patrol',
      stateTimer: 0,
      attackCooldown: 1.5,
      patrolMinX: 1710,
      patrolMaxX: 1960,
      homeX: 1830,
      homeY: 310,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: false,
    },
    {
      id: 'e_pilgrim_2',
      archetype: 'moss_pilgrim',
      name: 'Moss-Shell Pilgrim',
      x: 2050,
      y: 414,
      w: 42,
      h: 46,
      vx: 0,
      vy: 0,
      hp: 75,
      maxHp: 75,
      facing: -1,
      aiState: 'patrol',
      stateTimer: 0,
      attackCooldown: 0.9,
      patrolMinX: 1985,
      patrolMaxX: 2220,
      homeX: 2050,
      homeY: 414,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: true,
    },
    {
      id: 'e_charger_1',
      archetype: 'spindle_charger',
      name: 'Spindle Charger',
      x: 2260,
      y: 412,
      w: 48,
      h: 48,
      vx: 0,
      vy: 0,
      hp: 85,
      maxHp: 85,
      facing: -1,
      aiState: 'patrol',
      stateTimer: 0,
      attackCooldown: 1.0,
      patrolMinX: 2000,
      patrolMaxX: 2390,
      homeX: 2260,
      homeY: 412,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: true,
    },
    {
      id: 'e_pod_1',
      archetype: 'weaver_pod',
      name: 'Loom Weaver-Pod',
      x: 2060,
      y: 350,
      w: 36,
      h: 40,
      vx: 0,
      vy: 0,
      hp: 50,
      maxHp: 50,
      facing: -1,
      aiState: 'idle',
      stateTimer: 0,
      attackCooldown: 1.8,
      patrolMinX: 2060,
      patrolMaxX: 2060,
      homeX: 2060,
      homeY: 350,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: false,
    },
    {
      id: 'e_stalker_2',
      archetype: 'gloom_stalker',
      name: 'Gloom-Loom Stalker',
      x: 2365,
      y: 290,
      w: 38,
      h: 38,
      vx: 0,
      vy: 0,
      hp: 64,
      maxHp: 64,
      facing: -1,
      aiState: 'idle',
      stateTimer: 0,
      attackCooldown: 1.1,
      patrolMinX: 2210,
      patrolMaxX: 2430,
      homeX: 2365,
      homeY: 290,
      hitFlashTimer: 0,
      koTimer: 0,
      phase: 1,
      attackPatternIdx: 0,
      aimAngle: 0,
      grounded: false,
      clinging: true,
      comboStep: 0,
    },

    // Room 5: Boss — The Hollow Warden
    {
      id: 'boss_vesper',
      archetype: 'boss_vesper',
      name: 'The Hollow Warden',
      x: 3780,
      y: 424,
      w: 64,
      h: 96,
      vx: 0,
      vy: 0,
      hp: 420,
      maxHp: 420,
      facing: -1,
      aiState: 'idle',
      stateTimer: 0.8,
      attackCooldown: 1.0,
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
      staggerHits: 0,
      staggerThreshold: 9,
      subAction: 'none',
    },

    // Room 6: Second Boss — Lady Hornet of the Spire
    createLadyHornetBossEnemy(5060, 452, 4240, 5340),
  ];

  const relics: LoreRelic[] = RELIC_WORLD_POSITIONS.map((pos, idx) => ({
    id: pos.id,
    x: pos.x,
    y: pos.y,
    collected: false,
    bobPhase: idx * 1.3,
  }));

  return {
    width: 5420,
    height: 760,
    spawnX: 140,
    spawnY: 468,
    platforms,
    bells,
    shrines,
    relics,
    destructibles,
    collectibles,
    loreTablets,
    leverGates,
    grappleRings,
    resonanceDoors,
    movingHazards,
    enemies,
  };
}

export function createVesperBossEnemy(
  x: number,
  y: number,
  minX: number,
  maxX: number,
  isDream = false
): Enemy {
  return {
    id: isDream ? 'boss_dream_vesper' : 'boss_vesper',
    archetype: 'boss_vesper',
    name: isDream ? 'Dream Echo: Hollow Warden' : 'The Hollow Warden',
    x,
    y,
    w: 64,
    h: 96,
    vx: 0,
    vy: 0,
    hp: isDream ? 480 : 420,
    maxHp: isDream ? 480 : 420,
    facing: -1,
    aiState: 'idle',
    stateTimer: 0.75,
    attackCooldown: 0.9,
    patrolMinX: minX,
    patrolMaxX: maxX,
    homeX: x,
    homeY: y,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: true,
    staggerHits: 0,
    staggerThreshold: 9,
    isDreamVariant: isDream,
    subAction: 'none',
  };
}

export function createLadyHornetBossEnemy(
  x: number,
  y: number,
  minX: number,
  maxX: number
): Enemy {
  return {
    id: 'boss_lady_hornet',
    archetype: 'lady_hornet',
    name: 'Lady Hornet of the Spire',
    x,
    y: y - 340,
    w: 38,
    h: 68,
    vx: 0,
    vy: 0,
    hp: 360,
    maxHp: 360,
    facing: -1,
    aiState: 'entering',
    stateTimer: 1.35,
    attackCooldown: 0.7,
    patrolMinX: minX,
    patrolMaxX: maxX,
    homeX: x,
    homeY: y,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: false,
    staggerHits: 0,
    staggerThreshold: 9,
    subAction: 'none',
    entranceStartY: y - 340,
  };
}

export function createScarletCantorBossEnemy(
  x: number,
  y: number,
  minX: number,
  maxX: number
): Enemy {
  return {
    id: 'boss_scarlet_cantor',
    archetype: 'scarlet_cantor',
    name: 'Scarlet Cantor, Wick-Bearer',
    x,
    y,
    w: 58,
    h: 92,
    vx: 0,
    vy: 0,
    hp: 380,
    maxHp: 380,
    facing: -1,
    aiState: 'idle',
    stateTimer: 0.65,
    attackCooldown: 0.85,
    patrolMinX: minX,
    patrolMaxX: maxX,
    homeX: x,
    homeY: y,
    hitFlashTimer: 0,
    koTimer: 0,
    phase: 1,
    attackPatternIdx: 0,
    aimAngle: 0,
    grounded: true,
    staggerHits: 0,
    staggerThreshold: 8,
  };
}

export function createArenaLevel(mode: Exclude<GameMode, 'expedition'>): LevelData {
  const platforms: Platform[] = [
    { id: 'arena_wall_l', x: -60, y: -220, w: 80, h: 1000, kind: 'stone' },
    { id: 'arena_wall_r', x: 1220, y: -220, w: 120, h: 1000, kind: 'stone' },
    { id: 'arena_ceil', x: -60, y: -60, w: 1400, h: 60, kind: 'stone' },
    {
      id: 'arena_floor',
      x: -20,
      y: 520,
      w: 1360,
      h: 250,
      kind: 'stone',
      zone:
        mode === 'crimson_spire'
          ? 'Crimson Spire Arena'
          : mode === 'pantheon'
            ? 'Godhome Pantheon'
            : 'Sanctum Trial',
    },
    { id: 'arena_plat_l', x: 185, y: 375, w: 155, h: 22, kind: 'silk_bridge', spectral: true },
    { id: 'arena_plat_r', x: 900, y: 375, w: 155, h: 22, kind: 'silk_bridge', spectral: true },
  ];

  const bells: AnchorBell[] = [
    { id: 'arena_bell_l', x: 420, y: 245, radius: 24, spectral: false, ringTimer: 0 },
    { id: 'arena_bell_r', x: 820, y: 245, radius: 24, spectral: false, ringTimer: 0 },
  ];

  const shrines: ShrineBench[] = [
    { id: 'arena_shrine', x: 112, y: 520, activated: true },
  ];

  let enemies: Enemy[];
  if (mode === 'dream_vesper') {
    enemies = [createVesperBossEnemy(860, 424, 60, 1180, true)];
  } else if (mode === 'scarlet_cantor') {
    enemies = [createScarletCantorBossEnemy(880, 428, 60, 1180)];
  } else if (mode === 'crimson_spire') {
    enemies = [createLadyHornetBossEnemy(880, 452, 60, 1180)];
  } else {
    // Pantheon Boss Rush Stage 1: The Hollow Warden (full boss fight)
    enemies = [createVesperBossEnemy(880, 424, 60, 1180, false)];
  }

  return {
    width: 1240,
    height: 760,
    spawnX: 200,
    spawnY: 468,
    platforms,
    bells,
    shrines,
    relics: [],
    destructibles: [],
    collectibles: [],
    loreTablets: [],
    leverGates: [],
    grappleRings: [],
    resonanceDoors: [],
    movingHazards: [],
    enemies,
  };
}
