import { BELLWAY_DEFINITIONS } from './campaign';
import { createLadyHornetBossEnemy } from './level';
import type {
  BiomeId,
  Enemy,
  Platform,
  RoomDef,
  RoomPortal,
} from './types';

export interface BiomePalette {
  id: BiomeId;
  name: string;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  stoneTint: string;
  stoneBorder: string;
  mossColor: string;
  lanternInner: string;
  lanternMid: string;
  lanternRim: string;
  mapFill: string;
  mapStroke: string;
  accent: string;
}

export const BIOME_PALETTES: Record<BiomeId, BiomePalette> = {
  mossy_grotto: {
    id: 'mossy_grotto',
    name: 'Mossy Grotto',
    skyTop: '#0b1017',
    skyBottom: '#131d22',
    fogColor: 'rgba(18, 36, 32, 0.34)',
    stoneTint: 'rgba(24, 34, 38, 0.30)',
    stoneBorder: 'rgba(94, 132, 112, 0.35)',
    mossColor: '#3f734a',
    lanternInner: 'rgba(255, 210, 128, 0.32)',
    lanternMid: 'rgba(232, 148, 66, 0.14)',
    lanternRim: '#ffd88a',
    mapFill: '#173026',
    mapStroke: '#34d399',
    accent: '#4ade80',
  },
  whispering_foundry: {
    id: 'whispering_foundry',
    name: 'Whispering Foundry',
    skyTop: '#140c0a',
    skyBottom: '#23130d',
    fogColor: 'rgba(54, 22, 10, 0.36)',
    stoneTint: 'rgba(46, 26, 18, 0.36)',
    stoneBorder: 'rgba(218, 122, 54, 0.42)',
    mossColor: '#8f4722',
    lanternInner: 'rgba(255, 168, 86, 0.36)',
    lanternMid: 'rgba(230, 88, 34, 0.16)',
    lanternRim: '#ffb067',
    mapFill: '#331d13',
    mapStroke: '#f59e0b',
    accent: '#fb923c',
  },
  weeping_aqueducts: {
    id: 'weeping_aqueducts',
    name: 'Weeping Aqueducts',
    skyTop: '#08101b',
    skyBottom: '#102032',
    fogColor: 'rgba(14, 38, 66, 0.38)',
    stoneTint: 'rgba(22, 42, 68, 0.34)',
    stoneBorder: 'rgba(98, 162, 214, 0.40)',
    mossColor: '#2c6882',
    lanternInner: 'rgba(130, 212, 255, 0.34)',
    lanternMid: 'rgba(56, 142, 214, 0.15)',
    lanternRim: '#8ad8ff',
    mapFill: '#13263a',
    mapStroke: '#38bdf8',
    accent: '#38bdf8',
  },
  pale_citadel: {
    id: 'pale_citadel',
    name: 'The Pale Citadel',
    skyTop: '#11101a',
    skyBottom: '#1c1a2a',
    fogColor: 'rgba(48, 42, 66, 0.32)',
    stoneTint: 'rgba(64, 58, 76, 0.28)',
    stoneBorder: 'rgba(242, 201, 109, 0.45)',
    mossColor: '#c8a75e',
    lanternInner: 'rgba(255, 240, 196, 0.36)',
    lanternMid: 'rgba(242, 201, 109, 0.16)',
    lanternRim: '#fae3a2',
    mapFill: '#292338',
    mapStroke: '#f2c96d',
    accent: '#f2c96d',
  },
};

function makeBoundaryWalls(width: number, portals: RoomPortal[], sealTop = false): Platform[] {
  const walls: Platform[] = [];
  const leftPortals = portals.filter((p) => p.direction === 'left').sort((a, b) => a.y - b.y);
  const rightPortals = portals.filter((p) => p.direction === 'right').sort((a, b) => a.y - b.y);

  const buildSide = (side: 'left' | 'right', x: number, w: number, list: RoomPortal[]) => {
    let curY = -240;
    for (const p of list) {
      if (p.y > curY) {
        walls.push({
          id: `bwall_${side}_${curY}`,
          x,
          y: curY,
          w,
          h: p.y - curY,
          kind: 'stone',
        });
      }
      curY = Math.max(curY, p.y + p.h);
    }
    if (curY < 900) {
      walls.push({
        id: `bwall_${side}_end`,
        x,
        y: curY,
        w,
        h: 900 - curY,
        kind: 'stone',
      });
    }
  };

  buildSide('left', -50, 62, leftPortals);
  buildSide('right', width - 12, 62, rightPortals);
  if (sealTop) {
    walls.push({ id: 'bwall_ceil', x: -50, y: -60, w: width + 100, h: 60, kind: 'stone' });
  }
  return walls;
}

function makeEnemy(
  id: string,
  archetype: Enemy['archetype'],
  name: string,
  x: number,
  y: number,
  minX: number,
  maxX: number,
  hp: number,
  extra?: Partial<Enemy>
): Enemy {
  const dims: Record<Enemy['archetype'], { w: number; h: number; grounded: boolean }> = {
    skitterer: { w: 36, h: 32, grounded: true },
    moss_pilgrim: { w: 42, h: 46, grounded: true },
    bell_moth: { w: 38, h: 34, grounded: false },
    bell_hopper: { w: 38, h: 40, grounded: false },
    spindle_charger: { w: 48, h: 48, grounded: true },
    weaver_pod: { w: 36, h: 40, grounded: false },
    gloom_stalker: { w: 38, h: 38, grounded: false },
    boss_moss_mother: { w: 74, h: 74, grounded: false },
    boss_forge_overseer: { w: 78, h: 102, grounded: true },
    boss_vesper: { w: 64, h: 96, grounded: true },
    scarlet_cantor: { w: 58, h: 92, grounded: true },
    lady_hornet: { w: 38, h: 68, grounded: false },
    boss_grand_weaver: { w: 68, h: 104, grounded: false },
  };
  const d = dims[archetype];
  return {
    id,
    archetype,
    name,
    x,
    y,
    w: d.w,
    h: d.h,
    vx: 0,
    vy: 0,
    hp,
    maxHp: hp,
    facing: -1,
    aiState: archetype === 'weaver_pod' || archetype === 'gloom_stalker' ? 'idle' : 'patrol',
    stateTimer: 0,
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
    grounded: d.grounded,
    ...extra,
  };
}

export function createWorldRooms(): RoomDef[] {
  const bellwayByRoom = new Map(BELLWAY_DEFINITIONS.map((b) => [b.roomId, b]));

  const buildRoom = (cfg: {
    id: string;
    index: number;
    biome: BiomeId;
    name: string;
    width: number;
    height?: number;
    spawnX: number;
    spawnY: number;
    mapRect: { col: number; row: number; w: number; h: number };
    platforms: Platform[];
    portals: RoomPortal[];
    sealTop?: boolean;
    bells?: RoomDef['bells'];
    shrines?: RoomDef['shrines'];
    relics?: RoomDef['relics'];
    destructibles?: RoomDef['destructibles'];
    collectibles?: RoomDef['collectibles'];
    loreTablets?: RoomDef['loreTablets'];
    leverGates?: RoomDef['leverGates'];
    grappleRings?: RoomDef['grappleRings'];
    movingHazards?: RoomDef['movingHazards'];
    movingPlatforms?: RoomDef['movingPlatforms'];
    steamVents?: RoomDef['steamVents'];
    magmaGates?: RoomDef['magmaGates'];
    wishBoard?: RoomDef['wishBoard'];
    lostFleas?: RoomDef['lostFleas'];
    weaverBells?: RoomDef['weaverBells'];
    flowerShrine?: RoomDef['flowerShrine'];
    citadelElevator?: RoomDef['citadelElevator'];
    silkTrial?: RoomDef['silkTrial'];
    enemies?: RoomDef['enemies'];
    hasMerchant?: boolean;
    hasDreamStatue?: boolean;
    hasRain?: boolean;
  }): RoomDef => {
    const bw = bellwayByRoom.get(cfg.id);
    return {
      id: cfg.id,
      index: cfg.index,
      biome: cfg.biome,
      name: cfg.name,
      width: cfg.width,
      height: cfg.height ?? 760,
      spawnX: cfg.spawnX,
      spawnY: cfg.spawnY,
      mapRect: cfg.mapRect,
      platforms: [...makeBoundaryWalls(cfg.width, cfg.portals, cfg.sealTop), ...cfg.platforms],
      bells: cfg.bells ?? [],
      shrines: cfg.shrines ?? [],
      relics: cfg.relics ?? [],
      destructibles: cfg.destructibles ?? [],
      collectibles: cfg.collectibles ?? [],
      loreTablets: cfg.loreTablets ?? [],
      leverGates: cfg.leverGates ?? [],
      grappleRings: cfg.grappleRings ?? [],
      movingHazards: cfg.movingHazards ?? [],
      movingPlatforms: cfg.movingPlatforms ?? [],
      steamVents: cfg.steamVents ?? [],
      magmaGates: cfg.magmaGates ?? [],
      bellwayStation: bw
        ? { id: bw.id, biome: bw.biome, name: bw.name, x: bw.x, y: bw.y, unlockCost: bw.unlockCost }
        : undefined,
      wishBoard: cfg.wishBoard,
      lostFleas: cfg.lostFleas ?? [],
      weaverBells: cfg.weaverBells ?? [],
      flowerShrine: cfg.flowerShrine,
      citadelElevator: cfg.citadelElevator,
      silkTrial: cfg.silkTrial,
      enemies: cfg.enemies ?? [],
      portals: cfg.portals,
      hasMerchant: cfg.hasMerchant,
      hasDreamStatue: cfg.hasDreamStatue,
      hasRain: cfg.hasRain,
    };
  };

  // ================= BIOME 1: MOSSY GROTTO (Rooms 1-5) =================
  const room1 = buildRoom({
    id: 'room_1',
    index: 1,
    biome: 'mossy_grotto',
    name: 'Threshold Crossing',
    width: 1320,
    spawnX: 110,
    spawnY: 468,
    mapRect: { col: 0, row: 2, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r1_e',
        x: 1270,
        y: 390,
        w: 50,
        h: 130,
        targetRoomId: 'room_2',
        targetX: 68,
        targetY: 454,
        label: "Pilgrim's Crossroads",
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r1_floor_l', x: 0, y: 520, w: 460, h: 250, kind: 'moss', zone: 'Threshold Crossing' },
      { id: 'r1_crypt_floor', x: 460, y: 665, w: 160, h: 105, kind: 'stone' },
      { id: 'r1_crypt_step', x: 468, y: 600, w: 54, h: 18, kind: 'stone' },
      { id: 'r1_floor_r', x: 620, y: 520, w: 700, h: 250, kind: 'moss' },
      { id: 'r1_step_1', x: 470, y: 405, w: 150, h: 22, kind: 'stone' },
      { id: 'r1_high_plat', x: 870, y: 390, w: 180, h: 22, kind: 'stone' },
    ],
    destructibles: [
      {
        id: 'secret_floor_z1',
        kind: 'fragile_floor',
        x: 460,
        y: 520,
        w: 160,
        h: 22,
        hp: 1,
        maxHp: 1,
        broken: false,
        hitFlashTimer: 0,
      },
    ],
    collectibles: [
      { id: 'spool_frag_1', kind: 'spool_fragment', x: 540, y: 632, amount: 1, collected: false, bobPhase: 0.6 },
      { id: 'rosary_r1', kind: 'rosary_cache', x: 590, y: 638, amount: 24, collected: false, bobPhase: 1.3 },
    ],
    lostFleas: [
      { id: 'flea_1', name: 'Crypt Moss-Flea', x: 500, y: 636, rescued: false, bobPhase: 0.3, roomId: 'room_1' },
    ],
    relics: [{ id: 'relic_bramble_slip', x: 355, y: 486, collected: false, bobPhase: 0 }],
    loreTablets: [
      {
        id: 'tab_threshold',
        x: 720,
        y: 520,
        title: 'Threshold Weaver Stone',
        lines: [
          'When slate hums hollow beneath thy heel, descend with Silk Dive [S + G].',
          'Seek the Bellway, Wish Board, and Merchant east in Pilgrim’s Crossroads.',
        ],
        resonated: false,
        glowTimer: 0,
      },
    ],
    enemies: [
      makeEnemy('r1_pilgrim', 'moss_pilgrim', 'Moss-Shell Pilgrim', 880, 474, 770, 1140, 72),
      makeEnemy('r1_skit', 'skitterer', 'Bramble Skitterer', 270, 488, 180, 420, 45),
    ],
  });

  const room2 = buildRoom({
    id: 'room_2',
    index: 2,
    biome: 'mossy_grotto',
    name: "Pilgrim's Crossroads",
    width: 1460,
    spawnX: 740,
    spawnY: 454,
    mapRect: { col: 1, row: 2, w: 1, h: 1 },
    hasMerchant: true,
    hasDreamStatue: true,
    portals: [
      {
        id: 'p_r2_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_1',
        targetX: 1205,
        targetY: 472,
        label: 'Threshold Crossing',
        direction: 'left',
      },
      {
        id: 'p_r2_e',
        x: 1412,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_3',
        targetX: 68,
        targetY: 454,
        label: 'Bramble Canopy',
        direction: 'right',
      },
      {
        id: 'p_r2_shortcut',
        x: 1180,
        y: 120,
        w: 74,
        h: 95,
        targetRoomId: 'room_14',
        targetX: 90,
        targetY: 454,
        label: 'Aqueduct Floodgate',
        direction: 'up',
      },
    ],
    platforms: [
      { id: 'r2_floor', x: 0, y: 500, w: 1460, h: 270, kind: 'moss', zone: "Pilgrim's Crossroads" },
      { id: 'r2_spectral', x: 780, y: 350, w: 175, h: 20, kind: 'silk_bridge', spectral: true },
      { id: 'r2_high_ledge', x: 1000, y: 295, w: 360, h: 24, kind: 'stone' },
      { id: 'r2_secret_roof', x: 1150, y: 175, w: 210, h: 22, kind: 'stone' },
      { id: 'r2_secret_back', x: 1336, y: 175, w: 24, h: 125, kind: 'stone' },
      { id: 'r2_shortcut_ledge', x: 1140, y: 215, w: 160, h: 20, kind: 'stone' },
    ],
    shrines: [{ id: 'shrine_hub', x: 740, y: 500, activated: true }],
    wishBoard: { id: 'hub_wish_board', x: 560, y: 500 },
    flowerShrine: { id: 'hub_flower_source', kind: 'source', x: 650, y: 500 },
    destructibles: [
      {
        id: 'secret_wall_z1',
        kind: 'cracked_wall',
        x: 1150,
        y: 197,
        w: 28,
        h: 98,
        hp: 3,
        maxHp: 3,
        broken: false,
        hitFlashTimer: 0,
      },
    ],
    collectibles: [
      { id: 'mask_shard_1', kind: 'mask_shard', x: 1265, y: 262, amount: 1, collected: false, bobPhase: 0.4 },
    ],
    relics: [{ id: 'relic_chime_shard', x: 1060, y: 262, collected: false, bobPhase: 1.1 }],
    bells: [{ id: 'bell_r2_1', x: 890, y: 290, radius: 22, spectral: false, ringTimer: 0 }],
    enemies: [],
  });

  const room3 = buildRoom({
    id: 'room_3',
    index: 3,
    biome: 'mossy_grotto',
    name: 'Bramble Canopy & Rings',
    width: 1480,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 2, row: 2, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r3_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_2',
        targetX: 1345,
        targetY: 454,
        label: "Pilgrim's Crossroads",
        direction: 'left',
      },
      {
        id: 'p_r3_e',
        x: 1432,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_4',
        targetX: 68,
        targetY: 454,
        label: 'Hanging Choir Vault',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r3_floor_l', x: 0, y: 500, w: 320, h: 270, kind: 'moss', zone: 'Bramble Canopy' },
      { id: 'r3_bramble_pit', x: 320, y: 635, w: 800, h: 40, kind: 'hazard_bramble' },
      { id: 'r3_pit_floor', x: 320, y: 675, w: 800, h: 100, kind: 'stone' },
      { id: 'r3_mid_island', x: 640, y: 495, w: 185, h: 26, kind: 'moss' },
      { id: 'r3_floor_r', x: 1120, y: 500, w: 360, h: 270, kind: 'moss' },
      // Upper secret alcove housing Lost Flea #2
      { id: 'r3_secret_ledge', x: 1060, y: 245, w: 280, h: 24, kind: 'stone' },
      { id: 'r3_secret_roof', x: 1140, y: 125, w: 200, h: 22, kind: 'stone' },
      { id: 'r3_secret_back', x: 1316, y: 125, w: 24, h: 120, kind: 'stone' },
    ],
    grappleRings: [
      { id: 'ring_r3_1', x: 430, y: 360, radius: 18, pulseTimer: 0 },
      { id: 'ring_r3_2', x: 930, y: 350, radius: 18, pulseTimer: 0 },
      { id: 'ring_r3_3', x: 980, y: 215, radius: 18, pulseTimer: 0 },
    ],
    bells: [
      { id: 'bell_r3_1', x: 530, y: 410, radius: 22, spectral: false, ringTimer: 0 },
      { id: 'bell_r3_2', x: 830, y: 390, radius: 22, spectral: true, ringTimer: 0 },
    ],
    destructibles: [
      {
        id: 'secret_wall_r3',
        kind: 'cracked_wall',
        x: 1140,
        y: 147,
        w: 28,
        h: 98,
        hp: 3,
        maxHp: 3,
        broken: false,
        hitFlashTimer: 0,
      },
    ],
    collectibles: [
      { id: 'rosary_r3', kind: 'rosary_cache', x: 730, y: 460, amount: 22, collected: false, bobPhase: 0.9 },
    ],
    lostFleas: [
      { id: 'flea_2', name: 'Canopy Ring-Flea', x: 1250, y: 210, rescued: false, bobPhase: 1.1, roomId: 'room_3' },
    ],
    enemies: [
      makeEnemy('r3_moth_1', 'bell_moth', 'Choir Bell-Moth', 520, 290, 360, 740, 45),
      makeEnemy('r3_hopper_1', 'bell_hopper', 'Gilded Bell-Hopper', 920, 280, 760, 1140, 52),
      makeEnemy('r3_skit_r', 'skitterer', 'Bramble Skitterer', 1240, 468, 1145, 1380, 45),
    ],
  });

  const room4 = buildRoom({
    id: 'room_4',
    index: 4,
    biome: 'mossy_grotto',
    name: 'Hanging Choir Vault',
    width: 1500,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 3, row: 2, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r4_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_3',
        targetX: 1370,
        targetY: 454,
        label: 'Bramble Canopy',
        direction: 'left',
      },
      {
        id: 'p_r4_e',
        x: 1452,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_5',
        targetX: 72,
        targetY: 472,
        label: "Moss Mother's Bower",
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r4_floor_l', x: 0, y: 500, w: 340, h: 270, kind: 'stone', zone: 'Hanging Choir Vault' },
      { id: 'r4_bridge', x: 390, y: 470, w: 500, h: 32, kind: 'moss' },
      { id: 'r4_gate_wall', x: 960, y: 215, w: 40, h: 175, kind: 'stone' },
      { id: 'r4_floor_r', x: 890, y: 500, w: 610, h: 270, kind: 'stone' },
      // Spectral perches leading up to Weaver Bell #1 ("Bell of Dew")
      { id: 'r4_spec_1', x: 520, y: 335, w: 160, h: 20, kind: 'silk_bridge', spectral: true },
      { id: 'r4_spec_2', x: 750, y: 255, w: 170, h: 20, kind: 'silk_bridge', spectral: true },
      { id: 'r4_bell_alcove', x: 1030, y: 215, w: 230, h: 24, kind: 'stone' },
    ],
    leverGates: [
      {
        id: 'gate_nave_shortcut',
        leverX: 1060,
        leverY: 500,
        gateX: 962,
        gateY: 390,
        gateW: 36,
        gateH: 110,
        opened: false,
        openProgress: 0,
      },
    ],
    weaverBells: [
      { id: 'wbell_dew', name: 'Weaver Bell of Dew', x: 1150, y: 176, collected: false, bobPhase: 0.4, roomId: 'room_4' },
    ],
    relics: [{ id: 'relic_spindle_seal', x: 830, y: 220, collected: false, bobPhase: 1.5 }],
    loreTablets: [
      {
        id: 'tab_nave',
        x: 240,
        y: 500,
        title: 'Hymn of the Golden Rings',
        lines: [
          'Awaken [Q] spectral bridges to reach the Bell of Dew suspended overhead.',
          'Strike iron levers to hold return gates open across the Vault.',
        ],
        resonated: false,
        glowTimer: 0,
      },
    ],
    bells: [{ id: 'bell_r4_1', x: 965, y: 155, radius: 22, spectral: false, ringTimer: 0 }],
    enemies: [
      makeEnemy('r4_charger', 'spindle_charger', 'Spindle Charger', 640, 422, 420, 860, 85),
      makeEnemy('r4_pod', 'weaver_pod', 'Loom Weaver-Pod', 540, 405, 540, 540, 50),
      makeEnemy('r4_stalker', 'gloom_stalker', 'Gloom-Loom Stalker', 1140, 239, 1020, 1280, 64, {
        clinging: true,
        comboStep: 0,
      }),
    ],
  });

  const room5 = buildRoom({
    id: 'room_5',
    index: 5,
    biome: 'mossy_grotto',
    name: "Moss Mother's Bower",
    width: 1380,
    spawnX: 90,
    spawnY: 472,
    mapRect: { col: 4, row: 2, w: 1, h: 1 },
    sealTop: true,
    portals: [
      {
        id: 'p_r5_w',
        x: 0,
        y: 390,
        w: 44,
        h: 130,
        targetRoomId: 'room_4',
        targetX: 1390,
        targetY: 454,
        label: 'Hanging Choir Vault',
        direction: 'left',
      },
      {
        id: 'p_r5_e',
        x: 1332,
        y: 390,
        w: 48,
        h: 130,
        targetRoomId: 'room_6',
        targetX: 72,
        targetY: 454,
        label: 'Whispering Foundry',
        direction: 'right',
        requiresWallCling: true,
      },
    ],
    platforms: [
      { id: 'r5_floor', x: 0, y: 520, w: 1380, h: 250, kind: 'moss', zone: "Moss Mother's Bower" },
      { id: 'r5_plat_l', x: 310, y: 380, w: 150, h: 20, kind: 'silk_bridge', spectral: true },
      { id: 'r5_plat_r', x: 920, y: 380, w: 150, h: 20, kind: 'silk_bridge', spectral: true },
    ],
    shrines: [{ id: 'shrine_grotto_boss', x: 165, y: 520, activated: false }],
    bells: [{ id: 'bell_r5_c', x: 690, y: 240, radius: 24, spectral: false, ringTimer: 0 }],
    enemies: [
      makeEnemy('boss_moss_mother', 'boss_moss_mother', 'Moss Mother', 950, 290, 230, 1260, 280, {
        staggerThreshold: 8,
        subAction: 'none',
      }),
    ],
  });

  // ================= BIOME 2: WHISPERING FOUNDRY (Rooms 6-10) =================
  const room6 = buildRoom({
    id: 'room_6',
    index: 6,
    biome: 'whispering_foundry',
    name: 'Smelter Descent',
    width: 1420,
    spawnX: 90,
    spawnY: 454,
    mapRect: { col: 4, row: 3, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r6_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_5',
        targetX: 1270,
        targetY: 472,
        label: "Moss Mother's Bower",
        direction: 'left',
      },
      {
        id: 'p_r6_e',
        x: 1372,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_7',
        targetX: 72,
        targetY: 454,
        label: 'Steamworks Viaduct',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r6_floor_l', x: 0, y: 500, w: 540, h: 270, kind: 'stone', zone: 'Smelter Descent' },
      { id: 'r6_slag_pit', x: 540, y: 650, w: 320, h: 35, kind: 'hazard_bramble' },
      { id: 'r6_slag_floor', x: 540, y: 685, w: 320, h: 90, kind: 'stone' },
      { id: 'r6_high_bridge', x: 640, y: 310, w: 230, h: 24, kind: 'stone' },
      { id: 'r6_wall_shaft', x: 900, y: 200, w: 36, h: 170, kind: 'stone' },
      { id: 'r6_floor_r', x: 860, y: 500, w: 560, h: 270, kind: 'stone' },
    ],
    steamVents: [
      { id: 'vent_r6_1', x: 548, y: 260, w: 72, h: 390, liftVy: -420 },
    ],
    collectibles: [
      { id: 'rosary_r6', kind: 'rosary_cache', x: 750, y: 276, amount: 26, collected: false, bobPhase: 0.5 },
    ],
    enemies: [
      makeEnemy('r6_moth', 'bell_moth', 'Cinder Bell-Moth', 760, 220, 560, 960, 52),
      makeEnemy('r6_pilgrim', 'moss_pilgrim', 'Slag-Shell Pilgrim', 1080, 454, 930, 1290, 82),
    ],
  });

  const room7 = buildRoom({
    id: 'room_7',
    index: 7,
    biome: 'whispering_foundry',
    name: 'Steamworks Viaduct',
    width: 1520,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 5, row: 3, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r7_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_6',
        targetX: 1310,
        targetY: 454,
        label: 'Smelter Descent',
        direction: 'left',
      },
      {
        id: 'p_r7_e',
        x: 1472,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_8',
        targetX: 72,
        targetY: 454,
        label: 'Magma Sluice',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r7_floor_l', x: 0, y: 500, w: 280, h: 270, kind: 'stone', zone: 'Steamworks Viaduct' },
      { id: 'r7_slag', x: 280, y: 650, w: 960, h: 35, kind: 'hazard_bramble' },
      { id: 'r7_slag_base', x: 280, y: 685, w: 960, h: 90, kind: 'stone' },
      { id: 'r7_mid_pier', x: 700, y: 455, w: 155, h: 24, kind: 'stone' },
      { id: 'r7_high_flea', x: 710, y: 185, w: 140, h: 22, kind: 'stone' },
      { id: 'r7_floor_r', x: 1240, y: 500, w: 280, h: 270, kind: 'stone' },
    ],
    movingPlatforms: [
      {
        id: 'mplat_r7_1',
        x: 420,
        y: 470,
        w: 115,
        h: 20,
        originX: 430,
        originY: 470,
        rangeX: 115,
        rangeY: 0,
        speed: 1.5,
        phase: 0,
        dx: 0,
        dy: 0,
        kind: 'iron_cog',
      },
      {
        id: 'mplat_r7_2',
        x: 1020,
        y: 440,
        w: 115,
        h: 20,
        originX: 1030,
        originY: 440,
        rangeX: 0,
        rangeY: 75,
        speed: 1.7,
        phase: 1.1,
        dx: 0,
        dy: 0,
        kind: 'iron_cog',
      },
    ],
    steamVents: [
      { id: 'vent_r7_1', x: 610, y: 200, w: 68, h: 450, liftVy: -440 },
      { id: 'vent_r7_2', x: 885, y: 220, w: 68, h: 430, liftVy: -430 },
    ],
    grappleRings: [
      { id: 'ring_r7_1', x: 780, y: 285, radius: 18, pulseTimer: 0 },
    ],
    collectibles: [
      { id: 'spool_frag_2', kind: 'spool_fragment', x: 780, y: 420, amount: 1, collected: false, bobPhase: 1.2 },
    ],
    lostFleas: [
      { id: 'flea_3', name: 'Steam-Pipe Flea', x: 780, y: 152, rescued: false, bobPhase: 0.7, roomId: 'room_7' },
    ],
    enemies: [
      makeEnemy('r7_hopper', 'bell_hopper', 'Brass Bell-Hopper', 540, 300, 380, 760, 56),
      makeEnemy('r7_moth', 'bell_moth', 'Cinder Bell-Moth', 1020, 290, 860, 1180, 52),
    ],
  });

  const room8 = buildRoom({
    id: 'room_8',
    index: 8,
    biome: 'whispering_foundry',
    name: 'Magma Sluice & Switches',
    width: 1500,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 6, row: 3, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r8_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_7',
        targetX: 1410,
        targetY: 454,
        label: 'Steamworks Viaduct',
        direction: 'left',
      },
      {
        id: 'p_r8_e',
        x: 1452,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_9',
        targetX: 72,
        targetY: 454,
        label: 'Crucible Gauntlet',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r8_floor_l', x: 0, y: 500, w: 460, h: 270, kind: 'stone', zone: 'Magma Sluice' },
      { id: 'r8_sluice_floor', x: 460, y: 655, w: 540, h: 115, kind: 'stone' },
      { id: 'r8_bridge', x: 490, y: 470, w: 480, h: 28, kind: 'stone' },
      { id: 'r8_gate_cap', x: 860, y: 180, w: 36, h: 190, kind: 'stone' },
      { id: 'r8_floor_r', x: 1000, y: 500, w: 500, h: 270, kind: 'stone' },
      // Lower secret sluice branch behind cracked wall for Weaver Bell #2 ("Bell of Embers")
      { id: 'r8_bell_shelf', x: 1060, y: 625, w: 260, h: 26, kind: 'stone' },
      { id: 'r8_bell_ceil', x: 1000, y: 500, w: 340, h: 24, kind: 'stone' },
    ],
    magmaGates: [
      {
        id: 'mgate_r8_1',
        switchX: 400,
        switchY: 500,
        gateX: 860,
        gateY: 370,
        gateW: 36,
        gateH: 100,
        openTimer: 0,
        duration: 8.0,
      },
    ],
    destructibles: [
      {
        id: 'secret_wall_r8_embers',
        kind: 'cracked_wall',
        x: 1000,
        y: 524,
        w: 28,
        h: 131,
        hp: 3,
        maxHp: 3,
        broken: false,
        hitFlashTimer: 0,
      },
    ],
    weaverBells: [
      { id: 'wbell_embers', name: 'Weaver Bell of Embers', x: 1210, y: 586, collected: false, bobPhase: 0.9, roomId: 'room_8' },
    ],
    relics: [{ id: 'relic_choir_hymnal', x: 730, y: 620, collected: false, bobPhase: 2.0 }],
    steamVents: [{ id: 'vent_r8_1', x: 468, y: 360, w: 56, h: 290, liftVy: -380 }],
    enemies: [
      makeEnemy('r8_charger', 'spindle_charger', 'Foundry Lancer', 680, 422, 510, 845, 92),
      makeEnemy('r8_pod', 'weaver_pod', 'Ember Weaver-Pod', 620, 355, 620, 620, 55),
    ],
  });

  const room9 = buildRoom({
    id: 'room_9',
    index: 9,
    biome: 'whispering_foundry',
    name: 'Crucible Gauntlet',
    width: 1520,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 7, row: 3, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r9_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_8',
        targetX: 1390,
        targetY: 454,
        label: 'Magma Sluice',
        direction: 'left',
      },
      {
        id: 'p_r9_e',
        x: 1472,
        y: 390,
        w: 48,
        h: 130,
        targetRoomId: 'room_10',
        targetX: 72,
        targetY: 472,
        label: 'The Crucible Heart',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r9_floor_l', x: 0, y: 500, w: 340, h: 270, kind: 'stone', zone: 'Crucible Gauntlet' },
      { id: 'r9_magma', x: 340, y: 650, w: 680, h: 35, kind: 'hazard_bramble' },
      { id: 'r9_magma_base', x: 340, y: 685, w: 680, h: 90, kind: 'stone' },
      { id: 'r9_mid_ledge', x: 560, y: 420, w: 170, h: 24, kind: 'stone' },
      { id: 'r9_flea_vault', x: 760, y: 245, w: 230, h: 24, kind: 'stone' },
      { id: 'r9_gate_cap', x: 760, y: 95, w: 32, h: 65, kind: 'stone' },
      { id: 'r9_floor_r', x: 1020, y: 520, w: 500, h: 250, kind: 'stone' },
    ],
    movingPlatforms: [
      {
        id: 'mplat_r9_1',
        x: 390,
        y: 470,
        w: 110,
        h: 20,
        originX: 400,
        originY: 470,
        rangeX: 90,
        rangeY: 0,
        speed: 1.8,
        phase: 0.4,
        dx: 0,
        dy: 0,
        kind: 'iron_cog',
      },
      {
        id: 'mplat_r9_2',
        x: 840,
        y: 470,
        w: 110,
        h: 20,
        originX: 850,
        originY: 470,
        rangeX: 90,
        rangeY: 0,
        speed: 1.9,
        phase: 2.1,
        dx: 0,
        dy: 0,
        kind: 'iron_cog',
      },
    ],
    steamVents: [{ id: 'vent_r9_1', x: 590, y: 200, w: 64, h: 220, liftVy: -420 }],
    magmaGates: [
      {
        id: 'mgate_r9_1',
        switchX: 640,
        switchY: 420,
        gateX: 760,
        gateY: 160,
        gateW: 32,
        gateH: 85,
        openTimer: 0,
        duration: 7.5,
      },
    ],
    shrines: [{ id: 'shrine_foundry', x: 1210, y: 520, activated: false }],
    collectibles: [
      { id: 'mask_shard_2', kind: 'mask_shard', x: 645, y: 386, amount: 1, collected: false, bobPhase: 0.8 },
    ],
    lostFleas: [
      { id: 'flea_4', name: 'Crucible Vault Flea', x: 910, y: 210, rescued: false, bobPhase: 1.4, roomId: 'room_9' },
    ],
    enemies: [
      makeEnemy('r9_hopper', 'bell_hopper', 'Brass Bell-Hopper', 780, 320, 620, 960, 58),
      makeEnemy('r9_stalker', 'gloom_stalker', 'Soot Stalker', 1100, 350, 1020, 1280, 68, {
        clinging: true,
        comboStep: 0,
      }),
    ],
  });

  const room10 = buildRoom({
    id: 'room_10',
    index: 10,
    biome: 'whispering_foundry',
    name: 'The Crucible Heart',
    width: 1400,
    spawnX: 90,
    spawnY: 472,
    mapRect: { col: 8, row: 3, w: 1, h: 1 },
    sealTop: true,
    portals: [
      {
        id: 'p_r10_w',
        x: 0,
        y: 390,
        w: 44,
        h: 130,
        targetRoomId: 'room_9',
        targetX: 1395,
        targetY: 472,
        label: 'Crucible Gauntlet',
        direction: 'left',
      },
      {
        id: 'p_r10_e',
        x: 1352,
        y: 390,
        w: 48,
        h: 130,
        targetRoomId: 'room_11',
        targetX: 72,
        targetY: 454,
        label: 'Weeping Aqueducts',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r10_floor', x: 0, y: 520, w: 1400, h: 250, kind: 'stone', zone: 'The Crucible Heart' },
      { id: 'r10_plat_l', x: 240, y: 360, w: 150, h: 20, kind: 'stone' },
      { id: 'r10_plat_r', x: 1010, y: 360, w: 150, h: 20, kind: 'stone' },
    ],
    steamVents: [
      { id: 'vent_r10_l', x: 140, y: 240, w: 68, h: 280, liftVy: -420 },
      { id: 'vent_r10_r', x: 1192, y: 240, w: 68, h: 280, liftVy: -420 },
    ],
    bells: [
      { id: 'bell_r10_l', x: 460, y: 250, radius: 24, spectral: false, ringTimer: 0 },
      { id: 'bell_r10_r', x: 940, y: 250, radius: 24, spectral: false, ringTimer: 0 },
    ],
    enemies: [
      makeEnemy('boss_forge_overseer', 'boss_forge_overseer', 'The Forge Overseer', 960, 418, 120, 1280, 390, {
        staggerThreshold: 10,
        subAction: 'none',
      }),
    ],
  });

  // ================= BIOME 3: WEEPING AQUEDUCTS (Rooms 11-14) =================
  const room11 = buildRoom({
    id: 'room_11',
    index: 11,
    biome: 'weeping_aqueducts',
    name: 'Rain-Carved Cistern',
    width: 1480,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 8, row: 1, w: 1, h: 1 },
    hasRain: true,
    portals: [
      {
        id: 'p_r11_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_10',
        targetX: 1310,
        targetY: 472,
        label: 'The Crucible Heart',
        direction: 'left',
      },
      {
        id: 'p_r11_e',
        x: 1432,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_12',
        targetX: 72,
        targetY: 454,
        label: 'Sunken Cloister',
        direction: 'right',
      },
      {
        id: 'p_r11_up',
        x: 700,
        y: 80,
        w: 90,
        h: 95,
        targetRoomId: 'room_14',
        targetX: 1280,
        targetY: 454,
        label: 'Floodgate Shortcut',
        direction: 'up',
      },
    ],
    platforms: [
      { id: 'r11_floor_l', x: 0, y: 500, w: 410, h: 270, kind: 'stone', zone: 'Rain-Carved Cistern' },
      { id: 'r11_thorny_water', x: 410, y: 635, w: 690, h: 42, kind: 'hazard_bramble' },
      { id: 'r11_water_base', x: 410, y: 677, w: 690, h: 95, kind: 'stone' },
      { id: 'r11_shaft_plat', x: 675, y: 175, w: 140, h: 22, kind: 'stone' },
      { id: 'r11_floor_r', x: 1100, y: 500, w: 380, h: 270, kind: 'stone' },
    ],
    bells: [
      { id: 'bell_r11_1', x: 520, y: 470, radius: 22, spectral: false, ringTimer: 0 },
      { id: 'bell_r11_2', x: 745, y: 415, radius: 22, spectral: false, ringTimer: 0 },
      { id: 'bell_r11_3', x: 960, y: 465, radius: 22, spectral: false, ringTimer: 0 },
      { id: 'bell_r11_up', x: 745, y: 290, radius: 22, spectral: false, ringTimer: 0 },
    ],
    grappleRings: [
      { id: 'ring_r11_1', x: 640, y: 315, radius: 18, pulseTimer: 0 },
      { id: 'ring_r11_2', x: 860, y: 280, radius: 18, pulseTimer: 0 },
    ],
    enemies: [
      makeEnemy('r11_moth', 'bell_moth', 'Rain Bell-Moth', 610, 260, 440, 860, 56),
      makeEnemy('r11_hopper', 'bell_hopper', 'Aqueduct Bell-Hopper', 920, 320, 720, 1080, 62),
    ],
  });

  const room12 = buildRoom({
    id: 'room_12',
    index: 12,
    biome: 'weeping_aqueducts',
    name: 'Sunken Cloister & Flower Shrine',
    width: 1500,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 9, row: 1, w: 1, h: 1 },
    hasRain: true,
    portals: [
      {
        id: 'p_r12_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_11',
        targetX: 1390,
        targetY: 454,
        label: 'Rain-Carved Cistern',
        direction: 'left',
      },
      {
        id: 'p_r12_e',
        x: 1452,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_13',
        targetX: 72,
        targetY: 472,
        label: "Sentinel's Rain-Spire",
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r12_floor_l', x: 0, y: 500, w: 320, h: 270, kind: 'stone', zone: 'Sunken Cloister' },
      { id: 'r12_water', x: 320, y: 635, w: 580, h: 42, kind: 'hazard_bramble' },
      { id: 'r12_water_floor', x: 320, y: 677, w: 580, h: 95, kind: 'stone' },
      { id: 'r12_mid_island', x: 545, y: 470, w: 150, h: 24, kind: 'moss' },
      { id: 'r12_flea_nook', x: 540, y: 240, w: 155, h: 22, kind: 'stone' },
      { id: 'r12_floor_r', x: 900, y: 500, w: 600, h: 270, kind: 'moss' },
    ],
    flowerShrine: { id: 'aqueduct_flower_altar', kind: 'altar', x: 1080, y: 500 },
    bells: [
      { id: 'bell_r12_1', x: 430, y: 390, radius: 22, spectral: false, ringTimer: 0 },
      { id: 'bell_r12_2', x: 790, y: 390, radius: 22, spectral: false, ringTimer: 0 },
    ],
    grappleRings: [
      { id: 'ring_r12_1', x: 615, y: 335, radius: 18, pulseTimer: 0 },
    ],
    collectibles: [
      { id: 'spool_frag_3', kind: 'spool_fragment', x: 620, y: 436, amount: 1, collected: false, bobPhase: 1.5 },
      { id: 'rosary_r12', kind: 'rosary_cache', x: 1260, y: 465, amount: 30, collected: false, bobPhase: 2.1 },
    ],
    lostFleas: [
      { id: 'flea_5', name: 'Cloister Rain-Flea', x: 615, y: 205, rescued: false, bobPhase: 1.8, roomId: 'room_12' },
    ],
    enemies: [
      makeEnemy('r12_stalker', 'gloom_stalker', 'Cistern Stalker', 980, 320, 910, 1180, 72, {
        clinging: true,
        comboStep: 0,
      }),
      makeEnemy('r12_pilgrim', 'moss_pilgrim', 'Moss-Shell Pilgrim', 1240, 454, 1120, 1390, 86),
    ],
  });

  const room13 = buildRoom({
    id: 'room_13',
    index: 13,
    biome: 'weeping_aqueducts',
    name: "Sentinel's Rain-Spire",
    width: 1400,
    spawnX: 90,
    spawnY: 472,
    mapRect: { col: 10, row: 1, w: 1, h: 1 },
    hasRain: true,
    sealTop: true,
    portals: [
      {
        id: 'p_r13_w',
        x: 0,
        y: 390,
        w: 44,
        h: 130,
        targetRoomId: 'room_12',
        targetX: 1400,
        targetY: 454,
        label: 'Sunken Cloister',
        direction: 'left',
      },
      {
        id: 'p_r13_e',
        x: 1352,
        y: 390,
        w: 48,
        h: 130,
        targetRoomId: 'room_15',
        targetX: 72,
        targetY: 472,
        label: 'The Pale Citadel',
        direction: 'right',
        requiresAbyssalKey: true,
      },
    ],
    platforms: [
      { id: 'r13_floor', x: 0, y: 520, w: 1400, h: 250, kind: 'stone', zone: "Sentinel's Rain-Spire" },
      { id: 'r13_plat_l', x: 250, y: 365, w: 145, h: 20, kind: 'silk_bridge', spectral: true },
      { id: 'r13_plat_r', x: 990, y: 365, w: 145, h: 20, kind: 'silk_bridge', spectral: true },
    ],
    shrines: [{ id: 'shrine_aqueducts', x: 165, y: 520, activated: false }],
    bells: [
      { id: 'bell_r13_l', x: 470, y: 245, radius: 22, spectral: false, ringTimer: 0 },
      { id: 'bell_r13_r', x: 900, y: 245, radius: 22, spectral: false, ringTimer: 0 },
    ],
    enemies: [createLadyHornetBossEnemy(980, 452, 90, 1300)],
  });

  const room14 = buildRoom({
    id: 'room_14',
    index: 14,
    biome: 'weeping_aqueducts',
    name: 'Weeping Floodgate Shortcut',
    width: 1420,
    spawnX: 1280,
    spawnY: 454,
    mapRect: { col: 3, row: 1, w: 1, h: 1 },
    hasRain: true,
    portals: [
      {
        id: 'p_r14_e',
        x: 1372,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_11',
        targetX: 745,
        targetY: 128,
        label: 'Rain-Carved Cistern',
        direction: 'right',
      },
      {
        id: 'p_r14_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_2',
        targetX: 1210,
        targetY: 168,
        label: "Pilgrim's Crossroads",
        direction: 'left',
      },
    ],
    platforms: [
      { id: 'r14_floor_l', x: 0, y: 500, w: 410, h: 270, kind: 'stone', zone: 'Weeping Floodgate' },
      { id: 'r14_wall_top', x: 240, y: 120, w: 28, h: 250, kind: 'stone' },
      { id: 'r14_water', x: 410, y: 635, w: 540, h: 42, kind: 'hazard_bramble' },
      { id: 'r14_water_base', x: 410, y: 677, w: 540, h: 95, kind: 'stone' },
      { id: 'r14_bell_isle', x: 600, y: 310, w: 190, h: 24, kind: 'stone' },
      { id: 'r14_floor_r', x: 950, y: 500, w: 470, h: 270, kind: 'stone' },
    ],
    destructibles: [
      {
        id: 'secret_wall_r14_hub',
        kind: 'cracked_wall',
        x: 240,
        y: 370,
        w: 28,
        h: 130,
        hp: 3,
        maxHp: 3,
        broken: false,
        hitFlashTimer: 0,
      },
    ],
    weaverBells: [
      { id: 'wbell_rain', name: 'Weaver Bell of Rain', x: 695, y: 272, collected: false, bobPhase: 1.3, roomId: 'room_14' },
    ],
    relics: [{ id: 'relic_vesper_petition', x: 1090, y: 465, collected: false, bobPhase: 2.5 }],
    grappleRings: [
      { id: 'ring_r14_1', x: 495, y: 345, radius: 18, pulseTimer: 0 },
      { id: 'ring_r14_2', x: 880, y: 345, radius: 18, pulseTimer: 0 },
    ],
    enemies: [
      makeEnemy('r14_hopper', 'bell_hopper', 'Aqueduct Bell-Hopper', 690, 220, 480, 920, 62),
      makeEnemy('r14_stalker', 'gloom_stalker', 'Floodgate Stalker', 1120, 320, 980, 1260, 72, {
        clinging: true,
        comboStep: 0,
      }),
    ],
  });

  // ================= BIOME 4: THE PALE CITADEL (Rooms 15-18) =================
  const room15 = buildRoom({
    id: 'room_15',
    index: 15,
    biome: 'pale_citadel',
    name: 'Abyssal Gatehouse & Silk Trial',
    width: 1480,
    spawnX: 90,
    spawnY: 472,
    mapRect: { col: 10, row: 0, w: 1, h: 1 },
    sealTop: true,
    portals: [
      {
        id: 'p_r15_w',
        x: 0,
        y: 390,
        w: 44,
        h: 130,
        targetRoomId: 'room_13',
        targetX: 1280,
        targetY: 472,
        label: "Sentinel's Rain-Spire",
        direction: 'left',
      },
      {
        id: 'p_r15_e',
        x: 1432,
        y: 390,
        w: 48,
        h: 130,
        targetRoomId: 'room_16',
        targetX: 72,
        targetY: 454,
        label: 'Gossamer Chime Gauntlet',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r15_floor', x: 0, y: 520, w: 1480, h: 250, kind: 'stone', zone: 'Abyssal Gatehouse' },
      { id: 'r15_plat_l', x: 540, y: 380, w: 160, h: 20, kind: 'stone' },
      { id: 'r15_plat_r', x: 930, y: 380, w: 160, h: 20, kind: 'stone' },
    ],
    shrines: [{ id: 'shrine_citadel_1', x: 350, y: 520, activated: false }],
    silkTrial: {
      id: 'trial_citadel_1',
      title: 'SILK TRIAL OF THE GATEHOUSE',
      triggerMinX: 520,
      triggerMaxX: 1120,
      leftGateX: 445,
      rightGateX: 1210,
      gateY: 320,
      gateH: 200,
      active: false,
      cleared: false,
      waveIndex: 0,
      waveTotal: 2,
      rewardNodeId: 'mask_shard_3',
    },
    collectibles: [
      { id: 'mask_shard_3', kind: 'mask_shard', x: 1310, y: 486, amount: 1, collected: false, bobPhase: 0.5 },
    ],
    enemies: [],
  });

  const room16 = buildRoom({
    id: 'room_16',
    index: 16,
    biome: 'pale_citadel',
    name: 'Gossamer Chime Gauntlet',
    width: 1580,
    spawnX: 80,
    spawnY: 454,
    mapRect: { col: 11, row: 0, w: 1, h: 1 },
    portals: [
      {
        id: 'p_r16_w',
        x: 0,
        y: 370,
        w: 44,
        h: 130,
        targetRoomId: 'room_15',
        targetX: 1370,
        targetY: 472,
        label: 'Abyssal Gatehouse',
        direction: 'left',
      },
      {
        id: 'p_r16_e',
        x: 1532,
        y: 370,
        w: 48,
        h: 130,
        targetRoomId: 'room_17',
        targetX: 72,
        targetY: 472,
        label: 'Choir Elevator',
        direction: 'right',
      },
    ],
    platforms: [
      { id: 'r16_floor_l', x: 0, y: 500, w: 260, h: 270, kind: 'stone', zone: 'Gossamer Gauntlet' },
      { id: 'r16_void', x: 260, y: 650, w: 1050, h: 38, kind: 'hazard_bramble' },
      { id: 'r16_void_base', x: 260, y: 688, w: 1050, h: 85, kind: 'stone' },
      { id: 'r16_spire_crown', x: 760, y: 175, w: 150, h: 22, kind: 'stone' },
      { id: 'r16_floor_r', x: 1310, y: 500, w: 270, h: 270, kind: 'stone' },
    ],
    movingPlatforms: [
      {
        id: 'mplat_r16_1',
        x: 780,
        y: 445,
        w: 115,
        h: 20,
        originX: 780,
        originY: 445,
        rangeX: 105,
        rangeY: 0,
        speed: 1.9,
        phase: 0,
        dx: 0,
        dy: 0,
        kind: 'citadel_lift',
      },
    ],
    grappleRings: [
      { id: 'ring_r16_1', x: 385, y: 310, radius: 18, pulseTimer: 0 },
      { id: 'ring_r16_2', x: 635, y: 260, radius: 18, pulseTimer: 0 },
      { id: 'ring_r16_3', x: 1030, y: 270, radius: 18, pulseTimer: 0 },
      { id: 'ring_r16_4', x: 1210, y: 315, radius: 18, pulseTimer: 0 },
    ],
    bells: [
      { id: 'bell_r16_1', x: 510, y: 375, radius: 22, spectral: false, ringTimer: 0 },
      { id: 'bell_r16_2', x: 930, y: 365, radius: 22, spectral: true, ringTimer: 0 },
    ],
    movingHazards: [
      { id: 'haz_r16_1', x: 525, y: 245, originX: 525, originY: 245, radius: 17, rangeX: 0, rangeY: 56, speed: 2.6, phase: 0.2 },
      { id: 'haz_r16_2', x: 1125, y: 245, originX: 1125, originY: 245, radius: 17, rangeX: 0, rangeY: 56, speed: 2.7, phase: 1.9 },
    ],
    collectibles: [
      { id: 'spool_frag_4', kind: 'spool_fragment', x: 1380, y: 465, amount: 1, collected: false, bobPhase: 1.1 },
    ],
    lostFleas: [
      { id: 'flea_6', name: 'Citadel Spire Flea', x: 835, y: 140, rescued: false, bobPhase: 2.0, roomId: 'room_16' },
    ],
    enemies: [
      makeEnemy('r16_hopper', 'bell_hopper', 'Citadel Chime-Hopper', 720, 295, 500, 960, 68),
      makeEnemy('r16_moth', 'bell_moth', 'Ivory Bell-Moth', 1060, 290, 880, 1260, 60),
    ],
  });

  const room17 = buildRoom({
    id: 'room_17',
    index: 17,
    biome: 'pale_citadel',
    name: 'Choir Elevator & High Trial',
    width: 1500,
    spawnX: 90,
    spawnY: 472,
    mapRect: { col: 12, row: 0, w: 1, h: 1 },
    sealTop: true,
    portals: [
      {
        id: 'p_r17_w',
        x: 0,
        y: 390,
        w: 44,
        h: 130,
        targetRoomId: 'room_16',
        targetX: 1480,
        targetY: 454,
        label: 'Gossamer Gauntlet',
        direction: 'left',
      },
    ],
    platforms: [
      { id: 'r17_floor', x: 0, y: 520, w: 1500, h: 250, kind: 'stone', zone: 'Choir Elevator' },
      { id: 'r17_plat_l', x: 430, y: 375, w: 165, h: 20, kind: 'stone' },
      { id: 'r17_plat_r', x: 830, y: 375, w: 165, h: 20, kind: 'stone' },
    ],
    shrines: [{ id: 'shrine_citadel_final', x: 1120, y: 520, activated: false }],
    silkTrial: {
      id: 'trial_citadel_2',
      title: 'HIGH CHOIR SILK TRIAL',
      triggerMinX: 380,
      triggerMaxX: 990,
      leftGateX: 290,
      rightGateX: 1055,
      gateY: 315,
      gateH: 205,
      active: false,
      cleared: false,
      waveIndex: 0,
      waveTotal: 2,
      rewardNodeId: 'mask_shard_4',
    },
    citadelElevator: {
      id: 'elev_citadel_loom',
      x: 1270,
      y: 410,
      w: 110,
      h: 110,
      targetRoomId: 'room_18',
      targetX: 130,
      targetY: 472,
    },
    collectibles: [
      { id: 'mask_shard_4', kind: 'mask_shard', x: 1185, y: 486, amount: 1, collected: false, bobPhase: 1.7 },
    ],
    enemies: [],
  });

  const room18 = buildRoom({
    id: 'room_18',
    index: 18,
    biome: 'pale_citadel',
    name: 'Loom of Eternity',
    width: 1460,
    spawnX: 130,
    spawnY: 472,
    mapRect: { col: 13, row: 0, w: 1, h: 1 },
    sealTop: true,
    portals: [
      {
        id: 'p_r18_w',
        x: 0,
        y: 390,
        w: 44,
        h: 130,
        targetRoomId: 'room_17',
        targetX: 1220,
        targetY: 472,
        label: 'Choir Elevator',
        direction: 'left',
      },
    ],
    platforms: [
      { id: 'r18_floor', x: 0, y: 520, w: 1460, h: 250, kind: 'stone', zone: 'Loom of Eternity' },
      { id: 'r18_plat_l', x: 260, y: 365, w: 155, h: 20, kind: 'silk_bridge', spectral: true },
      { id: 'r18_plat_c', x: 645, y: 295, w: 170, h: 20, kind: 'silk_bridge', spectral: true },
      { id: 'r18_plat_r', x: 1045, y: 365, w: 155, h: 20, kind: 'silk_bridge', spectral: true },
    ],
    bells: [
      { id: 'bell_r18_l', x: 470, y: 235, radius: 24, spectral: false, ringTimer: 0 },
      { id: 'bell_r18_r', x: 990, y: 235, radius: 24, spectral: false, ringTimer: 0 },
    ],
    enemies: [
      makeEnemy('boss_grand_weaver', 'boss_grand_weaver', 'The Grand Weaver', 1020, 320, 140, 1320, 560, {
        staggerThreshold: 11,
        subAction: 'none',
      }),
    ],
  });

  return [
    room1,
    room2,
    room3,
    room4,
    room5,
    room6,
    room7,
    room8,
    room9,
    room10,
    room11,
    room12,
    room13,
    room14,
    room15,
    room16,
    room17,
    room18,
  ];
}
