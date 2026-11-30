import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBMS } from '../engine.js';

// Timing cross-checks with HAND-COMPUTED expectations (BMS spec as beatoraja
// implements it), independent of the parser's own arithmetic:
//  - 120 BPM = 0.5s per beat; 240 BPM = 0.25s per beat.
//  - Channel 02 scales a measure's length; channel 03 changes BPM at a slot.

test('measure length 0.5 halves the measure (notes after it land earlier)', () => {
  const c = parseBMS([
    '#BPM 120',
    '#00102:0.5',
    '#00111:00010000', // fraction 0.25 of measure 1 (2 beats long) -> beat 4 + 0.5 = 4.5 -> 2.25s
    '#00211:10000000', // measure 2 start -> beat 4 + 2 = 6 -> 3.0s
  ].join('\n'));
  assert.equal(c.notes.length, 2);
  assert.ok(Math.abs(c.notes[0].time - 2.25) < 1e-9, `got ${c.notes[0].time}`);
  assert.ok(Math.abs(c.notes[1].time - 3.0) < 1e-9, `got ${c.notes[1].time}`);
});

test('measure length 2.0 stretches; BPM change mid-measure retimes the tail', () => {
  const c = parseBMS([
    '#BPM 120',
    '#00002:2.0',
    '#00103:00000000F0000000', // BPM 240 at measure 1, slot 4/8 -> beat 8 + 2 = 10
    '#00111:0000000000000001', // measure 1, slot 7/8 -> beat 8 + 3.5 = 11.5
  ].join('\n'));
  // time = 10 beats * 0.5 + 1.5 beats * 0.25 = 5 + 0.375 = 5.375s
  assert.equal(c.notes.length, 1);
  assert.ok(Math.abs(c.notes[0].time - 5.375) < 1e-9, `got ${c.notes[0].time}`);
});

test('no-02 charts keep classic timing (regression guard)', () => {
  const c = parseBMS('#BPM 120\n#00111:0100000000000000\n');
  assert.ok(Math.abs(c.notes[0].time - 2.0) < 1e-9);
});

test('invalid measure-length values are ignored, defaulting to 4 beats', () => {
  const c = parseBMS('#BPM 120\n#00102:abc\n#00211:10000000\n');
  assert.ok(Math.abs(c.notes[0].time - 4.0) < 1e-9);
});
