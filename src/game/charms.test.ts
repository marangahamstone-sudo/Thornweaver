import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_NOTCHES,
  buyCharm,
  buyNotchUpgrade,
  computeCharmModifiers,
  createInitialMetaProgress,
  getNotchUpgradeCost,
  getUsedNotches,
  parseMetaProgress,
  serializeMetaProgress,
  toggleEquipCharm,
} from './charms';

test('toggleEquipCharm enforces notch capacity and locked charm rules', () => {
  let meta = createInitialMetaProgress(); // 5 notches, 'longneedle' (2) equipped
  assert.equal(getUsedNotches(meta.equippedCharmIds), 2);

  // Equipping swift_thread (2) fits (4/5)
  const eq1 = toggleEquipCharm(meta, 'swift_thread');
  assert.equal(eq1.reason, undefined);
  meta = eq1.next;
  assert.equal(getUsedNotches(meta.equippedCharmIds), 4);

  // Equipping dewshell (2) exceeds 5 notches
  const eq2 = toggleEquipCharm(meta, 'dewshell');
  assert.equal(eq2.reason, 'notches');
  assert.equal(meta.equippedCharmIds.includes('dewshell'), false);

  // Locked charm rejected
  const eqLocked = toggleEquipCharm(meta, 'crimson_heart');
  assert.equal(eqLocked.reason, 'locked');

  // Unequipping frees notches
  const un = toggleEquipCharm(meta, 'longneedle');
  assert.equal(getUsedNotches(un.next.equippedCharmIds), 2);
});

test('buyCharm and buyNotchUpgrade spend Shards accurately', () => {
  let meta = { ...createInitialMetaProgress(), shards: 200 };
  const failExpensive = buyCharm(meta, 'gilded_crest');
  assert.equal(failExpensive.ok, false);
  assert.equal(failExpensive.reason, 'shards');

  const bought = buyCharm(meta, 'shard_magnet'); // 45
  assert.equal(bought.ok, true);
  meta = bought.next;
  assert.equal(meta.shards, 155);
  assert.equal(meta.unlockedCharmIds.includes('shard_magnet'), true);

  const dup = buyCharm(meta, 'shard_magnet');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'owned');

  const notchCost = getNotchUpgradeCost(BASE_NOTCHES)!;
  const up = buyNotchUpgrade(meta);
  assert.equal(up.ok, true);
  assert.equal(up.next.maxNotches, BASE_NOTCHES + 1);
  assert.equal(up.next.shards, 155 - notchCost);
});

test('computeCharmModifiers applies synergistic charm bonuses', () => {
  const base = computeCharmModifiers([]);
  assert.equal(base.reachMult, 1.0);
  assert.equal(base.bonusDewMasks, 0);
  assert.equal(base.dashFlameOrb, false);

  const mods = computeCharmModifiers([
    'longneedle',
    'swift_thread',
    'dewshell',
    'resonant_coil',
    'crimson_heart',
    'gilded_crest',
  ]);
  assert.equal(mods.reachMult, 1.35);
  assert.equal(mods.slashCooldownMult, 0.70);
  assert.equal(mods.bonusDewMasks, 2);
  assert.equal(mods.spellCostMult, 0.70);
  assert.equal(mods.spellDamageMult, 1.25);
  assert.equal(mods.nailDamageMult, 1.40);
  assert.equal(mods.dashFlameOrb, true);
  assert.equal(mods.extraMaxMasks, 1);
});

test('parseMetaProgress round-trips valid state and sanitizes invalid data', () => {
  let meta = { ...createInitialMetaProgress(), shards: 140, dreamDefeats: 2 };
  meta = buyCharm(meta, 'shard_magnet').next;
  meta = toggleEquipCharm(meta, 'shard_magnet').next;

  const restored = parseMetaProgress(serializeMetaProgress(meta));
  assert.deepEqual(restored, meta);

  const cleaned = parseMetaProgress(
    JSON.stringify({
      shards: -10,
      maxNotches: 99,
      equippedCharmIds: ['crimson_heart', 'longneedle', 'bogus'],
    })
  );
  assert.equal(cleaned.shards, 60);
  assert.equal(cleaned.maxNotches, 10);
  assert.deepEqual(cleaned.equippedCharmIds, ['longneedle']);
});
