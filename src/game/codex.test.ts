import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CODEX_ENTRIES,
  createEmptyCodexProgress,
  getCodexStats,
  getEntryCountLabel,
  isEntryUnlocked,
  parseCodexProgress,
  recordEnemyDefeat,
  recordItemFound,
  serializeCodexProgress,
} from './codex';

test('empty codex progress starts with zero unlocked entries and accurate totals', () => {
  const empty = createEmptyCodexProgress();
  const stats = getCodexStats(empty);
  assert.equal(stats.unlockedCount, 0);
  assert.equal(stats.totalCount, CODEX_ENTRIES.length);
  assert.equal(stats.byCategory.bosses.total, 6);
  assert.equal(stats.byCategory.enemies.total, 7);
  assert.equal(stats.byCategory.items.total, 5);
});

test('recordEnemyDefeat unlocks entry on first defeat and increments count thereafter', () => {
  const start = createEmptyCodexProgress();
  const first = recordEnemyDefeat(start, 'skitterer');
  assert.equal(first.newlyUnlocked?.id, 'enemy_skitterer');
  assert.equal(first.next.enemiesDefeated.skitterer, 1);

  const second = recordEnemyDefeat(first.next, 'skitterer');
  assert.equal(second.newlyUnlocked, null);
  assert.equal(second.next.enemiesDefeated.skitterer, 2);

  const entry = CODEX_ENTRIES.find((e) => e.id === 'enemy_skitterer')!;
  assert.equal(isEntryUnlocked(entry, second.next), true);
  assert.equal(getEntryCountLabel(entry, second.next), 'Defeated 2');
});

test('recordEnemyDefeat tracks boss_vesper defeats and bossDefeats counter', () => {
  const start = createEmptyCodexProgress();
  const beat = recordEnemyDefeat(start, 'boss_vesper');
  assert.equal(beat.newlyUnlocked?.category, 'bosses');
  assert.equal(beat.next.bossDefeats, 1);

  const stats = getCodexStats(beat.next);
  assert.equal(stats.byCategory.bosses.unlocked, 1);
});

test('recordItemFound unlocks cavern lore relic once and rejects unknown IDs', () => {
  const start = createEmptyCodexProgress();
  const bad = recordItemFound(start, 'nonexistent_relic');
  assert.equal(bad.newlyUnlocked, null);
  assert.equal(bad.next.itemsFound.length, 0);

  const first = recordItemFound(start, 'relic_bramble_slip');
  assert.equal(first.newlyUnlocked?.name, 'Pale Bramble Slip');
  assert.deepEqual(first.next.itemsFound, ['relic_bramble_slip']);

  const dup = recordItemFound(first.next, 'relic_bramble_slip');
  assert.equal(dup.newlyUnlocked, null);
  assert.deepEqual(dup.next.itemsFound, ['relic_bramble_slip']);
});

test('parseCodexProgress round-trips valid data and safely ignores corrupt entries', () => {
  let state = createEmptyCodexProgress();
  state = recordEnemyDefeat(state, 'bell_moth').next;
  state = recordItemFound(state, 'relic_chime_shard').next;

  const restored = parseCodexProgress(serializeCodexProgress(state));
  assert.deepEqual(restored, state);

  assert.deepEqual(parseCodexProgress('not valid json'), createEmptyCodexProgress());
  const sanitized = parseCodexProgress(
    JSON.stringify({
      enemiesDefeated: { skitterer: 3, bogus: 99, bell_moth: -2 },
      itemsFound: ['relic_bramble_slip', 'relic_bramble_slip', 'fake_id', 123],
      bossDefeats: -5,
    })
  );
  assert.deepEqual(sanitized, {
    enemiesDefeated: { skitterer: 3 },
    itemsFound: ['relic_bramble_slip'],
    bossDefeats: 0,
  });
});
