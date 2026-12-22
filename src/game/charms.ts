export type CharmId =
  | 'longneedle'
  | 'swift_thread'
  | 'dewshell'
  | 'haste_bind'
  | 'chime_catcher'
  | 'resonant_coil'
  | 'shard_magnet'
  | 'steady_stance'
  | 'crimson_heart'
  | 'gilded_crest';

export interface CharmDef {
  id: CharmId;
  name: string;
  subtitle: string;
  description: string;
  notches: number;
  shardCost: number;
  starter?: boolean;
  accent: string;
}

export interface CharmModifiers {
  reachMult: number;
  slashCooldownMult: number;
  nailDamageMult: number;
  silkGainMult: number;
  spellCostMult: number;
  spellDamageMult: number;
  bindDuration: number;
  bonusDewMasks: number;
  extraMaxMasks: number;
  shardMagnetRadius: number;
  noRecoil: boolean;
  wakeCooldownMult: number;
  dashFlameOrb: boolean;
}

export interface MetaProgress {
  shards: number;
  unlockedCharmIds: CharmId[];
  equippedCharmIds: CharmId[];
  maxNotches: number;
  dreamDefeats: number;
  scarletDefeats: number;
  pantheonClears: number;
}

export const META_STORAGE_KEY = 'thornweaver_meta_v1';
export const BASE_NOTCHES = 5;
export const MAX_NOTCHES = 10;

export const CHARMS: readonly CharmDef[] = [
  {
    id: 'longneedle',
    name: 'Longneedle',
    subtitle: 'Extended Reach',
    description: 'Increases thorn-rapier slash reach and arc radius by 35%.',
    notches: 2,
    shardCost: 0,
    starter: true,
    accent: '#dce4f7',
  },
  {
    id: 'swift_thread',
    name: 'Swift Thread',
    subtitle: 'Rapid Strike',
    description: 'Shortens slash recovery cooldown by 30% for aggressive nail combos.',
    notches: 2,
    shardCost: 0,
    starter: true,
    accent: '#f2c96d',
  },
  {
    id: 'dewshell',
    name: 'Dewshell',
    subtitle: 'Lifeblood Blessing',
    description: 'Grants +2 azure Vital Dew bonus masks at run start and when resting at a bench.',
    notches: 2,
    shardCost: 0,
    starter: true,
    accent: '#63b3ed',
  },
  {
    id: 'shard_magnet',
    name: 'Shard Magnet',
    subtitle: 'Swarm Pull',
    description: 'Draws fallen brass Shards from across the chamber straight to Lyra.',
    notches: 1,
    shardCost: 45,
    accent: '#e0b865',
  },
  {
    id: 'steady_stance',
    name: 'Steady Stance',
    subtitle: 'Unbroken Footing',
    description: 'Eliminates strike recoil and deals +15% extra damage to staggered foes.',
    notches: 1,
    shardCost: 65,
    accent: '#a3b3cc',
  },
  {
    id: 'chime_catcher',
    name: 'Chime-Catcher',
    subtitle: 'Abundant Silk',
    description: 'Increases Silk gathered from every melee hit and pogo strike by 50%.',
    notches: 2,
    shardCost: 80,
    accent: '#f5efe0',
  },
  {
    id: 'haste_bind',
    name: 'Haste Bind',
    subtitle: 'Quick Focus',
    description: 'Nearly doubles Focus/Bind healing speed (0.55s → 0.30s channel).',
    notches: 2,
    shardCost: 90,
    accent: '#f6d88b',
  },
  {
    id: 'resonant_coil',
    name: 'Resonant Coil',
    subtitle: 'Spell Weaver',
    description: 'Lowers Silk spell and Wake Word costs by 30% and boosts spell damage by 25%.',
    notches: 2,
    shardCost: 110,
    accent: '#b794f4',
  },
  {
    id: 'crimson_heart',
    name: 'Crimson Heart',
    subtitle: 'Scarlet Choir Pact',
    description: 'Ignites strikes for +40% nail damage and releases a burning ember orb when dashing.',
    notches: 3,
    shardCost: 160,
    accent: '#e5504a',
  },
  {
    id: 'gilded_crest',
    name: 'Gilded Crest',
    subtitle: 'Ascendant Seal',
    description: 'Grants +1 permanent Porcelain Mask and halves Wake Resonance cooldown.',
    notches: 3,
    shardCost: 210,
    accent: '#f5cb66',
  },
];

const VALID_CHARM_IDS: ReadonlySet<string> = new Set(CHARMS.map((c) => c.id));

export function getCharmDef(id: CharmId): CharmDef | undefined {
  return CHARMS.find((c) => c.id === id);
}

export function createInitialMetaProgress(): MetaProgress {
  return {
    shards: 60,
    unlockedCharmIds: CHARMS.filter((c) => c.starter).map((c) => c.id),
    equippedCharmIds: ['longneedle'],
    maxNotches: BASE_NOTCHES,
    dreamDefeats: 0,
    scarletDefeats: 0,
    pantheonClears: 0,
  };
}

export function getUsedNotches(equippedIds: readonly CharmId[]): number {
  let total = 0;
  for (const id of equippedIds) {
    const def = getCharmDef(id);
    if (def) total += def.notches;
  }
  return total;
}

export function getNotchUpgradeCost(currentMaxNotches: number): number | null {
  if (currentMaxNotches >= MAX_NOTCHES) return null;
  return 75 + (currentMaxNotches - BASE_NOTCHES) * 55;
}

export function toggleEquipCharm(
  meta: MetaProgress,
  charmId: CharmId
): { next: MetaProgress; reason?: 'locked' | 'notches' } {
  const def = getCharmDef(charmId);
  if (!def || !meta.unlockedCharmIds.includes(charmId)) {
    return { next: meta, reason: 'locked' };
  }
  if (meta.equippedCharmIds.includes(charmId)) {
    return {
      next: {
        ...meta,
        equippedCharmIds: meta.equippedCharmIds.filter((id) => id !== charmId),
      },
    };
  }
  const used = getUsedNotches(meta.equippedCharmIds);
  if (used + def.notches > meta.maxNotches) {
    return { next: meta, reason: 'notches' };
  }
  return {
    next: {
      ...meta,
      equippedCharmIds: [...meta.equippedCharmIds, charmId],
    },
  };
}

export function buyCharm(
  meta: MetaProgress,
  charmId: CharmId
): { next: MetaProgress; ok: boolean; reason?: 'owned' | 'shards' } {
  const def = getCharmDef(charmId);
  if (!def) return { next: meta, ok: false };
  if (meta.unlockedCharmIds.includes(charmId)) {
    return { next: meta, ok: false, reason: 'owned' };
  }
  if (meta.shards < def.shardCost) {
    return { next: meta, ok: false, reason: 'shards' };
  }
  return {
    ok: true,
    next: {
      ...meta,
      shards: meta.shards - def.shardCost,
      unlockedCharmIds: [...meta.unlockedCharmIds, charmId],
    },
  };
}

export function buyNotchUpgrade(
  meta: MetaProgress
): { next: MetaProgress; ok: boolean; reason?: 'max' | 'shards' } {
  const cost = getNotchUpgradeCost(meta.maxNotches);
  if (cost === null) return { next: meta, ok: false, reason: 'max' };
  if (meta.shards < cost) return { next: meta, ok: false, reason: 'shards' };
  return {
    ok: true,
    next: {
      ...meta,
      shards: meta.shards - cost,
      maxNotches: meta.maxNotches + 1,
    },
  };
}

export function computeCharmModifiers(equippedIds: readonly CharmId[]): CharmModifiers {
  const has = (id: CharmId) => equippedIds.includes(id);
  return {
    reachMult: has('longneedle') ? 1.35 : 1.0,
    slashCooldownMult: has('swift_thread') ? 0.70 : 1.0,
    nailDamageMult: has('crimson_heart') ? 1.40 : 1.0,
    silkGainMult: has('chime_catcher') ? 1.50 : 1.0,
    spellCostMult: has('resonant_coil') ? 0.70 : 1.0,
    spellDamageMult: has('resonant_coil') ? 1.25 : 1.0,
    bindDuration: has('haste_bind') ? 0.30 : 0.55,
    bonusDewMasks: has('dewshell') ? 2 : 0,
    extraMaxMasks: has('gilded_crest') ? 1 : 0,
    shardMagnetRadius: has('shard_magnet') ? 420 : 88,
    noRecoil: has('steady_stance'),
    wakeCooldownMult: has('gilded_crest') ? 0.50 : 1.0,
    dashFlameOrb: has('crimson_heart'),
  };
}

export function parseMetaProgress(raw: string | null): MetaProgress {
  if (!raw) return createInitialMetaProgress();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return createInitialMetaProgress();
    const obj = parsed as Record<string, unknown>;
    const starterIds = CHARMS.filter((c) => c.starter).map((c) => c.id);

    const unlockedSet = new Set<CharmId>(starterIds);
    if (Array.isArray(obj.unlockedCharmIds)) {
      for (const id of obj.unlockedCharmIds) {
        if (typeof id === 'string' && VALID_CHARM_IDS.has(id)) {
          unlockedSet.add(id as CharmId);
        }
      }
    }
    const unlockedCharmIds = Array.from(unlockedSet);

    const maxNotches =
      typeof obj.maxNotches === 'number' && Number.isFinite(obj.maxNotches)
        ? Math.max(BASE_NOTCHES, Math.min(MAX_NOTCHES, Math.floor(obj.maxNotches)))
        : BASE_NOTCHES;

    const equippedCharmIds: CharmId[] = [];
    let used = 0;
    if (Array.isArray(obj.equippedCharmIds)) {
      for (const id of obj.equippedCharmIds) {
        if (
          typeof id === 'string' &&
          VALID_CHARM_IDS.has(id) &&
          unlockedSet.has(id as CharmId) &&
          !equippedCharmIds.includes(id as CharmId)
        ) {
          const def = getCharmDef(id as CharmId);
          if (def && used + def.notches <= maxNotches) {
            equippedCharmIds.push(id as CharmId);
            used += def.notches;
          }
        }
      }
    }

    const shards =
      typeof obj.shards === 'number' && Number.isFinite(obj.shards) && obj.shards >= 0
        ? Math.floor(obj.shards)
        : 60;
    const dreamDefeats =
      typeof obj.dreamDefeats === 'number' && Number.isFinite(obj.dreamDefeats) && obj.dreamDefeats >= 0
        ? Math.floor(obj.dreamDefeats)
        : 0;
    const scarletDefeats =
      typeof obj.scarletDefeats === 'number' && Number.isFinite(obj.scarletDefeats) && obj.scarletDefeats >= 0
        ? Math.floor(obj.scarletDefeats)
        : 0;
    const pantheonClears =
      typeof obj.pantheonClears === 'number' && Number.isFinite(obj.pantheonClears) && obj.pantheonClears >= 0
        ? Math.floor(obj.pantheonClears)
        : 0;

    return {
      shards,
      unlockedCharmIds,
      equippedCharmIds,
      maxNotches,
      dreamDefeats,
      scarletDefeats,
      pantheonClears,
    };
  } catch {
    return createInitialMetaProgress();
  }
}

export function serializeMetaProgress(meta: MetaProgress): string {
  return JSON.stringify(meta);
}
