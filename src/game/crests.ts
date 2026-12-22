import type { CrestId, ToolId } from './types';

export interface CrestDef {
  id: CrestId;
  name: string;
  subtitle: string;
  description: string;
  reachMult: number;
  cooldownMult: number;
  damageMult: number;
  knockbackMult: number;
  silkMult: number;
  pogoStyle: 'diagonal' | 'vertical';
  pogoBounceMult: number;
  spawnsSilkOrbs: boolean;
  sparkTrails: boolean;
  /** Multiplier on E Bind healing channel duration (lower = faster heal) */
  bindDurationMult: number;
  bindStyle: 'loom_weave' | 'scythe_ward' | 'quick_stitch';
  /** Half-angle in radians of the slash crescent arc */
  arcHalfAngle: number;
  /** Thickness multiplier of the slash crescent arc relative to reach */
  arcThicknessMult: number;
  /** Multiplier on active slash swing animation duration */
  slashDurationMult: number;
  arcOuterColor: string;
  arcInnerColor: string;
  accent: string;
}

export interface ToolDef {
  id: ToolId;
  name: string;
  subtitle: string;
  description: string;
  baseMaxCharges: number;
  shardCostPerCharge: number;
  accent: string;
}

export interface CrestLoadoutState {
  equippedCrest: CrestId;
  unlockedCrests: CrestId[];
  unlockedTools: ToolId[];
  equippedTools: [ToolId | null, ToolId | null];
  toolCharges: Record<ToolId, number>;
  activeToolSlot: 0 | 1;
  toolUpgradeOwned: boolean;
}

export const LOADOUT_STORAGE_KEY = 'thornweaver_loadout_v1';

export const CRESTS: readonly CrestDef[] = [
  {
    id: 'hunter',
    name: 'Hunter Crest',
    subtitle: 'Balanced Crescent · Diagonal Pogo',
    description:
      'Disciplined weaver stance. Balanced crescent slashes, 45° diagonal pogo thrusts, and steady Silk recovery.',
    reachMult: 1.0,
    cooldownMult: 1.0,
    damageMult: 1.0,
    knockbackMult: 1.0,
    silkMult: 1.0,
    pogoStyle: 'diagonal',
    pogoBounceMult: 1.0,
    spawnsSilkOrbs: false,
    sparkTrails: false,
    bindDurationMult: 1.0,
    bindStyle: 'loom_weave',
    arcHalfAngle: 1.22,
    arcThicknessMult: 0.31,
    slashDurationMult: 1.0,
    arcOuterColor: '#c93c42',
    arcInnerColor: '#fcf8ee',
    accent: '#e05a5a',
  },
  {
    id: 'reaper',
    name: 'Reaper Crest',
    subtitle: 'Heavy Sweeping Arc · +35% Silk Orbs',
    description:
      'Broad scythe-like sweeps with heavy knockback, vertical pogo drops, slower warding Bind (+8 Silk refund), and +35% Silk via drifting Silk Orbs.',
    reachMult: 1.28,
    cooldownMult: 1.24,
    damageMult: 1.24,
    knockbackMult: 1.65,
    silkMult: 1.35,
    pogoStyle: 'vertical',
    pogoBounceMult: 1.08,
    spawnsSilkOrbs: true,
    sparkTrails: false,
    bindDurationMult: 1.22,
    bindStyle: 'scythe_ward',
    arcHalfAngle: 1.48,
    arcThicknessMult: 0.36,
    slashDurationMult: 1.22,
    arcOuterColor: '#c88b32',
    arcInnerColor: '#fff1c2',
    accent: '#f2c96d',
  },
  {
    id: 'wanderer',
    name: 'Wanderer Crest',
    subtitle: 'Rapid Stabs · Quick-Stitch Bind',
    description:
      'Frenzied tight-range needle thrusts with rapid attack cadence, crisp vertical pogo hops, rapid Quick-Stitch Bind (28% faster), and silver spark trails.',
    reachMult: 0.78,
    cooldownMult: 0.62,
    damageMult: 0.85,
    knockbackMult: 0.72,
    silkMult: 0.9,
    pogoStyle: 'vertical',
    pogoBounceMult: 1.04,
    spawnsSilkOrbs: false,
    sparkTrails: true,
    bindDurationMult: 0.72,
    bindStyle: 'quick_stitch',
    arcHalfAngle: 0.76,
    arcThicknessMult: 0.21,
    slashDurationMult: 0.74,
    arcOuterColor: '#56aef0',
    arcInnerColor: '#eef7ff',
    accent: '#7cc4fa',
  },
];

export const TOOLS: readonly ToolDef[] = [
  {
    id: 'straight_pins',
    name: 'Straight Pins',
    subtitle: '6 Charges · Ranged Needle',
    description:
      'Rapidly flings a keen iron pin straight ahead for safe long-range pokes and airborne snipes.',
    baseMaxCharges: 6,
    shardCostPerCharge: 2,
    accent: '#d8e3f5',
  },
  {
    id: 'sting_shard',
    name: 'Sting Shard',
    subtitle: '3 Charges · Hovering Trap',
    description:
      'Suspends a silk-tethered spike snare in mid-air that detonates into piercing shards on contact or after 4s.',
    baseMaxCharges: 3,
    shardCostPerCharge: 5,
    accent: '#f2a463',
  },
  {
    id: 'flea_brew',
    name: 'Flea Brew',
    subtitle: '2 Charges · +30% Speed Surge',
    description:
      'Amber tonic boosting movement speed and needle attack speed by 30% for 6 seconds.',
    baseMaxCharges: 2,
    shardCostPerCharge: 8,
    accent: '#f5cc5d',
  },
];

const VALID_CRESTS = new Set<string>(CRESTS.map((c) => c.id));
const VALID_TOOLS = new Set<string>(TOOLS.map((t) => t.id));

export function getCrestDef(id: CrestId): CrestDef {
  return CRESTS.find((c) => c.id === id) ?? CRESTS[0];
}

export function getToolDef(id: ToolId): ToolDef {
  return TOOLS.find((t) => t.id === id) ?? TOOLS[0];
}

export function getToolMaxCharges(id: ToolId, upgraded: boolean): number {
  const def = getToolDef(id);
  return def.baseMaxCharges + (upgraded ? 2 : 0);
}

export function getAllToolMaxCharges(upgraded: boolean): Record<ToolId, number> {
  return {
    straight_pins: getToolMaxCharges('straight_pins', upgraded),
    sting_shard: getToolMaxCharges('sting_shard', upgraded),
    flea_brew: getToolMaxCharges('flea_brew', upgraded),
  };
}

export function createInitialLoadout(): CrestLoadoutState {
  return {
    equippedCrest: 'hunter',
    unlockedCrests: ['hunter', 'reaper', 'wanderer'],
    unlockedTools: ['straight_pins', 'sting_shard', 'flea_brew'],
    equippedTools: ['straight_pins', 'flea_brew'],
    toolCharges: {
      straight_pins: 6,
      sting_shard: 3,
      flea_brew: 2,
    },
    activeToolSlot: 0,
    toolUpgradeOwned: false,
  };
}

/**
 * Refills equipped & unlocked tool charges at a Bench, consuming Shell Shards
 * proportionally for each restored charge.
 */
export function replenishToolsAtBench(
  loadout: CrestLoadoutState,
  availableShards: number
): { nextLoadout: CrestLoadoutState; remainingShards: number; chargesRestored: number; shardsSpent: number } {
  let shards = Math.max(0, Math.floor(availableShards));
  let chargesRestored = 0;
  let shardsSpent = 0;
  const nextCharges: Record<ToolId, number> = { ...loadout.toolCharges };

  // Prioritize currently equipped tool slots first, then any other unlocked tools
  const orderedTools: ToolId[] = [];
  for (const t of loadout.equippedTools) {
    if (t && !orderedTools.includes(t)) orderedTools.push(t);
  }
  for (const t of loadout.unlockedTools) {
    if (!orderedTools.includes(t)) orderedTools.push(t);
  }

  for (const tid of orderedTools) {
    const def = getToolDef(tid);
    const maxC = getToolMaxCharges(tid, loadout.toolUpgradeOwned);
    let cur = Math.min(maxC, Math.max(0, nextCharges[tid] ?? 0));
    while (cur < maxC && shards >= def.shardCostPerCharge) {
      shards -= def.shardCostPerCharge;
      shardsSpent += def.shardCostPerCharge;
      cur += 1;
      chargesRestored += 1;
    }
    nextCharges[tid] = cur;
  }

  return {
    nextLoadout: {
      ...loadout,
      toolCharges: nextCharges,
    },
    remainingShards: shards,
    chargesRestored,
    shardsSpent,
  };
}

export function equipCrestInLoadout(loadout: CrestLoadoutState, crestId: CrestId): CrestLoadoutState {
  if (!loadout.unlockedCrests.includes(crestId)) return loadout;
  return { ...loadout, equippedCrest: crestId };
}

export function assignToolToSlot(
  loadout: CrestLoadoutState,
  slot: 0 | 1,
  toolId: ToolId | null
): CrestLoadoutState {
  if (toolId && !loadout.unlockedTools.includes(toolId)) return loadout;
  const nextSlots: [ToolId | null, ToolId | null] = [...loadout.equippedTools] as [
    ToolId | null,
    ToolId | null,
  ];
  const otherSlot: 0 | 1 = slot === 0 ? 1 : 0;
  if (toolId !== null && nextSlots[otherSlot] === toolId) {
    // Swap slots cleanly rather than duplicating the same tool
    nextSlots[otherSlot] = nextSlots[slot];
  }
  nextSlots[slot] = toolId;
  return {
    ...loadout,
    equippedTools: nextSlots,
  };
}

export function parseLoadout(raw: string | null): CrestLoadoutState {
  const def = createInitialLoadout();
  if (!raw) return def;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return def;
    const obj = parsed as Record<string, unknown>;

    const equippedCrest: CrestId =
      typeof obj.equippedCrest === 'string' && VALID_CRESTS.has(obj.equippedCrest)
        ? (obj.equippedCrest as CrestId)
        : def.equippedCrest;

    const toolUpgradeOwned = Boolean(obj.toolUpgradeOwned);

    const slot0: ToolId | null =
      Array.isArray(obj.equippedTools) &&
      typeof obj.equippedTools[0] === 'string' &&
      VALID_TOOLS.has(obj.equippedTools[0])
        ? (obj.equippedTools[0] as ToolId)
        : def.equippedTools[0];
    const slot1Raw: ToolId | null =
      Array.isArray(obj.equippedTools) &&
      typeof obj.equippedTools[1] === 'string' &&
      VALID_TOOLS.has(obj.equippedTools[1])
        ? (obj.equippedTools[1] as ToolId)
        : def.equippedTools[1];
    const slot1 = slot1Raw === slot0 ? null : slot1Raw;

    const toolCharges: Record<ToolId, number> = { ...def.toolCharges };
    if (obj.toolCharges && typeof obj.toolCharges === 'object') {
      const ch = obj.toolCharges as Record<string, unknown>;
      for (const tid of TOOLS.map((t) => t.id)) {
        const maxC = getToolMaxCharges(tid, toolUpgradeOwned);
        const rawVal = ch[tid];
        if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
          toolCharges[tid] = Math.max(0, Math.min(maxC, Math.floor(rawVal)));
        } else {
          toolCharges[tid] = maxC;
        }
      }
    }

    const activeToolSlot: 0 | 1 = obj.activeToolSlot === 1 ? 1 : 0;

    return {
      equippedCrest,
      unlockedCrests: ['hunter', 'reaper', 'wanderer'],
      unlockedTools: ['straight_pins', 'sting_shard', 'flea_brew'],
      equippedTools: [slot0, slot1],
      toolCharges,
      activeToolSlot,
      toolUpgradeOwned,
    };
  } catch {
    return def;
  }
}

export function serializeLoadout(loadout: CrestLoadoutState): string {
  return JSON.stringify(loadout);
}
