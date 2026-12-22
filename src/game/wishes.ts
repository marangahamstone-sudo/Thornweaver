import type { CodexProgress } from './codex';
import type { EnemyArchetype } from './types';

export type WishId = 'wish_fleas' | 'wish_hunter' | 'wish_flower' | 'wish_melodies';

export interface WishDefinition {
  id: WishId;
  title: string;
  giver: string;
  summary: string;
  rewardText: string;
  accent: string;
}

export const HUNTER_JOURNAL_TARGETS: ReadonlyArray<{
  archetype: Extract<
    EnemyArchetype,
    | 'skitterer'
    | 'moss_pilgrim'
    | 'bell_moth'
    | 'bell_hopper'
    | 'spindle_charger'
    | 'weaver_pod'
    | 'gloom_stalker'
  >;
  name: string;
  target: number;
}> = [
  { archetype: 'skitterer', name: 'Bramble Skitterer', target: 3 },
  { archetype: 'moss_pilgrim', name: 'Moss-Shell Pilgrim', target: 2 },
  { archetype: 'bell_moth', name: 'Choir Bell-Moth', target: 3 },
  { archetype: 'bell_hopper', name: 'Gilded Bell-Hopper', target: 2 },
  { archetype: 'spindle_charger', name: 'Spindle Charger', target: 2 },
  { archetype: 'weaver_pod', name: 'Loom Weaver-Pod', target: 2 },
  { archetype: 'gloom_stalker', name: 'Gloom-Loom Stalker', target: 2 },
];

export const WISH_DEFINITIONS: readonly WishDefinition[] = [
  {
    id: 'wish_fleas',
    title: 'Lost Fleas of the Vault',
    giver: 'Flea Caravan Master',
    summary:
      'Rescue all 6 trapped fleas hidden behind cracked masonry, steam shafts, and gauntlets across all 4 biomes.',
    rewardText: '3 Fleas: +60 Rosaries · 6 Fleas: +1 Mask Shard & +100 Rosaries',
    accent: '#fde68a',
  },
  {
    id: 'wish_hunter',
    title: "Hunter's Journal Mastery",
    giver: 'Old Chronicler',
    summary:
      'Slay target numbers of every common cavern archetype across the Pale Bramble to complete your field notes.',
    rewardText: '+15% Permanent Needle Damage & +75 Rosaries',
    accent: '#fca5a5',
  },
  {
    id: 'wish_flower',
    title: 'Delicate Silk Flower',
    giver: 'Mourning Weaver',
    summary:
      'Carry the fragile luminous bloom from the Crossroads Hub pedestal to the Weeping Aqueducts Shrine without taking damage or fast-traveling.',
    rewardText: '+1 Full Permanent Porcelain Mask',
    accent: '#f9a8d4',
  },
  {
    id: 'wish_melodies',
    title: 'Ancient Melodies',
    giver: 'Choir Bellkeeper',
    summary:
      'Seek and ring the 3 hidden Weaver Bells across the Grotto, Foundry, and Aqueducts to unseal the Grand Citadel Elevator.',
    rewardText: 'Unlocks Final Citadel Elevator & +90 Rosaries',
    accent: '#7dd3fc',
  },
];

export interface HunterEntryProgress {
  archetype: EnemyArchetype;
  name: string;
  current: number;
  target: number;
  done: boolean;
}

export function getHunterJournalProgress(codex: CodexProgress): {
  entries: HunterEntryProgress[];
  completedCount: number;
  totalArchetypes: number;
  allComplete: boolean;
} {
  const entries: HunterEntryProgress[] = HUNTER_JOURNAL_TARGETS.map((item) => {
    const raw = codex.enemiesDefeated[item.archetype] ?? 0;
    const current = Math.min(item.target, raw);
    return {
      archetype: item.archetype,
      name: item.name,
      current,
      target: item.target,
      done: raw >= item.target,
    };
  });
  const completedCount = entries.filter((e) => e.done).length;
  return {
    entries,
    completedCount,
    totalArchetypes: entries.length,
    allComplete: completedCount >= entries.length,
  };
}

export function getLostFleaProgress(rescuedFleaIds: readonly string[]): {
  count: number;
  total: number;
  milestone3Reached: boolean;
  allRescued: boolean;
} {
  const count = rescuedFleaIds.length;
  return {
    count,
    total: 6,
    milestone3Reached: count >= 3,
    allRescued: count >= 6,
  };
}

export function getWeaverBellProgress(collectedBellIds: readonly string[]): {
  count: number;
  total: number;
  elevatorUnlocked: boolean;
} {
  const count = collectedBellIds.length;
  return {
    count,
    total: 3,
    elevatorUnlocked: count >= 3,
  };
}
