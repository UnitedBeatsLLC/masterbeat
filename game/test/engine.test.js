import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBMS, judgeFor, ScoreKeeper, nearestNote, DEMO_BMS, LANES } from '../engine.js';

test('parses demo chart: title, bpm, notes on lanes with increasing times', () => {
  const c = parseBMS(DEMO_BMS);
  assert.equal(c.title, 'MasterBeat Demo');
  assert.equal(c.bpm, 132);
  assert.ok(c.notes.length >= 30, `notes=${c.notes.length}`);
  for (let i = 1; i < c.notes.length; i++) assert.ok(c.notes[i].time >= c.notes[i - 1].time);
  assert.ok(c.notes.some(n => n.lane === 0), 'scratch lane (channel 16) notes present');
  assert.equal(LANES.length, 8);
});

test('BPM change on channel 03 retimes later notes', () => {
  const slow = parseBMS('#BPM 120\n#00211:0100000000000000\n');
  const fast = parseBMS('#BPM 120\n#00103:00000000F0000000\n#00211:0100000000000000\n');
  assert.ok(fast.notes[0].time < slow.notes[0].time, 'note after BPM-up lands earlier');
});

test('judgement windows match design doc', () => {
  assert.equal(judgeFor(0).name, 'PGREAT');
  assert.equal(judgeFor(25).name, 'PGREAT');
  assert.equal(judgeFor(26).name, 'GREAT');
  assert.equal(judgeFor(60).name, 'GREAT');
  assert.equal(judgeFor(120).name, 'GOOD');
  assert.equal(judgeFor(200).name, 'BAD');
  assert.equal(judgeFor(201).name, 'POOR');
  assert.equal(judgeFor(-30).name, 'GREAT', 'early hits judged by abs delta');
});

test('score keeper: EX, combo, gauge, clear threshold', () => {
  const s = new ScoreKeeper(10);
  s.apply(judgeFor(10)); s.apply(judgeFor(10));
  let snap = s.snapshot();
  assert.equal(snap.ex, 4); assert.equal(snap.combo, 2);
  s.apply(judgeFor(999));
  snap = s.snapshot();
  assert.equal(snap.combo, 0); assert.equal(snap.counts.POOR, 1);
  assert.equal(snap.cleared, snap.gauge >= 80);
});

test('nearestNote hits in-window and ignores far-future notes', () => {
  const c = parseBMS(DEMO_BMS);
  const first = c.notes[0];
  const hit = nearestNote(c.notes, first.lane, first.time + 0.02);
  assert.equal(hit.note, first); assert.equal(hit.judge.name, 'PGREAT');
  assert.equal(nearestNote(c.notes, first.lane, first.time - 5), null);
});
