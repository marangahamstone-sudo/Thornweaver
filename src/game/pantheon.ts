import type { BindingId, EnemyArchetype } from './types';

export interface BindingDef {
  id: BindingId;
  name: string;
  subtitle: string;
  description: string;
  accent: string;
}

export interface PantheonRecords {
  bestTimeMs: number | null;
  clears: number;
  clearedBindings: BindingId[];
  radiantBosses: string[];
}

export const PANTHEON_STORAGE_KEY = 'thornweaver_pantheon_v1';

export const PANTHEON_BINDINGS: readonly BindingDef[] = [
  {
    id: 'shell',
    name: 'Shell Binding',
    subtitle: 'Max 4 Masks',
    description: 'Binds your porcelain vessel, capping maximum health at 4 Masks for the entire Pantheon.',
    accent: '#e2d9c6',
  },
  {
    id: 'nail',
    name: 'Nail Binding',
    subtitle: '-25% Needle Damage',
    description: 'Dulls the thorn-rapier edge, reducing melee Needle damage by 25%.',
    accent: '#9db4d8',
  },
  {
    id: 'soul',
    name: 'Soul Binding',
    subtitle: 'Single Silk Charge',
    description: 'Restricts your Silk Spool to 45 maximum capacity—just enough for one Bind or Spell.',
    accent: '#f2c96d',
  },
  {
    id: 'tools',
    name: 'Tools Binding',
    subtitle: 'Tools Sealed',
    description: 'Seals your craftable Tools satchel for the duration of the Pantheon rush.',
    accent: '#e07b5c',
  },
];

export const PANTHEON_BOSS_SEQUENCE: readonly {
  stage: number;
  archetype: Extract<EnemyArchetype, 'boss_vesper' | 'scarlet_cantor' | 'lady_hornet'>;
  title: string;
  subtitle: string;
}[] = [
  {
    stage: 1,
    archetype: 'boss_vesper',
    title: 'THE HOLLOW WARDEN',
    subtitle: 'Godhome Resonance · 1 of 3',
  },
  {
    stage: 2,
    archetype: 'scarlet_cantor',
    title: 'SCARLET CANTOR',
    subtitle: 'Ember Rite · 2 of 3',
  },
  {
    stage: 3,
    archetype: 'lady_hornet',
    title: 'LADY HORNET OF THE SPIRE',
    subtitle: 'Apex Duel · 3 of 3',
  },
];

const VALID_BINDINGS = new Set<string>(PANTHEON_BINDINGS.map((b) => b.id));

export function createInitialPantheonRecords(): PantheonRecords {
  return {
    bestTimeMs: null,
    clears: 0,
    clearedBindings: [],
    radiantBosses: [],
  };
}

export function formatPrecisionTime(ms: number): string {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(safeMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const centis = Math.floor((safeMs % 1000) / 10);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${centis.toString().padStart(2, '0')}`;
}

export function applyBindingCaps(params: {
  baseMaxMasks: number;
  baseMaxSilk: number;
  bindings: readonly BindingId[];
}): { maxMasks: number; maxSilk: number; nailMult: number; toolsDisabled: boolean } {
  const has = (id: BindingId) => params.bindings.includes(id);
  return {
    maxMasks: has('shell') ? Math.min(4, params.baseMaxMasks) : params.baseMaxMasks,
    maxSilk: has('soul') ? Math.min(45, params.baseMaxSilk) : params.baseMaxSilk,
    nailMult: has('nail') ? 0.75 : 1.0,
    toolsDisabled: has('tools'),
  };
}

export function recordPantheonClear(
  prev: PantheonRecords,
  timeMs: number,
  activeBindings: readonly BindingId[],
  radiantBossIds: readonly string[]
): PantheonRecords {
  const nextBest =
    prev.bestTimeMs === null ? Math.max(1, Math.round(timeMs)) : Math.min(prev.bestTimeMs, Math.round(timeMs));
  const bindingsSet = new Set<BindingId>([...prev.clearedBindings, ...activeBindings]);
  const radiantSet = new Set<string>([...prev.radiantBosses, ...radiantBossIds]);
  return {
    bestTimeMs: nextBest,
    clears: prev.clears + 1,
    clearedBindings: Array.from(bindingsSet),
    radiantBosses: Array.from(radiantSet),
  };
}

export function parsePantheonRecords(raw: string | null): PantheonRecords {
  const def = createInitialPantheonRecords();
  if (!raw) return def;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return def;
    const obj = parsed as Record<string, unknown>;
    const bestTimeMs =
      typeof obj.bestTimeMs === 'number' && Number.isFinite(obj.bestTimeMs) && obj.bestTimeMs > 0
        ? Math.round(obj.bestTimeMs)
        : null;
    const clears =
      typeof obj.clears === 'number' && Number.isFinite(obj.clears) && obj.clears >= 0
        ? Math.floor(obj.clears)
        : 0;
    const clearedBindings: BindingId[] = Array.isArray(obj.clearedBindings)
      ? Array.from(new Set(obj.clearedBindings.filter((b): b is BindingId => typeof b === 'string' && VALID_BINDINGS.has(b))))
      : [];
    const radiantBosses: string[] = Array.isArray(obj.radiantBosses)
      ? Array.from(new Set(obj.radiantBosses.filter((s): s is string => typeof s === 'string')))
      : [];
    return { bestTimeMs, clears, clearedBindings, radiantBosses };
  } catch {
    return def;
  }
}

export function serializePantheonRecords(rec: PantheonRecords): string {
  return JSON.stringify(rec);
}
