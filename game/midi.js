// MasterBeat MIDI input: piano keyboards as controllers.
// Default layout mirrors a piano octave under the IIDX 7 keys: the scratch is
// the B below middle C, keys 1-7 are C D E F G A B from middle C - so a piano
// player can literally play the chart. Any base note can shift the window.
// Pure mapping logic (Node-tested); game.js wires Web MIDI events into it.
export const DEFAULT_BASE_NOTE = 60; // middle C = KEY1

export function defaultMidiMap(baseNote = DEFAULT_BASE_NOTE) {
  return {
    [baseNote - 1]: 0, // scratch (B below the window)
    [baseNote + 0]: 1, [baseNote + 2]: 2, [baseNote + 4]: 3, [baseNote + 5]: 4,
    [baseNote + 7]: 5, [baseNote + 9]: 6, [baseNote + 11]: 7,
  };
}

export class MidiMapper {
  constructor(baseNote = DEFAULT_BASE_NOTE) {
    this.baseNote = baseNote;
    this.map = defaultMidiMap(baseNote);
    this.learnLane = null; // lane waiting for a note assignment, or null
  }
  // In learn mode, the next noteOn binds that lane instead of playing it.
  beginLearn(lane) { this.learnLane = lane; }
  cancelLearn() { this.learnLane = null; }
  handleNoteOn(note, velocity = 127) {
    if (!Number.isInteger(note) || velocity <= 0) return null;
    if (this.learnLane !== null) {
      const lane = this.learnLane;
      this.learnLane = null;
      // Rebinding steals the note from any lane that had it (one note, one lane).
      for (const [n, l] of Object.entries(this.map)) if (l === lane || Number(n) === note) delete this.map[n];
      this.map[note] = lane;
      return { learned: lane, note };
    }
    const lane = this.map[note];
    return lane === undefined ? null : { lane, note, velocity };
  }
  handleNoteOff(note) {
    const lane = this.map[note];
    return lane === undefined ? null : { lane, note };
  }
  serialize() { return JSON.stringify({ baseNote: this.baseNote, map: this.map }); }
  static parse(json, fallbackBase = DEFAULT_BASE_NOTE) {
    try {
      const raw = JSON.parse(json);
      const m = new MidiMapper(raw?.baseNote ?? fallbackBase);
      if (raw?.map && typeof raw.map === 'object') {
        m.map = {};
        for (const [n, l] of Object.entries(raw.map)) {
          if (Number.isInteger(Number(n)) && Number.isInteger(l) && l >= 0 && l <= 7) m.map[Number(n)] = l;
        }
      }
      return m;
    } catch { return new MidiMapper(fallbackBase); }
  }
}
