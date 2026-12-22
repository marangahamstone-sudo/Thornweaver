import type { CharmId, MetaProgress } from './charms';
import type { CodexProgress } from './codex';
import { applyMaskShardPickup, type EconomyProgress } from './economy';
import {
  getHunterJournalProgress,
  getLostFleaProgress,
  getWeaverBellProgress,
  type WishId,
} from './wishes';

export interface CampaignProgress {
  currentRoomId: string;
  lastBenchRoomId: string;
  lastBenchX: number;
  lastBenchY: number;
  discoveredRooms: string[];
  hasWallCling: boolean;
  hasDoubleJump: boolean;
  hasAbyssalKey: boolean;
  defeatedBosses: string[];
  clearedTrials: string[];
  unlockedBellways: string[];
  rescuedFleas: string[];
  collectedWeaverBells: string[];
  carryingFlower: boolean;
  flowerBroken: boolean;
  acceptedWishes: WishId[];
  claimedWishes: WishId[];
  fleaMilestoneClaimed: boolean;
  hunterDamageBonus: boolean;
  trueEndingAchieved: boolean;
}

export const CAMPAIGN_STORAGE_KEY = 'thornweaver_campaign_v1';

export const BELLWAY_DEFINITIONS: ReadonlyArray<{
  id: string;
  biome: 'mossy_grotto' | 'whispering_foundry' | 'weeping_aqueducts' | 'pale_citadel';
  name: string;
  roomId: string;
  x: number;
  y: number;
  unlockCost: number;
}> = [
  {
    id: 'bellway_grotto',
    biome: 'mossy_grotto',
    name: "Crossroads Stag Station",
    roomId: 'room_2',
    x: 420,
    y: 500,
    unlockCost: 15,
  },
  {
    id: 'bellway_foundry',
    biome: 'whispering_foundry',
    name: 'Deep Docks Forge Station',
    roomId: 'room_6',
    x: 240,
    y: 500,
    unlockCost: 30,
  },
  {
    id: 'bellway_aqueducts',
    biome: 'weeping_aqueducts',
    name: 'Aqueduct Cistern Station',
    roomId: 'room_11',
    x: 250,
    y: 500,
    unlockCost: 40,
  },
  {
    id: 'bellway_citadel',
    biome: 'pale_citadel',
    name: 'Pale Citadel Gate Station',
    roomId: 'room_15',
    x: 230,
    y: 520,
    unlockCost: 50,
  },
];

export function createInitialCampaignProgress(): CampaignProgress {
  return {
    currentRoomId: 'room_1',
    lastBenchRoomId: 'room_2',
    lastBenchX: 740,
    lastBenchY: 500,
    discoveredRooms: ['room_1'],
    hasWallCling: false,
    hasDoubleJump: false,
    hasAbyssalKey: false,
    defeatedBosses: [],
    clearedTrials: [],
    unlockedBellways: [],
    rescuedFleas: [],
    collectedWeaverBells: [],
    carryingFlower: false,
    flowerBroken: false,
    acceptedWishes: ['wish_fleas', 'wish_hunter', 'wish_flower', 'wish_melodies'],
    claimedWishes: [],
    fleaMilestoneClaimed: false,
    hunterDamageBonus: false,
    trueEndingAchieved: false,
  };
}

export function discoverRoom(campaign: CampaignProgress, roomId: string): CampaignProgress {
  if (campaign.discoveredRooms.includes(roomId)) {
    return campaign.currentRoomId === roomId
      ? campaign
      : { ...campaign, currentRoomId: roomId };
  }
  return {
    ...campaign,
    currentRoomId: roomId,
    discoveredRooms: [...campaign.discoveredRooms, roomId],
  };
}

export function rescueLostFlea(
  campaign: CampaignProgress,
  fleaId: string
): { next: CampaignProgress; newlyRescued: boolean; totalRescued: number } {
  if (campaign.rescuedFleas.includes(fleaId)) {
    return { next: campaign, newlyRescued: false, totalRescued: campaign.rescuedFleas.length };
  }
  const rescuedFleas = [...campaign.rescuedFleas, fleaId];
  return {
    newlyRescued: true,
    totalRescued: rescuedFleas.length,
    next: { ...campaign, rescuedFleas },
  };
}

export function collectWeaverBell(
  campaign: CampaignProgress,
  bellId: string
): { next: CampaignProgress; newlyCollected: boolean; totalCollected: number; elevatorUnlocked: boolean } {
  if (campaign.collectedWeaverBells.includes(bellId)) {
    return {
      next: campaign,
      newlyCollected: false,
      totalCollected: campaign.collectedWeaverBells.length,
      elevatorUnlocked: campaign.collectedWeaverBells.length >= 3,
    };
  }
  const collectedWeaverBells = [...campaign.collectedWeaverBells, bellId];
  return {
    newlyCollected: true,
    totalCollected: collectedWeaverBells.length,
    elevatorUnlocked: collectedWeaverBells.length >= 3,
    next: { ...campaign, collectedWeaverBells },
  };
}

export function unlockBellwayStation(
  campaign: CampaignProgress,
  economy: EconomyProgress,
  stationId: string
): {
  nextCampaign: CampaignProgress;
  nextEconomy: EconomyProgress;
  ok: boolean;
  reason?: 'owned' | 'rosaries' | 'invalid';
} {
  const def = BELLWAY_DEFINITIONS.find((b) => b.id === stationId);
  if (!def) return { nextCampaign: campaign, nextEconomy: economy, ok: false, reason: 'invalid' };
  if (campaign.unlockedBellways.includes(stationId)) {
    return { nextCampaign: campaign, nextEconomy: economy, ok: false, reason: 'owned' };
  }
  if (economy.looseRosaries < def.unlockCost) {
    return { nextCampaign: campaign, nextEconomy: economy, ok: false, reason: 'rosaries' };
  }
  return {
    ok: true,
    nextCampaign: {
      ...campaign,
      unlockedBellways: [...campaign.unlockedBellways, stationId],
    },
    nextEconomy: {
      ...economy,
      looseRosaries: economy.looseRosaries - def.unlockCost,
    },
  };
}

export function startDelicateFlowerRun(campaign: CampaignProgress): CampaignProgress {
  if (campaign.claimedWishes.includes('wish_flower')) return campaign;
  return {
    ...campaign,
    carryingFlower: true,
    flowerBroken: false,
    acceptedWishes: campaign.acceptedWishes.includes('wish_flower')
      ? campaign.acceptedWishes
      : [...campaign.acceptedWishes, 'wish_flower'],
  };
}

export function shatterFlowerIfCarrying(campaign: CampaignProgress): {
  next: CampaignProgress;
  shattered: boolean;
} {
  if (!campaign.carryingFlower) return { next: campaign, shattered: false };
  return {
    shattered: true,
    next: {
      ...campaign,
      carryingFlower: false,
      flowerBroken: true,
    },
  };
}

export function deliverDelicateFlower(
  campaign: CampaignProgress,
  economy: EconomyProgress
): {
  nextCampaign: CampaignProgress;
  nextEconomy: EconomyProgress;
  delivered: boolean;
} {
  if (!campaign.carryingFlower || campaign.claimedWishes.includes('wish_flower')) {
    return { nextCampaign: campaign, nextEconomy: economy, delivered: false };
  }
  return {
    delivered: true,
    nextCampaign: {
      ...campaign,
      carryingFlower: false,
      flowerBroken: false,
      claimedWishes: [...campaign.claimedWishes, 'wish_flower'],
    },
    nextEconomy: {
      ...economy,
      permanentBonusMasks: economy.permanentBonusMasks + 1,
    },
  };
}

export function claimWishReward(
  campaign: CampaignProgress,
  economy: EconomyProgress,
  codex: CodexProgress,
  wishId: WishId
): {
  nextCampaign: CampaignProgress;
  nextEconomy: EconomyProgress;
  claimed: boolean;
  message: string;
} {
  if (wishId === 'wish_fleas') {
    const prog = getLostFleaProgress(campaign.rescuedFleas);
    let nextCamp = campaign;
    let nextEcon = economy;
    let msg = '';
    if (prog.milestone3Reached && !nextCamp.fleaMilestoneClaimed) {
      nextCamp = { ...nextCamp, fleaMilestoneClaimed: true };
      nextEcon = { ...nextEcon, looseRosaries: nextEcon.looseRosaries + 60 };
      msg = '+60 Rosaries claimed for rescuing 3 Fleas!';
    }
    if (prog.allRescued && !nextCamp.claimedWishes.includes('wish_fleas')) {
      const shardRes = applyMaskShardPickup(nextEcon);
      nextEcon = {
        ...shardRes.next,
        looseRosaries: shardRes.next.looseRosaries + 100,
      };
      nextCamp = {
        ...nextCamp,
        claimedWishes: [...nextCamp.claimedWishes, 'wish_fleas'],
      };
      msg = 'Caravan Reunited! +1 Mask Shard & +100 Rosaries';
    }
    return {
      nextCampaign: nextCamp,
      nextEconomy: nextEcon,
      claimed: Boolean(msg),
      message: msg || 'Rescue more Lost Fleas to claim rewards.',
    };
  }

  if (wishId === 'wish_hunter') {
    if (campaign.claimedWishes.includes('wish_hunter')) {
      return { nextCampaign: campaign, nextEconomy: economy, claimed: false, message: 'Already claimed.' };
    }
    const hunter = getHunterJournalProgress(codex);
    if (!hunter.allComplete) {
      return { nextCampaign: campaign, nextEconomy: economy, claimed: false, message: 'Complete all enemy targets first.' };
    }
    return {
      claimed: true,
      message: 'Hunter Mastery Unlocked: +15% Needle Damage & +75 Rosaries!',
      nextCampaign: {
        ...campaign,
        hunterDamageBonus: true,
        claimedWishes: [...campaign.claimedWishes, 'wish_hunter'],
      },
      nextEconomy: {
        ...economy,
        looseRosaries: economy.looseRosaries + 75,
      },
    };
  }

  if (wishId === 'wish_melodies') {
    if (campaign.claimedWishes.includes('wish_melodies')) {
      return { nextCampaign: campaign, nextEconomy: economy, claimed: false, message: 'Already claimed.' };
    }
    const bells = getWeaverBellProgress(campaign.collectedWeaverBells);
    if (!bells.elevatorUnlocked) {
      return { nextCampaign: campaign, nextEconomy: economy, claimed: false, message: 'Ring all 3 Weaver Bells first.' };
    }
    return {
      claimed: true,
      message: 'Ancient Melodies Honored: +90 Rosaries! Citadel Elevator Active.',
      nextCampaign: {
        ...campaign,
        claimedWishes: [...campaign.claimedWishes, 'wish_melodies'],
      },
      nextEconomy: {
        ...economy,
        looseRosaries: economy.looseRosaries + 90,
      },
    };
  }

  return {
    nextCampaign: campaign,
    nextEconomy: economy,
    claimed: false,
    message: 'Carry the Delicate Silk Flower to the Weeping Aqueducts Shrine.',
  };
}

const MAJOR_CAMPAIGN_BOSSES = [
  'boss_moss_mother',
  'boss_forge_overseer',
  'lady_hornet',
  'boss_grand_weaver',
] as const;

export function computeCampaignCompletionPct(params: {
  campaign: CampaignProgress;
  economy: EconomyProgress;
  meta: MetaProgress;
}): number {
  const { campaign, economy, meta } = params;
  // 18 pts: Rooms discovered (18 rooms)
  const roomsPts = Math.min(18, campaign.discoveredRooms.length);
  // 12 pts: Upgrades (Wall Cling, Double Jump, Abyssal Key -> 4 each)
  const upgradePts =
    (campaign.hasWallCling ? 4 : 0) +
    (campaign.hasDoubleJump ? 4 : 0) +
    (campaign.hasAbyssalKey ? 4 : 0);
  // 24 pts: 4 Major Campaign Bosses (6 each)
  const bossPts = MAJOR_CAMPAIGN_BOSSES.filter((b) =>
    campaign.defeatedBosses.includes(b)
  ).length * 6;
  // 20 pts: 4 Wishes completed/claimed (5 each)
  const wishPts = Math.min(4, campaign.claimedWishes.length) * 5;
  // 8 pts: 4 Bellway stations unlocked (2 each)
  const bellwayPts = Math.min(4, campaign.unlockedBellways.length) * 2;
  // 10 pts: Charms unlocked (10 charms -> 1 each)
  const charmPts = Math.min(10, meta.unlockedCharmIds.length);
  // 8 pts: World collectibles (Mask Shards + Spool Fragments up to 8)
  const nodePts = Math.min(
    8,
    economy.collectedNodes.filter(
      (id) => id.startsWith('mask_shard_') || id.startsWith('spool_frag_')
    ).length
  );

  return Math.max(
    0,
    Math.min(100, roomsPts + upgradePts + bossPts + wishPts + bellwayPts + charmPts + nodePts)
  );
}

const VALID_WISH_IDS: ReadonlySet<string> = new Set<WishId>([
  'wish_fleas',
  'wish_hunter',
  'wish_flower',
  'wish_melodies',
]);

export function parseCampaignProgress(raw: string | null): CampaignProgress {
  const def = createInitialCampaignProgress();
  if (!raw) return def;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return def;
    const obj = parsed as Record<string, unknown>;

    const str = (k: string, fallback: string) =>
      typeof obj[k] === 'string' && (obj[k] as string).length > 0 ? (obj[k] as string) : fallback;
    const num = (k: string, fallback: number) =>
      typeof obj[k] === 'number' && Number.isFinite(obj[k]) ? (obj[k] as number) : fallback;
    const strArr = (k: string, fallback: string[] = []) =>
      Array.isArray(obj[k])
        ? Array.from(new Set(obj[k].filter((x): x is string => typeof x === 'string')))
        : fallback;

    const acceptedWishes = strArr('acceptedWishes', def.acceptedWishes).filter((w): w is WishId =>
      VALID_WISH_IDS.has(w)
    );
    const claimedWishes = strArr('claimedWishes').filter((w): w is WishId =>
      VALID_WISH_IDS.has(w)
    );

    return {
      currentRoomId: str('currentRoomId', def.currentRoomId),
      lastBenchRoomId: str('lastBenchRoomId', def.lastBenchRoomId),
      lastBenchX: num('lastBenchX', def.lastBenchX),
      lastBenchY: num('lastBenchY', def.lastBenchY),
      discoveredRooms: strArr('discoveredRooms', def.discoveredRooms),
      hasWallCling: Boolean(obj.hasWallCling),
      hasDoubleJump: Boolean(obj.hasDoubleJump),
      hasAbyssalKey: Boolean(obj.hasAbyssalKey),
      defeatedBosses: strArr('defeatedBosses'),
      clearedTrials: strArr('clearedTrials'),
      unlockedBellways: strArr('unlockedBellways'),
      rescuedFleas: strArr('rescuedFleas'),
      collectedWeaverBells: strArr('collectedWeaverBells'),
      carryingFlower: Boolean(obj.carryingFlower),
      flowerBroken: Boolean(obj.flowerBroken),
      acceptedWishes: acceptedWishes.length > 0 ? acceptedWishes : def.acceptedWishes,
      claimedWishes,
      fleaMilestoneClaimed: Boolean(obj.fleaMilestoneClaimed),
      hunterDamageBonus: Boolean(obj.hunterDamageBonus),
      trueEndingAchieved: Boolean(obj.trueEndingAchieved),
    };
  } catch {
    return def;
  }
}

export function serializeCampaignProgress(campaign: CampaignProgress): string {
  return JSON.stringify(campaign);
}

export function getEquippedCharmBonusCount(ids: CharmId[]): number {
  return ids.length;
}
