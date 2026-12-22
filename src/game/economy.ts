import type { DeathCocoon } from './types';

export interface EconomyProgress {
  looseRosaries: number;
  rosaryNecklaces: number;
  maskShards: number; // 0..3 toward next +1 max mask
  permanentBonusMasks: number; // +1 per 4 Mask Shards collected
  spoolFragments: number; // 0..3 toward next +25 max silk
  permanentBonusSilk: number; // +25 per 4 Silk Spool Fragments collected
  collectedNodes: string[]; // shard / fragment / cache IDs collected
  openedSecrets: string[]; // cracked walls / fragile floors / lever gates opened
  resonatedTablets: string[];
  shopPurchasedIds: string[]; // merchant item IDs
  hasCompass: boolean;
  visitedZones: string[];
  cocoon: DeathCocoon | null;
}

export interface MerchantItemDef {
  id: 'shop_mask_shard' | 'shop_spool_fragment' | 'shop_tool_upgrade' | 'shop_compass';
  name: string;
  subtitle: string;
  description: string;
  cost: number;
  accent: string;
}

export const ECONOMY_STORAGE_KEY = 'thornweaver_economy_v1';
export const ROSARY_NECKLACE_VALUE = 50;
export const ROSARY_STRING_FEE = 10;

export const MERCHANT_ITEMS: readonly MerchantItemDef[] = [
  {
    id: 'shop_mask_shard',
    name: 'Polished Mask Shard',
    subtitle: 'Vessel Fragment (1/4)',
    description: 'An intact ivory mask splinter recovered from the lower cairns. Four forge +1 permanent Mask.',
    cost: 90,
    accent: '#f5efe0',
  },
  {
    id: 'shop_spool_fragment',
    name: 'Gilded Spool Fragment',
    subtitle: 'Silk Capacity (1/4)',
    description: 'Woven choir-thread bobbin fragment. Four permanently expand your Silk Spool by +25.',
    cost: 85,
    accent: '#f2c96d',
  },
  {
    id: 'shop_tool_upgrade',
    name: 'Silk-Spool Tool Satchel',
    subtitle: '+2 Tool Charges · +12% Arc',
    description: 'Increases carrying capacity of Straight Pins, Sting Shards, and Flea Brew by +2 and widens blade arcs by 12%.',
    cost: 110,
    accent: '#f2a463',
  },
  {
    id: 'shop_compass',
    name: 'Wayward Compass Pin',
    subtitle: 'Reveals Sanctuary Mini-Map',
    description: 'Pins your current chamber, Sanctuary Benches, Mender Grindle, and unvisited paths onto a corner Mini-Map.',
    cost: 65,
    accent: '#7cc4fa',
  },
];

export function createInitialEconomyProgress(): EconomyProgress {
  return {
    looseRosaries: 35,
    rosaryNecklaces: 0,
    maskShards: 0,
    permanentBonusMasks: 0,
    spoolFragments: 0,
    permanentBonusSilk: 0,
    collectedNodes: [],
    openedSecrets: [],
    resonatedTablets: [],
    shopPurchasedIds: [],
    hasCompass: false,
    visitedZones: ['The Bramble Threshold'],
    cocoon: null,
  };
}

export function stringRosaryNecklace(econ: EconomyProgress): {
  next: EconomyProgress;
  ok: boolean;
  reason?: 'insufficient';
} {
  const totalNeeded = ROSARY_NECKLACE_VALUE + ROSARY_STRING_FEE;
  if (econ.looseRosaries < totalNeeded) {
    return { next: econ, ok: false, reason: 'insufficient' };
  }
  return {
    ok: true,
    next: {
      ...econ,
      looseRosaries: econ.looseRosaries - totalNeeded,
      rosaryNecklaces: econ.rosaryNecklaces + 1,
    },
  };
}

export function unstringRosaryNecklace(econ: EconomyProgress): {
  next: EconomyProgress;
  ok: boolean;
} {
  if (econ.rosaryNecklaces <= 0) return { next: econ, ok: false };
  return {
    ok: true,
    next: {
      ...econ,
      rosaryNecklaces: econ.rosaryNecklaces - 1,
      looseRosaries: econ.looseRosaries + ROSARY_NECKLACE_VALUE,
    },
  };
}

export function applyMaskShardPickup(econ: EconomyProgress, nodeId?: string): {
  next: EconomyProgress;
  upgradedMask: boolean;
} {
  if (nodeId && econ.collectedNodes.includes(nodeId)) {
    return { next: econ, upgradedMask: false };
  }
  const nextCollected = nodeId ? [...econ.collectedNodes, nodeId] : econ.collectedNodes;
  const total = econ.maskShards + 1;
  if (total >= 4) {
    return {
      upgradedMask: true,
      next: {
        ...econ,
        collectedNodes: nextCollected,
        maskShards: total - 4,
        permanentBonusMasks: econ.permanentBonusMasks + 1,
      },
    };
  }
  return {
    upgradedMask: false,
    next: {
      ...econ,
      collectedNodes: nextCollected,
      maskShards: total,
    },
  };
}

export function applySpoolFragmentPickup(econ: EconomyProgress, nodeId?: string): {
  next: EconomyProgress;
  upgradedSilk: boolean;
} {
  if (nodeId && econ.collectedNodes.includes(nodeId)) {
    return { next: econ, upgradedSilk: false };
  }
  const nextCollected = nodeId ? [...econ.collectedNodes, nodeId] : econ.collectedNodes;
  const total = econ.spoolFragments + 1;
  if (total >= 4) {
    return {
      upgradedSilk: true,
      next: {
        ...econ,
        collectedNodes: nextCollected,
        spoolFragments: total - 4,
        permanentBonusSilk: econ.permanentBonusSilk + 25,
      },
    };
  }
  return {
    upgradedSilk: false,
    next: {
      ...econ,
      collectedNodes: nextCollected,
      spoolFragments: total,
    },
  };
}

export function buyMerchantItem(
  econ: EconomyProgress,
  itemId: MerchantItemDef['id']
): {
  next: EconomyProgress;
  ok: boolean;
  reason?: 'owned' | 'rosaries';
  upgradedMask?: boolean;
  upgradedSilk?: boolean;
} {
  const def = MERCHANT_ITEMS.find((i) => i.id === itemId);
  if (!def) return { next: econ, ok: false };
  if (econ.shopPurchasedIds.includes(itemId)) {
    return { next: econ, ok: false, reason: 'owned' };
  }
  if (econ.looseRosaries < def.cost) {
    return { next: econ, ok: false, reason: 'rosaries' };
  }

  let next: EconomyProgress = {
    ...econ,
    looseRosaries: econ.looseRosaries - def.cost,
    shopPurchasedIds: [...econ.shopPurchasedIds, itemId],
    hasCompass: itemId === 'shop_compass' ? true : econ.hasCompass,
  };

  let upgradedMask = false;
  let upgradedSilk = false;
  if (itemId === 'shop_mask_shard') {
    const res = applyMaskShardPickup(next);
    next = res.next;
    upgradedMask = res.upgradedMask;
  } else if (itemId === 'shop_spool_fragment') {
    const res = applySpoolFragmentPickup(next);
    next = res.next;
    upgradedSilk = res.upgradedSilk;
  }

  return { next, ok: true, upgradedMask, upgradedSilk };
}

export function dropCocoonOnDeath(
  econ: EconomyProgress,
  x: number,
  y: number
): EconomyProgress {
  if (econ.looseRosaries <= 0) return econ;
  return {
    ...econ,
    looseRosaries: 0,
    cocoon: {
      active: true,
      x,
      y,
      rosaries: econ.looseRosaries,
      bobPhase: 0,
    },
  };
}

export function recoverCocoon(econ: EconomyProgress): {
  next: EconomyProgress;
  recoveredRosaries: number;
} {
  if (!econ.cocoon || !econ.cocoon.active) {
    return { next: econ, recoveredRosaries: 0 };
  }
  const amount = Math.max(0, Math.floor(econ.cocoon.rosaries));
  return {
    recoveredRosaries: amount,
    next: {
      ...econ,
      looseRosaries: econ.looseRosaries + amount,
      cocoon: null,
    },
  };
}

export function parseEconomyProgress(raw: string | null): EconomyProgress {
  const def = createInitialEconomyProgress();
  if (!raw) return def;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return def;
    const obj = parsed as Record<string, unknown>;

    const num = (k: string, fallback: number, max = 999999) =>
      typeof obj[k] === 'number' && Number.isFinite(obj[k]) && (obj[k] as number) >= 0
        ? Math.min(max, Math.floor(obj[k] as number))
        : fallback;

    const strArr = (k: string, fallback: string[] = []) =>
      Array.isArray(obj[k])
        ? Array.from(new Set(obj[k].filter((s): s is string => typeof s === 'string')))
        : fallback;

    let cocoon: DeathCocoon | null = null;
    if (obj.cocoon && typeof obj.cocoon === 'object') {
      const c = obj.cocoon as Record<string, unknown>;
      if (
        c.active === true &&
        typeof c.x === 'number' &&
        typeof c.y === 'number' &&
        typeof c.rosaries === 'number' &&
        c.rosaries > 0
      ) {
        cocoon = {
          active: true,
          x: c.x,
          y: c.y,
          rosaries: Math.floor(c.rosaries),
          bobPhase: 0,
        };
      }
    }

    return {
      looseRosaries: num('looseRosaries', def.looseRosaries),
      rosaryNecklaces: num('rosaryNecklaces', 0),
      maskShards: num('maskShards', 0, 3),
      permanentBonusMasks: num('permanentBonusMasks', 0, 6),
      spoolFragments: num('spoolFragments', 0, 3),
      permanentBonusSilk: num('permanentBonusSilk', 0, 150),
      collectedNodes: strArr('collectedNodes'),
      openedSecrets: strArr('openedSecrets'),
      resonatedTablets: strArr('resonatedTablets'),
      shopPurchasedIds: strArr('shopPurchasedIds'),
      hasCompass: Boolean(obj.hasCompass),
      visitedZones: strArr('visitedZones', ['The Bramble Threshold']),
      cocoon,
    };
  } catch {
    return def;
  }
}

export function serializeEconomyProgress(econ: EconomyProgress): string {
  return JSON.stringify(econ);
}
