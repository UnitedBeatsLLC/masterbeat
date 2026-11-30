import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBMS, parseWavDefs } from '../engine.js';
import { matchWavFiles, buildPlayPlan, fileKey } from '../keysound.js';

const BMS = `#TITLE Keysound Test
#BPM 120
#WAV01 kick.wav
#WAV0A Piano/C5.ogg
#00111:010100000A010000
#00116:0100000000000000
`;

test('wav defs parse (case-insensitive ids, paths kept)', () => {
  const w = parseWavDefs(BMS);
  assert.equal(w['01'], 'kick.wav');
  assert.equal(w['0A'], 'Piano/C5.ogg');
});

test('notes carry their wav ids; play plan is time-ordered with lanes', () => {
  const c = parseBMS(BMS);
  const plan = buildPlayPlan(c);
  assert.ok(plan.length >= 3);
  assert.equal(plan[0].wav, '01');
  for (let i = 1; i < plan.length; i++) assert.ok(plan[i].time >= plan[i - 1].time);
  assert.ok(plan.some(p => p.lane === 0 && p.wav === '01'), 'scratch note included');
});

test('file matching is basename + case-insensitive; missing reported honestly', () => {
  const c = parseBMS(BMS);
  const { matched, missing } = matchWavFiles(c, [{ name: 'KICK.WAV' }, { name: 'c5.ogg' }]);
  assert.equal(matched['01'], 'KICK.WAV');
  assert.equal(matched['0A'], 'c5.ogg', 'basename match across folders');
  assert.deepEqual(missing, []);
  const partial = matchWavFiles(c, [{ name: 'kick.wav' }]);
  assert.deepEqual(partial.missing, ['Piano/C5.ogg']);
  assert.equal(fileKey('a/b\\C.WAV'), 'c.wav');
});
