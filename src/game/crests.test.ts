import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assignToolToSlot,
  createInitialLoadout,
  equipCrestInLoadout,
  getAllToolMaxCharges,
  getCrestDef,
  parseLoadout,
  replenishToolsAtBench,
  serializeLoadout,
} from './crests';

test('CRESTS definitions apply expected pogo styles and Silk multipliers', () => {
  const hunter = getCrestDef('hunter');
  const reaper = getCrestDef('reaper');
  const wanderer = getCrestDef('wanderer');

  assert.equal(hunter.pogoStyle, 'diagonal');
  assert.equal(reaper.pogoStyle, 'vertical');
  assert.equal(reaper.silkMult, 1.35);
  assert.equal(reaper.spawnsSilkOrbs, true);
  assert.equal(wanderer.pogoStyle, 'vertical');
  assert.ok(wanderer.cooldownMult < 0.7);
  assert.equal(wanderer.sparkTrails, true);
  assert.ok(reaper.arcHalfAngle > hunter.arcHalfAngle && hunter.arcHalfAngle > wanderer.arcHalfAngle);
  assert.ok(reaper.slashDurationMult > hunter.slashDurationMult && hunter.slashDurationMult > wanderer.slashDurationMult);
  assert.ok(reaper.bindDurationMult > hunter.bindDurationMult && hunter.bindDurationMult > wanderer.bindDurationMult);
  assert.ok(reaper.pogoBounceMult > hunter.pogoBounceMult);
});

test('assignToolToSlot swaps cleanly without duplicating a tool across slots', () => {
  const base = createInitialLoadout();
  assert.deepEqual(base.equippedTools, ['straight_pins', 'flea_brew']);

  const swapped = assignToolToSlot(base, 0, 'flea_brew');
  assert.deepEqual(swapped.equippedTools, ['flea_brew', 'straight_pins']);

  const assignedNew = assignToolToSlot(swapped, 1, 'sting_shard');
  assert.deepEqual(assignedNew.equippedTools, ['flea_brew', 'sting_shard']);
});

test('replenishToolsAtBench restores missing charges up to available Shell Shards', () => {
  const base = createInitialLoadout();
  base.toolCharges.straight_pins = 2; // missing 4 @ 2 shards = 8
  base.toolCharges.flea_brew = 1; // missing 1 @ 8 shards = 8
  base.toolCharges.sting_shard = 1; // missing 2 @ 5 shards = 10

  const partial = replenishToolsAtBench(base, 10);
  assert.equal(partial.nextLoadout.toolCharges.straight_pins, 6);
  assert.equal(partial.nextLoadout.toolCharges.flea_brew, 1); // 2 shards left < 8
  assert.equal(partial.remainingShards, 2);
  assert.equal(partial.chargesRestored, 4);

  const full = replenishToolsAtBench(base, 100);
  assert.equal(full.nextLoadout.toolCharges.straight_pins, 6);
  assert.equal(full.nextLoadout.toolCharges.flea_brew, 2);
  assert.equal(full.nextLoadout.toolCharges.sting_shard, 3);
  assert.equal(full.remainingShards, 74);
});

test('parseLoadout and serializeLoadout roundtrip safely with upgrade cap respected', () => {
  let state = createInitialLoadout();
  state = equipCrestInLoadout(state, 'reaper');
  state.toolUpgradeOwned = true;
  state.toolCharges.straight_pins = 8;

  const roundtrip = parseLoadout(serializeLoadout(state));
  assert.equal(roundtrip.equippedCrest, 'reaper');
  assert.equal(roundtrip.toolUpgradeOwned, true);
  assert.equal(getAllToolMaxCharges(true).straight_pins, 8);
  assert.equal(roundtrip.toolCharges.straight_pins, 8);

  const corrupt = parseLoadout('not-json');
  assert.equal(corrupt.equippedCrest, 'hunter');
});
