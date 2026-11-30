import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MidiMapper, defaultMidiMap, DEFAULT_BASE_NOTE } from '../midi.js';

test('default map: piano octave under the 7 keys, scratch below', () => {
  const m = defaultMidiMap();
  assert.equal(m[DEFAULT_BASE_NOTE - 1], 0);
  assert.equal(m[60], 1); assert.equal(m[62], 2); assert.equal(m[64], 3);
  assert.equal(m[65], 4); assert.equal(m[67], 5); assert.equal(m[69], 6); assert.equal(m[71], 7);
  assert.equal(m[61], undefined, 'black keys unmapped by default');
});

test('noteOn/noteOff resolve lanes; velocity 0 and junk ignored', () => {
  const mm = new MidiMapper();
  assert.deepEqual(mm.handleNoteOn(64, 100), { lane: 3, note: 64, velocity: 100 });
  assert.equal(mm.handleNoteOn(64, 0), null);
  assert.equal(mm.handleNoteOn(20), null);
  assert.deepEqual(mm.handleNoteOff(64), { lane: 3, note: 64 });
});

test('learn mode rebinds, steals the note from its old lane, then exits', () => {
  const mm = new MidiMapper();
  mm.beginLearn(2);
  const learned = mm.handleNoteOn(60); // was lane 1
  assert.deepEqual(learned, { learned: 2, note: 60 });
  assert.equal(mm.map[60], 2);
  assert.equal(Object.values(mm.map).filter(l => l === 1).length, 0);
  assert.equal(mm.handleNoteOn(62), null, 'the learned lane\'s old note is freed (one note, one lane)');
  assert.equal(mm.handleNoteOn(64).lane, 3, 'unrelated bindings intact; learn mode exited');
});

test('base note shifts the whole window; serialize/parse round-trips', () => {
  const low = new MidiMapper(48);
  assert.equal(low.map[48], 1);
  const back = MidiMapper.parse(low.serialize());
  assert.deepEqual(back.map, low.map);
  assert.deepEqual(MidiMapper.parse('junk').map, defaultMidiMap());
});
