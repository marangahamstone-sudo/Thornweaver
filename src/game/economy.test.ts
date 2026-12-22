import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMaskShardPickup,
  applySpoolFragmentPickup,
  buyMerchantItem,
  createInitialEconomyProgress,
  dropCocoonOnDeath,
  parseEconomyProgress,
  recoverCocoon,
  ROSARY_NECKLACE_VALUE,
  ROSARY_STRING_FEE,
  serializeEconomyProgress,
  stringRosaryNecklace,
  unstringRosaryNecklace,
} from './economy';

test('Mask Shards and Silk Spool Fragments forge permanent upgrades every 4 pickups', () => {
  let econ = createInitialEconomyProgress();
  for (let i = 1; i <= 3; i++) {
    const res = applyMaskShardPickup(econ, `ms_${i}`);
    assert.equal(res.upgradedMask, false);
    econ = res.next;
  }
  assert.equal(econ.maskShards, 3);
  assert.equal(econ.permanentBonusMasks, 0);

  const fourth = applyMaskShardPickup(econ, 'ms_4');
  assert.equal(fourth.upgradedMask, true);
  assert.equal(fourth.next.maskShards, 0);
  assert.equal(fourth.next.permanentBonusMasks, 1);

  // Duplicate pickup ID ignored
  const dup = applyMaskShardPickup(fourth.next, 'ms_4');
  assert.equal(dup.next.maskShards, 0);

  let spool = fourth.next;
  for (let i = 1; i <= 4; i++) {
    spool = applySpoolFragmentPickup(spool, `sf_${i}`).next;
  }
  assert.equal(spool.spoolFragments, 0);
  assert.equal(spool.permanentBonusSilk, 25);
});

test('Rosary stringing protects beads across Death Cocoon drops and unstrings cleanly', () => {
  let econ = createInitialEconomyProgress();
  econ.looseRosaries = 100;

  const strung = stringRosaryNecklace(econ);
  assert.equal(strung.ok, true);
  assert.equal(strung.next.looseRosaries, 100 - ROSARY_NECKLACE_VALUE - ROSARY_STRING_FEE);
  assert.equal(strung.next.rosaryNecklaces, 1);

  // Dying drops only loose Rosaries into Cocoon, leaving Necklaces untouched
  const afterDeath = dropCocoonOnDeath(strung.next, 1400, 480);
  assert.equal(afterDeath.looseRosaries, 0);
  assert.equal(afterDeath.rosaryNecklaces, 1);
  assert.equal(afterDeath.cocoon?.rosaries, 40);

  const reclaimed = recoverCocoon(afterDeath);
  assert.equal(reclaimed.recoveredRosaries, 40);
  assert.equal(reclaimed.next.looseRosaries, 40);
  assert.equal(reclaimed.next.cocoon, null);

  const unstrung = unstringRosaryNecklace(reclaimed.next);
  assert.equal(unstrung.ok, true);
  assert.equal(unstrung.next.looseRosaries, 40 + ROSARY_NECKLACE_VALUE);
  assert.equal(unstrung.next.rosaryNecklaces, 0);
});

test('buyMerchantItem unlocks Compass and enforces Rosary balance', () => {
  let econ = createInitialEconomyProgress();
  econ.looseRosaries = 80;

  const compass = buyMerchantItem(econ, 'shop_compass');
  assert.equal(compass.ok, true);
  assert.equal(compass.next.hasCompass, true);
  assert.equal(compass.next.looseRosaries, 15);

  const tooExpensive = buyMerchantItem(compass.next, 'shop_tool_upgrade');
  assert.equal(tooExpensive.ok, false);
  assert.equal(tooExpensive.reason, 'rosaries');

  const parsed = parseEconomyProgress(serializeEconomyProgress(compass.next));
  assert.equal(parsed.hasCompass, true);
  assert.equal(parsed.looseRosaries, 15);
});
