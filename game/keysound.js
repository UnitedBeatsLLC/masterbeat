// MasterBeat keysounds: match chart #WAV ids to user-supplied audio files and
// build the playback plan. Pure matching logic (Node-tested); decoding/playback
// lives in the browser layer (game.js) using WebAudio decodeAudioData.
export function fileKey(name) {
  return String(name || '').split(/[\\/]/).pop().toLowerCase();
}

// files: [{name}] (browser File objects or plain names). Returns
// { buffers: { WAVID: fileName }, missing: [fileNames the chart wants but were not supplied] }.
export function matchWavFiles(chart, files) {
  const byName = new Map();
  for (const f of files) byName.set(fileKey(f.name ?? f), f);
  const matched = {}, missing = [];
  for (const [id, want] of Object.entries(chart.wavs || {})) {
    const hit = byName.get(fileKey(want));
    if (hit) matched[id] = hit.name ?? hit;
    else missing.push(want);
  }
  return { matched, missing };
}

// What should sound, when: every note with a WAV id, in time order.
export function buildPlayPlan(chart) {
  return chart.notes
    .filter(n => n.wav && n.wav !== '00')
    .map(n => ({ time: n.time, wav: n.wav, lane: n.lane, type: n.type }))
    .sort((a, b) => a.time - b.time);
}
