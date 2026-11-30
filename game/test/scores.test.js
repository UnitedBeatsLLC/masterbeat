import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyScores, recordScore, topScores, bestScore, serializeScores, parseScores, MAX_ENTRIES_PER_CHART } from '../scores.js';

test('records rank by percent, then raw EX; capped per chart', () => {
  let s = emptyScores();
  s = recordScore(s, { chartTitle: 'A', ex: 50, maxEx: 100 });
  s = recordScore(s, { chartTitle: 'A', ex: 180, maxEx: 200 });
  s = recordScore(s, { chartTitle: 'A', ex: 90, maxEx: 100 });
  assert.deepEqual(topScores(s, 'A').map(e => e.percent), [90, 90, 50]);
  assert.equal(bestScore(s, 'A').percent, 90);
  for (let i = 0; i < 15; i++) s = recordScore(s, { chartTitle: 'A', ex: i, maxEx: 100 });
  assert.equal(topScores(s, 'A', 99).length, MAX_ENTRIES_PER_CHART);
});

test('charts are independent; invalid entries ignored', () => {
  let s = emptyScores();
  s = recordScore(s, { chartTitle: 'A', ex: 10, maxEx: 100 });
  s = recordScore(s, { chartTitle: '', ex: 10, maxEx: 100 });
  s = recordScore(s, { chartTitle: 'B', ex: 0, maxEx: 0 });
  assert.deepEqual(Object.keys(s.charts), ['A']);
});

test('serialize/parse round-trips; corrupt data self-heals to empty', () => {
  let s = recordScore(emptyScores(), { chartTitle: 'A', ex: 5, maxEx: 10, grade: 'AA', course: true });
  assert.deepEqual(parseScores(serializeScores(s)), s);
  assert.deepEqual(parseScores('garbage'), emptyScores());
  assert.deepEqual(parseScores('{"charts":{"A":[{"ex":"x"}]}}'), { charts: { A: [] } });
});
