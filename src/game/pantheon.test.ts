import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBindingCaps,
  createInitialPantheonRecords,
  formatPrecisionTime,
  parsePantheonRecords,
  recordPantheonClear,
  serializePantheonRecords,
} from './pantheon';

test('formatPrecisionTime outputs MM:SS.cc precision timer format', () => {
  assert.equal(formatPrecisionTime(0), '00:00.00');
  assert.equal(formatPrecisionTime(65432), '01:05.43');
  assert.equal(formatPrecisionTime(123999), '02:03.99');
});

test('applyBindingCaps enforces Shell, Nail, Soul, and Tools Binding limits', () => {
  const unbound = applyBindingCaps({
    baseMaxMasks: 7,
    baseMaxSilk: 125,
    bindings: [],
  });
  assert.equal(unbound.maxMasks, 7);
  assert.equal(unbound.maxSilk, 125);
  assert.equal(unbound.nailMult, 1.0);
  assert.equal(unbound.toolsDisabled, false);

  const allBound = applyBindingCaps({
    baseMaxMasks: 7,
    baseMaxSilk: 125,
    bindings: ['shell', 'nail', 'soul', 'tools'],
  });
  assert.equal(allBound.maxMasks, 4);
  assert.equal(allBound.maxSilk, 45);
  assert.equal(allBound.nailMult, 0.75);
  assert.equal(allBound.toolsDisabled, true);
});

test('recordPantheonClear tracks best time, clear count, bindings, and radiant bosses', () => {
  let rec = createInitialPantheonRecords();
  rec = recordPantheonClear(rec, 92450, ['shell', 'nail'], ['The Hollow Warden']);
  assert.equal(rec.clears, 1);
  assert.equal(rec.bestTimeMs, 92450);
  assert.deepEqual(rec.clearedBindings, ['shell', 'nail']);
  assert.deepEqual(rec.radiantBosses, ['The Hollow Warden']);

  rec = recordPantheonClear(rec, 105000, ['soul'], ['Lady Hornet of the Spire']);
  assert.equal(rec.clears, 2);
  assert.equal(rec.bestTimeMs, 92450); // retains faster best time
  assert.deepEqual(rec.clearedBindings, ['shell', 'nail', 'soul']);
  assert.equal(rec.radiantBosses.length, 2);

  const rt = parsePantheonRecords(serializePantheonRecords(rec));
  assert.equal(rt.bestTimeMs, 92450);
  assert.equal(rt.clears, 2);
});
