import type { EnemyArchetype } from './types';

export type CodexCategory = 'bosses' | 'enemies' | 'items';

export interface CodexEntry {
  id: string;
  category: CodexCategory;
  name: string;
  subtitle: string;
  zone: string;
  hint: string;
  quote: string;
  description: string;
  fieldNote: string;
  /** Present for enemies and bosses */
  archetype?: EnemyArchetype;
  maxHp?: number;
}

export interface CodexProgress {
  enemiesDefeated: Partial<Record<EnemyArchetype, number>>;
  itemsFound: string[];
  bossDefeats: number;
}

export const CODEX_STORAGE_KEY = 'thornweaver_codex_v1';

export const CODEX_ENTRIES: readonly CodexEntry[] = [
  // ==================== BOSSES ====================
  {
    id: 'boss_vesper',
    category: 'bosses',
    archetype: 'boss_vesper',
    name: 'The Hollow Warden',
    subtitle: 'Keeper of the Pale Bramble',
    zone: 'Gilded Bell-Sanctum',
    maxHp: 420,
    hint: 'Await the tolling beyond the Sanctuary Bench at the summit of the Nave.',
    quote: '“So long as the bronze tongue swings, no thread leaves this vault unbroken.”',
    description:
      'Once the senior cantor of the Pale Bramble Choir, the Hollow Warden bound his carapace in gilded stoles when the looms fell quiet. Beneath the ornate crown, orange blight smolders—waiting to erupt when driven below half vitality.',
    fieldNote:
      'Give the Warden space when he backsteps, and watch the ceiling during his Phase 2 roar: falling stalactites can be dashed between or pogoed off for silk. Strike deeply when he kneels staggered every nine hits.',
  },
  {
    id: 'boss_lady_hornet',
    category: 'bosses',
    archetype: 'lady_hornet',
    name: 'Lady Hornet of the Spire',
    subtitle: 'Sentinel of the Crimson Loom',
    zone: 'Crimson Spire Arena',
    maxHp: 360,
    hint: 'Step through the unsealed eastern gate beyond the Bell-Sanctum, or enter via Sanctum Trials.',
    quote: '“Hold your needle steady, wanderer. Only swift thread crosses the spire.”',
    description:
      'An agile duelist sworn to guard the high crimson spire. Armed with a slender tapered needle and spools of razor gossamer, she tests challengers through rhythmic lunges, aerial dives, and sweeping thread traps.',
    fieldNote:
      'Read her crouch before a Needle Lunge and jump or pogo both passes of her Needle Throw. When she suspends for Gossamer Thread Storm, dash clear and punish with a Thread Lance.',
  },
  {
    id: 'boss_scarlet_cantor',
    category: 'bosses',
    archetype: 'scarlet_cantor',
    name: 'Scarlet Cantor, Wick-Bearer',
    subtitle: 'Master of the Ember Rite',
    zone: 'Sanctum Trial Arena',
    maxHp: 380,
    hint: 'Summon this crimson ritual duel through the Sanctum Trials or Pantheon Gauntlet.',
    quote: '“Burn the quiet dark to ash, and let the lantern ring anew.”',
    description:
      'A nocturnal troupe master clad in singed velvet whose flame-lantern drifts into the Pale Bramble only when invited by daring challengers. Every leap and sweeping bow keeps strict tempo with the crackling embers around the sanctum.',
    fieldNote:
      'Vanishes into crimson moths between rapid horizontal dash-slashes and soaring ember volleys. Stay calm, read his scarlet bow telegraph, and punish his landing recovery with a Thread Lance or Dive Slam.',
  },
  {
    id: 'boss_moss_mother',
    category: 'bosses',
    archetype: 'boss_moss_mother',
    name: 'Moss Mother',
    subtitle: 'Brood Matron of the Grotto',
    zone: 'Mossy Grotto',
    maxHp: 280,
    hint: 'Roosts in the eastern bower of the Mossy Grotto beyond the Hanging Choir Vault.',
    quote: '“Every damp stone in the roots cradles her brood beneath tangled moss.”',
    description:
      'A towering winged guardian overgrown with pale moss and thorny vines. She swoops across her bower to crush intruders, shakes down clusters of stinging spores, and guards the ancient Mantis Grip crest.',
    fieldNote:
      'Jump over her low swoop-slam to pogo her moss-plated back, and clear falling spore bursts with upward needle slashes.',
  },
  {
    id: 'boss_forge_overseer',
    category: 'bosses',
    archetype: 'boss_forge_overseer',
    name: 'The Forge Overseer',
    subtitle: 'Brass Warden of the Deep Docks',
    zone: 'Whispering Foundry',
    maxHp: 390,
    hint: 'Commands the Crucible Heart at the far east of the Whispering Foundry.',
    quote: '“Iron remembers the hammer long after the smith turns to soot.”',
    description:
      'An immense brass-armored automaton stoked by eternal ember vents. Its twin crucible hammers unleash sweeping slag waves across the foundry floor while radial steam blasts guard its flank.',
    fieldNote:
      'Ride the side steam vents above its ground cinder waves, then dive or Thread Lance its glowing chest core during recovery.',
  },
  {
    id: 'boss_grand_weaver',
    category: 'bosses',
    archetype: 'boss_grand_weaver',
    name: 'The Grand Weaver',
    subtitle: 'Sovereign of the Pale Citadel',
    zone: 'The Pale Citadel',
    maxHp: 560,
    hint: 'Awaits atop the Ancient Citadel Elevator in the Loom of Eternity.',
    quote: '“All threads return to the spindle. All voices hush inside the loom.”',
    description:
      'The ancient sovereign bound to the heart of the Pale Citadel. Across two escalating phases she weaves crossing gossamer beams, luminous weaver orbs, and relentless needle-thread barrages.',
    fieldNote:
      'Combine Silk-Soar double jumps, Mantis Grip wall climbs, and Harpoon swings to stay mobile above her Phase 2 loom beams.',
  },

  // ==================== BESTIARY ====================
  {
    id: 'enemy_skitterer',
    category: 'enemies',
    archetype: 'skitterer',
    name: 'Bramble Skitterer',
    subtitle: 'Thorn-Backed Forager',
    zone: 'The Bramble Threshold',
    maxHp: 45,
    hint: 'Roams the mossy lower ledges of the opening threshold.',
    quote: '“Bone-pale spines sprouted wherever stray silk settled on wet husk.”',
    description:
      'Low-slung scavengers crowned with rigid dorsal thorns grown from calcified bramble sap. They march tirelessly between moss drifts, feasting on fallen candle tallow and loose filaments torn from passing weavers.',
    fieldNote:
      'Lowers its ivory mandibles briefly before leaping forward in a short arc. A diagonal pogo dive clears the spines cleanly while replenishing silk.',
  },
  {
    id: 'enemy_bell_moth',
    category: 'enemies',
    archetype: 'bell_moth',
    name: 'Choir Bell-Moth',
    subtitle: 'Lantern-Drifter',
    zone: 'Suspended Choir Nave',
    maxHp: 40,
    hint: 'Hovers beneath the high lancet shafts of the Threshold and Choir Nave.',
    quote: '“Their wings hum a flat third whenever a pilgrim draws near.”',
    description:
      'Blind nocturnal moths drawn to the resonance of suspended bronze. Their translucent wings catch distant moonlight while their hollow thoraxes ring with stored amber notes stolen from the nave censers.',
    fieldNote:
      'Telegraphs its aim with a warm chime flare before firing an amber orb. Slashing the orb deflects it cleanly and restores silk; harpooning directly into the moth closes aerial gaps instantly.',
  },
  {
    id: 'enemy_spindle_charger',
    category: 'enemies',
    archetype: 'spindle_charger',
    name: 'Spindle Charger',
    subtitle: 'Processional Lancer',
    zone: 'Suspended Choir Nave',
    maxHp: 85,
    hint: 'Guards the long bronze bridge stretching across the middle chasm.',
    quote: '“Still keeping watch over a procession that turned to dust centuries ago.”',
    description:
      'Broad-shouldered sentinels clad in faded crimson tabards and crowned with sharpened loom spindles. Though their eyes are sealed shut behind brass grates, the slightest vibration along the floorboards sends them barreling forward.',
    fieldNote:
      'Braces hard before launching a heavy horizontal charge across the entire bridge. Vault above its lance with a diagonal pogo or trigger Wake Resonance to stagger its momentum.',
  },
  {
    id: 'enemy_weaver_pod',
    category: 'enemies',
    archetype: 'weaver_pod',
    name: 'Loom Weaver-Pod',
    subtitle: 'Suspended Spore Sac',
    zone: 'Suspended Choir Nave',
    maxHp: 50,
    hint: 'Hangs motionless near the mid-nave bridge and upper silk threads.',
    quote: '“Neither wholly husk nor blossom—it breathes only when touched by shadow.”',
    description:
      'Cradled within taut catenary strands, these fibrous cocoons incubate dormant thorn-spores swept up from the abyssal mist below. When disturbed by warmth or hurried footsteps, they split along five seams at once.',
    fieldNote:
      'Stationary and vulnerable to harpoon strikes, yet dangerous up close when it swells to scatter a five-way ring of thorn spores. Clear the projectiles with a wide resonant slash.',
  },
  {
    id: 'enemy_moss_pilgrim',
    category: 'enemies',
    archetype: 'moss_pilgrim',
    name: 'Moss-Shell Pilgrim',
    subtitle: 'Shielded Penitentiary',
    zone: 'The Bramble Threshold',
    maxHp: 75,
    hint: 'Patrols lower stone ledges clutching a weathered chitin shield.',
    quote: '“Turn your blade upon the ridge above; bark and bone defy the flat thrust.”',
    description:
      'Stooped wanderers who bound slabs of iron-hardened moss carapace to their forearms. Frontal needle strikes spark uselessly off the shield face until the bearer swings or is flanked from above.',
    fieldNote:
      'Overhead pogo strikes, dashes behind its guard, Thread Lances, and Sting Shard traps shatter its posture cleanly.',
  },
  {
    id: 'enemy_bell_hopper',
    category: 'enemies',
    archetype: 'bell_hopper',
    name: 'Gilded Bell-Hopper',
    subtitle: 'Chasm Censer-Flier',
    zone: 'Suspended Choir Nave',
    maxHp: 52,
    hint: 'Hovers over deep chasm ledges, lobbing arcing bronze chimes.',
    quote: '“Each swung note falls heavy as lead through the choir draft.”',
    description:
      'Agile winged acolytes carrying cracked brass handbells filled with molten amber resin. They drift out of ground reach and lob high-arcing sonic weights that explode on masonry.',
    fieldNote:
      'Latch directly onto them with Harpoon Clawline or vault upward from an Anchor Bell to sever their cadence.',
  },
  {
    id: 'enemy_gloom_stalker',
    category: 'enemies',
    archetype: 'gloom_stalker',
    name: 'Gloom-Loom Stalker',
    subtitle: 'Vault Ceiling Ambusher',
    zone: 'Suspended Choir Nave',
    maxHp: 64,
    hint: 'Clings silently beneath upper stone ledges with pale twin eyes.',
    quote: '“Look upward before crossing silent beams; silk hangs both ways.”',
    description:
      'Nocturnal mantis-carapaced hunters that anchor themselves upside-down beneath stone balconies. When warm footsteps pass underneath, they drop with a shrill screech and unleash twin claw slashes.',
    fieldNote:
      'Bait its shrill drop telegraph by dashing back, then punish its brief recovery before it springs back to the rafters.',
  },

  // ==================== RELICS & LORE ====================
  {
    id: 'relic_bramble_slip',
    category: 'items',
    name: 'Pale Bramble Slip',
    subtitle: 'Tattered Votive Ribbon',
    zone: 'The Bramble Threshold',
    hint: 'Tucked on the mossy approach just ahead of where Lyra enters the cavern.',
    quote: '“Speak low at the threshold; the sleeping iron remembers every tone.”',
    description:
      'A braided strip of frost-bleached silk knotted with three tiny iron needles. Pilgrims entering the spire tied these slips to the stone lanterns so their names might survive if their masks cracked along the climb.',
    fieldNote:
      'Found along the entry threshold beside the first iron lantern. Bears faint traces of warm beeswax and vermilion dye matching the oldest loom banners.',
  },
  {
    id: 'relic_chime_shard',
    category: 'items',
    name: 'Cracked Chime Shard',
    subtitle: 'Resonant Bronze Fragment',
    zone: 'The Bramble Threshold',
    hint: 'Rests upon the high ledge reachable by Wake bridge or anchor bell above the bramble pit.',
    quote: '“Even splintered brass hums when spoken to in the right cadence.”',
    description:
      'A curved lip broken from one of the earliest anchor bells hung before the Choir Nave collapsed. Held against the ear, it still carries a faint golden undertone long after the rest of the stone goes cold.',
    fieldNote:
      'Recovered above the first bramble bed. The hairline fracture runs inward, suggesting the bell shattered from within during an unusually loud Wake chant.',
  },
  {
    id: 'relic_choir_hymnal',
    category: 'items',
    name: 'Drowned Choir Hymnal',
    subtitle: 'Water-Stained Folio',
    zone: 'Suspended Choir Nave',
    hint: 'Rests on the stone island beneath the first spectral silk bridge over the chasm.',
    quote: '“Fourth verse omitted by order of the Warden: Never wake what sleeps in silence.”',
    description:
      'Bound in waxed slate boards and stitched with gossamer cord, this damp chant-book lists the call-and-response words once sung across the nave to materialize temporary walkways between the piers.',
    fieldNote:
      'Retrieved from the lower stone island beneath the Choir chasm. Several margins contain hasty charcoal notes urging novices to shorten their spoken chants.',
  },
  {
    id: 'relic_spindle_seal',
    category: 'items',
    name: 'Weavers’ Brass Seal',
    subtitle: 'Guild Signet Ring',
    zone: 'Suspended Choir Nave',
    hint: 'Hidden atop the upper spectral perch beside the wall-jump tower.',
    quote: '“Four threads bound as one: weight, breath, iron, and voice.”',
    description:
      'An octagonal signet stamped with crossed needles encircling a hollow bell. Only master weavers entrusted with maintaining the upper choir rigging were permitted to wear its dull brass band.',
    fieldNote:
      'Claimed from the spectral perch opposite the tower wall. The underside is worn mirror-smooth from decades of testing tautness along silk anchor lines.',
  },
  {
    id: 'relic_vesper_petition',
    category: 'items',
    name: 'Vesper’s Unrung Petition',
    subtitle: 'Sealed Sanctum Scroll',
    zone: 'Suspended Choir Nave',
    hint: 'Placed just beyond the glowing Sanctuary Bench before the Sanctum gate.',
    quote: '“If another needle climbs this far, let her carry the tone I dared not ring.”',
    description:
      'A folded parchment tied with tarnished gold thread and left unburnt beside the last sanctuary bench. Written in a steady, exhausted hand, it confesses that Vesper sealed the upper vault not out of malice, but fear that the pale bramble beneath would starve without silence.',
    fieldNote:
      'Recovered beside the final resting bench before the Gilded Bell-Sanctum. Its wax seal remained intact until the moment Lyra drew near.',
  },
];

export const RELIC_WORLD_POSITIONS: ReadonlyArray<{ id: string; x: number; y: number }> = [
  { id: 'relic_bramble_slip', x: 365, y: 486 },
  { id: 'relic_chime_shard', x: 1050, y: 276 },
  { id: 'relic_choir_hymnal', x: 1820, y: 506 },
  { id: 'relic_spindle_seal', x: 2375, y: 236 },
  { id: 'relic_vesper_petition', x: 2865, y: 436 },
];

export function createEmptyCodexProgress(): CodexProgress {
  return {
    enemiesDefeated: {},
    itemsFound: [],
    bossDefeats: 0,
  };
}

export function getCodexEntryById(id: string): CodexEntry | undefined {
  return CODEX_ENTRIES.find((e) => e.id === id);
}

export function getCodexEntryByArchetype(archetype: EnemyArchetype): CodexEntry | undefined {
  return CODEX_ENTRIES.find((e) => e.archetype === archetype);
}

export function isEntryUnlocked(entry: CodexEntry, progress: CodexProgress): boolean {
  if (entry.category === 'items') {
    return progress.itemsFound.includes(entry.id);
  }
  if (entry.archetype) {
    return (progress.enemiesDefeated[entry.archetype] ?? 0) > 0;
  }
  return false;
}

export function getEntryCountLabel(entry: CodexEntry, progress: CodexProgress): string {
  if (entry.category === 'items') {
    return progress.itemsFound.includes(entry.id) ? 'Recovered' : 'Unfound';
  }
  const kills = entry.archetype ? progress.enemiesDefeated[entry.archetype] ?? 0 : 0;
  if (kills <= 0) {
    return entry.category === 'bosses' ? 'Undefeated' : 'Unseen';
  }
  return entry.category === 'bosses'
    ? `Defeated ${kills}×`
    : `Defeated ${kills}`;
}

export function recordEnemyDefeat(
  progress: CodexProgress,
  archetype: EnemyArchetype
): { next: CodexProgress; newlyUnlocked: CodexEntry | null } {
  const prevKills = progress.enemiesDefeated[archetype] ?? 0;
  const entry = getCodexEntryByArchetype(archetype) ?? null;
  const next: CodexProgress = {
    enemiesDefeated: {
      ...progress.enemiesDefeated,
      [archetype]: prevKills + 1,
    },
    itemsFound: progress.itemsFound,
    bossDefeats: archetype === 'boss_vesper' ? progress.bossDefeats + 1 : progress.bossDefeats,
  };
  return {
    next,
    newlyUnlocked: prevKills === 0 ? entry : null,
  };
}

export function recordItemFound(
  progress: CodexProgress,
  itemId: string
): { next: CodexProgress; newlyUnlocked: CodexEntry | null } {
  const entry = getCodexEntryById(itemId);
  if (!entry || entry.category !== 'items') {
    return { next: progress, newlyUnlocked: null };
  }
  if (progress.itemsFound.includes(itemId)) {
    return { next: progress, newlyUnlocked: null };
  }
  const next: CodexProgress = {
    enemiesDefeated: progress.enemiesDefeated,
    itemsFound: [...progress.itemsFound, itemId],
    bossDefeats: progress.bossDefeats,
  };
  return { next, newlyUnlocked: entry };
}

export function getCodexStats(progress: CodexProgress): {
  unlockedCount: number;
  totalCount: number;
  byCategory: Record<CodexCategory, { unlocked: number; total: number }>;
} {
  const byCategory: Record<CodexCategory, { unlocked: number; total: number }> = {
    bosses: { unlocked: 0, total: 0 },
    enemies: { unlocked: 0, total: 0 },
    items: { unlocked: 0, total: 0 },
  };
  let unlockedCount = 0;
  for (const entry of CODEX_ENTRIES) {
    byCategory[entry.category].total += 1;
    if (isEntryUnlocked(entry, progress)) {
      byCategory[entry.category].unlocked += 1;
      unlockedCount += 1;
    }
  }
  return {
    unlockedCount,
    totalCount: CODEX_ENTRIES.length,
    byCategory,
  };
}

const VALID_ARCHETYPES: ReadonlySet<string> = new Set<EnemyArchetype>([
  'skitterer',
  'bell_moth',
  'spindle_charger',
  'weaver_pod',
  'moss_pilgrim',
  'bell_hopper',
  'gloom_stalker',
  'boss_moss_mother',
  'boss_forge_overseer',
  'boss_vesper',
  'scarlet_cantor',
  'lady_hornet',
  'boss_grand_weaver',
]);

export function parseCodexProgress(raw: string | null): CodexProgress {
  if (!raw) return createEmptyCodexProgress();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return createEmptyCodexProgress();
    const obj = parsed as Record<string, unknown>;

    const enemiesDefeated: Partial<Record<EnemyArchetype, number>> = {};
    if (obj.enemiesDefeated && typeof obj.enemiesDefeated === 'object') {
      for (const [key, val] of Object.entries(obj.enemiesDefeated as Record<string, unknown>)) {
        if (VALID_ARCHETYPES.has(key) && typeof val === 'number' && Number.isFinite(val) && val > 0) {
          enemiesDefeated[key as EnemyArchetype] = Math.floor(val);
        }
      }
    }

    const validItemIds = new Set(
      CODEX_ENTRIES.filter((e) => e.category === 'items').map((e) => e.id)
    );
    const itemsFound: string[] = [];
    if (Array.isArray(obj.itemsFound)) {
      for (const id of obj.itemsFound) {
        if (typeof id === 'string' && validItemIds.has(id) && !itemsFound.includes(id)) {
          itemsFound.push(id);
        }
      }
    }

    const bossDefeats =
      typeof obj.bossDefeats === 'number' && Number.isFinite(obj.bossDefeats) && obj.bossDefeats >= 0
        ? Math.floor(obj.bossDefeats)
        : enemiesDefeated.boss_vesper ?? 0;

    return { enemiesDefeated, itemsFound, bossDefeats };
  } catch {
    return createEmptyCodexProgress();
  }
}

export function serializeCodexProgress(progress: CodexProgress): string {
  return JSON.stringify(progress);
}
