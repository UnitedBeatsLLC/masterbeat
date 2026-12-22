// MasterBeat engine: BMS-subset parser + judgement/scoring. Pure logic, shared by browser and Node tests.
// BMS channel map (7-key): 11,12,13,14,15,18,19 -> keys 0..6 ; 16 -> scratch (lane 7 here, rendered first).
export const LANES = [
  { channel: '16', name: 'SCRATCH', key: 'Shift' },
  { channel: '11', name: 'KEY1', key: 'S' },
  { channel: '12', name: 'KEY2', key: 'D' },
  { channel: '13', name: 'KEY3', key: 'F' },
  { channel: '14', name: 'KEY4', key: 'Space' },
  { channel: '15', name: 'KEY5', key: 'J' },
  { channel: '18', name: 'KEY6', key: 'K' },
  { channel: '19', name: 'KEY7', key: 'L' },
];
const CHANNEL_TO_LANE = Object.fromEntries(LANES.map((l, i) => [l.channel, i]));
// BMS long-note channels are the 5x twins of the 1x key channels (LNTYPE 1: start/end pairs).
const LN_CHANNEL_TO_LANE = Object.fromEntries(LANES.map((l, i) => [String(Number(l.channel) + 40), i]));

export const JUDGE_WINDOWS = [
  { name: 'PGREAT', maxMs: 25, ex: 2, gauge: 1.0 },
  { name: 'GREAT', maxMs: 60, ex: 1, gauge: 0.6 },
  { name: 'GOOD', maxMs: 120, ex: 0, gauge: 0.2 },
  { name: 'BAD', maxMs: 200, ex: 0, gauge: -2.0 },
  { name: 'POOR', maxMs: Infinity, ex: 0, gauge: -4.0 },
];
export function judgeFor(deltaMs) {
  const abs = Math.abs(deltaMs);
  return JUDGE_WINDOWS.find(w => abs <= w.maxMs);
}

// BMS object ids are 2-char base36 (01..ZZ). #WAVxx <file> maps id -> sample file.
export function parseWavDefs(text) {
  const wavs = {};
  for (const raw of String(text).split(/\r?\n/)) {
    const m = raw.trim().match(/^#WAV([0-9A-Z]{2})\s+(.+)$/i);
    if (m) wavs[m[1].toUpperCase()] = m[2].trim();
  }
  return wavs;
}

export function parseBMS(text) {
  const chart = { title: '', artist: '', bpm: 130, notes: [], unsupported: [], durationBeats: 0, wavs: parseWavDefs(text) };
  const bpmChanges = []; // {beat, bpm}
  const measures = new Map(); // measureNo -> [{channel, data}]
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim();
    if (!line.startsWith('#')) continue;
    const upper = line.toUpperCase();
    if (upper.startsWith('#TITLE ')) chart.title = line.slice(7).trim();
    else if (upper.startsWith('#ARTIST ')) chart.artist = line.slice(8).trim();
    else if (upper.startsWith('#BPM ') && !upper.startsWith('#BPM0')) chart.bpm = parseFloat(line.slice(5)) || chart.bpm;
    else {
      const m = line.match(/^#(\d{3})([0-9A-Z]{2}):(.+)$/i);
      if (m) {
        const measure = parseInt(m[1], 10), channel = m[2].toUpperCase(), data = m[3].trim();
        if (!measures.has(measure)) measures.set(measure, []);
        measures.get(measure).push({ channel, data });
      } else if (/^#(WAV|BMP|BPM0|STOP)/i.test(line)) {
        chart.unsupported.push(line.split(' ')[0]);
      }
    }
  }
  // Measure lengths (channel 02, decimal ratio of a 4-beat measure; beatoraja/BMS spec).
  const measureLen = new Map();
  for (const [measure, evts] of measures) {
    for (const { channel, data } of evts) {
      if (channel === '02') {
        const ratio = parseFloat(data);
        if (Number.isFinite(ratio) && ratio > 0) measureLen.set(measure, ratio);
      }
    }
  }
  const maxMeasure = Math.max(0, ...measures.keys());
  const measureStart = [0];
  for (let m = 0; m <= maxMeasure; m++) {
    measureStart[m + 1] = measureStart[m] + (measureLen.get(m) ?? 1) * 4;
  }
  const beatOf = (measure, fraction) => measureStart[measure] + fraction * (measureLen.get(measure) ?? 1) * 4;

  // Collect BPM changes (channel 03, hex BPM per slot)
  for (const [measure, evts] of measures) {
    for (const { channel, data } of evts) {
      if (channel === '03') {
        const slots = data.length / 2;
        for (let i = 0; i < slots; i++) {
          const hex = data.slice(i * 2, i * 2 + 2);
          if (hex !== '00') bpmChanges.push({ beat: beatOf(measure, i / slots), bpm: parseInt(hex, 16) });
        }
      }
    }
  }
  bpmChanges.sort((a, b) => a.beat - b.beat);
  // beat -> seconds with BPM segments
  const beatToSec = beat => {
    let sec = 0, prevBeat = 0, bpm = chart.bpm;
    for (const ch of bpmChanges) {
      if (ch.beat >= beat) break;
      sec += (ch.beat - prevBeat) * (60 / bpm); prevBeat = ch.beat; bpm = ch.bpm;
    }
    return sec + (beat - prevBeat) * (60 / bpm);
  };
  let maxBeat = 0;
  const lnOpen = new Map(); // lane -> pending LN start note
  for (const measure of [...measures.keys()].sort((a, b) => a - b)) {
    for (const { channel, data } of measures.get(measure)) {
      const lane = CHANNEL_TO_LANE[channel];
      const lnLane = LN_CHANNEL_TO_LANE[channel];
      // Unknown play channels are reported, never silently dropped (02/03 are handled above).
      if (lane === undefined && lnLane === undefined) {
        if (channel !== '02' && channel !== '03') chart.unsupported.push(`#${String(measure).padStart(3, '0')}${channel}`);
        continue;
      }
      const slots = data.length / 2;
      for (let i = 0; i < slots; i++) {
        if (data.slice(i * 2, i * 2 + 2) === '00') continue;
        const beat = beatOf(measure, i / slots);
        maxBeat = Math.max(maxBeat, beat);
        const wav = data.slice(i * 2, i * 2 + 2).toUpperCase();
        if (lnLane !== undefined) {
          if (!lnOpen.has(lnLane)) {
            const start = { lane: lnLane, beat, time: beatToSec(beat), endBeat: null, endTime: null, type: 'ln', wav, hit: false, judged: null };
            lnOpen.set(lnLane, start); chart.notes.push(start);
          } else {
            const start = lnOpen.get(lnLane);
            start.endBeat = beat; start.endTime = beatToSec(beat);
            lnOpen.delete(lnLane);
          }
        } else {
          chart.notes.push({ lane, beat, time: beatToSec(beat), type: 'tap', wav, hit: false, judged: null });
        }
      }
    }
  }
  // Unterminated LNs are reported, never silently kept as zero-length notes.
  for (const [lane, start] of lnOpen) {
    chart.unsupported.push(`LN-unterminated-lane${lane}`);
    chart.notes.splice(chart.notes.indexOf(start), 1);
  }
  chart.notes.sort((a, b) => a.time - b.time);
  chart.durationBeats = Math.max(maxBeat + 4, measureStart[maxMeasure + 1] ?? maxBeat + 4);
  chart.durationSec = beatToSec(chart.durationBeats);
  chart.unsupported = [...new Set(chart.unsupported)];
  return chart;
}

export class ScoreKeeper {
  constructor(noteCount) {
    this.maxEx = noteCount * 2;
    this.ex = 0; this.combo = 0; this.maxCombo = 0;
    this.gauge = 22; this.counts = { PGREAT: 0, GREAT: 0, GOOD: 0, BAD: 0, POOR: 0 };
  }
  apply(judge) {
    this.counts[judge.name]++;
    this.ex += judge.ex;
    if (judge.name === 'PGREAT' || judge.name === 'GREAT' || judge.name === 'GOOD') {
      this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo);
    } else this.combo = 0;
    this.gauge = Math.min(100, Math.max(0, this.gauge + judge.gauge));
    return this.snapshot();
  }
  snapshot() {
    return {
      ex: this.ex, maxEx: this.maxEx, combo: this.combo, maxCombo: this.maxCombo,
      gauge: Math.round(this.gauge * 10) / 10, counts: { ...this.counts },
      cleared: this.gauge >= 80,
    };
  }
}

// Long-note judgement: the head is judged like a tap; releasing more than
// 200ms before the tail downgrades the whole note to BAD (IIDX-style break).
export function evaluateHold(note, pressSec, releaseSec) {
  if (!note || note.type !== 'ln' || note.endTime == null) return null;
  const head = judgeFor((pressSec - note.time) * 1000);
  if (head.name === 'POOR') return head;
  if (releaseSec != null && releaseSec < note.endTime - 0.2) {
    return JUDGE_WINDOWS.find(w => w.name === 'BAD');
  }
  return head;
}

// Find the nearest unhit note in a lane within the BAD window; returns {note, judge} or null.
export function nearestNote(notes, lane, timeSec) {
  let best = null, bestAbs = Infinity;
  for (const n of notes) {
    if (n.lane !== lane || n.hit) continue;
    const d = Math.abs(n.time - timeSec);
    if (d < bestAbs) { bestAbs = d; best = n; }
    if (n.time - timeSec > 0.25) break;
  }
  if (!best) return null;
  const judge = judgeFor((timeSec - best.time) * 1000);
  return judge.name === 'POOR' && (timeSec - best.time) * 1000 < 0 ? null : { note: best, judge };
}

export const DEMO_BMS = `#TITLE MasterBeat Demo
#ARTIST United Beats
#BPM 132
#PLAYER 1
#00111:00010000000100000001000000010000
#00112:00000001000000000001000000000000
#00113:00000000000100000000000001000000
#00114:01000000000000010000000000000001
#00115:00000100000000000000010000000000
#00118:00000000010000000000000000010000
#00119:00000001000001000000010000010000
#00116:10000000100000001000000010000000
#00211:00010001000100010001000100010001
#00213:00000001000000010000000100000001
#00215:01000000010000000100000001000000
#00219:00000100000001000001000000010000
#00216:10001000100010001000100010001000
#00251:10000000000000000000000000000001
`;
