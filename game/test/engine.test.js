import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBMS, judgeFor, ScoreKeeper, nearestNote, evaluateHold, DEMO_BMS, LANES } from '../engine.js';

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

test('long notes: 5x channels pair into LN spans; demo chart contains one', () => {
  const c = parseBMS(DEMO_BMS);
  const lns = c.notes.filter(n => n.type === 'ln');
  assert.equal(lns.length, 1);
  assert.ok(lns[0].endTime > lns[0].time);
  assert.equal(lns[0].lane, 1);
});

test('long notes: unterminated LN is reported and dropped, never zero-length', () => {
  const c = parseBMS('#BPM 120\n#00151:1000000000000000\n');
  assert.equal(c.notes.filter(n => n.type === 'ln').length, 0);
  assert.ok(c.unsupported.some(u => u.includes('LN-unterminated')));
});

test('unknown data channels are reported, never silently dropped', () => {
  const c = parseBMS('#BPM 120\n#00199:01020304\n#00211:0100000000000000\n');
  assert.equal(c.notes.length, 1);
  assert.ok(c.unsupported.some(u => u.includes('99')), `unsupported=${JSON.stringify(c.unsupported)}`);
});

test('measure-length (02) and BPM (03) channels are handled, not reported', () => {
  const c = parseBMS('#BPM 120\n#00102:0000000000000001\n#00103:00000000F0000000\n#00211:0100000000000000\n');
  assert.ok(!c.unsupported.some(u => u.endsWith('02') || u.endsWith('03')), `unsupported=${JSON.stringify(c.unsupported)}`);
});

test('evaluateHold: clean hold keeps head judgement, early release breaks to BAD', () => {
  const c = parseBMS(DEMO_BMS);
  const ln = c.notes.find(n => n.type === 'ln');
  assert.equal(evaluateHold(ln, ln.time + 0.01, ln.endTime).name, 'PGREAT');
  assert.equal(evaluateHold(ln, ln.time + 0.01, ln.time + 0.1).name, 'BAD');
  assert.equal(evaluateHold(ln, ln.time + 0.5, ln.endTime).name, 'POOR');
});

test('nearestNote hits in-window and ignores far-future notes', () => {
  const c = parseBMS(DEMO_BMS);
  const first = c.notes[0];
  const hit = nearestNote(c.notes, first.lane, first.time + 0.02);
  assert.equal(hit.note, first); assert.equal(hit.judge.name, 'PGREAT');
  assert.equal(nearestNote(c.notes, first.lane, first.time - 5), null);
});
