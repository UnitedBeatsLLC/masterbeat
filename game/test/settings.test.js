import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultSettings, clampHiSpeed, effectiveLeadSec, rebindKey, keyToLaneMap, serializeSettings, parseSettings, BASE_LEAD_SEC } from '../settings.js';

test('hi-speed clamps to 0.5..3.0 in 0.05 steps, garbage defaults to 1.0', () => {
  assert.equal(clampHiSpeed(0.1), 0.5);
  assert.equal(clampHiSpeed(9), 3.0);
  assert.equal(clampHiSpeed(1.234), 1.25);
  assert.equal(clampHiSpeed('fast'), 1.0);
});

test('effective lead shrinks as hi-speed rises (notes fall faster)', () => {
  assert.equal(effectiveLeadSec(1), BASE_LEAD_SEC);
  assert.ok(effectiveLeadSec(2) < effectiveLeadSec(1));
  assert.ok(effectiveLeadSec(0.5) > effectiveLeadSec(1));
});

test('rebind: happy path, duplicate refusal, bad lane refusal', () => {
  const s = defaultSettings();
  const ok = rebindKey(s, 1, 'KeyA');
  assert.equal(ok.ok, true);
  assert.equal(ok.settings.keys[1], 'KeyA');
  assert.equal(s.keys[1], 'KeyS', 'original not mutated');
  assert.equal(rebindKey(s, 2, 'KeyS').ok, false);
  assert.equal(rebindKey(s, 9, 'KeyA').ok, false);
});

test('key map inverts settings; serialize/parse round-trips and self-heals corrupt data', () => {
  const s = rebindKey(defaultSettings(), 4, 'KeyG').settings;
  assert.equal(keyToLaneMap(s).KeyG, 4);
  assert.deepEqual(parseSettings(serializeSettings(s)), s);
  assert.deepEqual(parseSettings('not json'), defaultSettings());
  assert.deepEqual(parseSettings('{"keys":["a","a","a","a","a","a","a","a"]}'), defaultSettings());
});
