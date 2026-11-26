// MasterBeat web playfield: canvas renderer + keyboard input + WebAudio synth hits.
import { parseBMS, ScoreKeeper, nearestNote, judgeFor, evaluateHold, DEMO_BMS, LANES } from './engine.js';
import { parseSettings, serializeSettings, clampHiSpeed, effectiveLeadSec, rebindKey, keyToLaneMap, defaultSettings } from './settings.js';

let settings = parseSettings(localStorage.getItem('masterbeat.settings'));
let KEY_TO_LANE = keyToLaneMap(settings);
let pendingBindLane = null;
const saveSettings = () => localStorage.setItem('masterbeat.settings', serializeSettings(settings));

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const LANE_W = canvas.width / LANES.length;
const HIT_Y = canvas.height - 90;
const LEAD_SEC = 1.6; // replaced at draw time by effectiveLeadSec(settings.hiSpeed)

let chart = parseBMS(DEMO_BMS);
let keeper = new ScoreKeeper(chart.notes.length);
let audioCtx = null, startAt = 0, playing = false, raf = 0;
let lastJudge = '', lastJudgeAt = 0;
const held = new Set();
const holding = new Map(); // lane -> { note, pressSec }

const $ = id => document.getElementById(id);
function beep(freq, dur = 0.07, type = 'square', gain = 0.05) {
  if (!audioCtx) return;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(gain, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
  o.connect(g).connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
}
const LANE_FREQ = [90, 262, 294, 330, 392, 440, 494, 587];

function now() { return audioCtx ? audioCtx.currentTime - startAt : 0; }

function reset(bmsText) {
  chart = parseBMS(bmsText);
  keeper = new ScoreKeeper(chart.notes.length);
  $('songInfo').textContent = `${chart.title || 'Untitled'} - ${chart.artist || ''} (BPM ${chart.bpm}, ${chart.notes.length} notes)`;
  $('maxEx').textContent = keeper.maxEx;
  updateHud(keeper.snapshot()); $('result').classList.add('hidden');
}
function updateHud(s) {
  $('ex').textContent = s.ex; $('combo').textContent = s.combo; $('gauge').textContent = s.gauge;
  $('counts').textContent = Object.entries(s.counts).map(([k, v]) => `${k} ${v}`).join('  ');
}
function press(lane) {
  if (!playing) return;
  beep(LANE_FREQ[lane], lane === 0 ? 0.12 : 0.07, lane === 0 ? 'sawtooth' : 'square');
  const hit = nearestNote(chart.notes, lane, now());
  if (!hit) return;
  if (hit.note.type === 'ln') { holding.set(lane, { note: hit.note, pressSec: now() }); return; }
  hit.note.hit = true; hit.note.judged = hit.judge.name;
  lastJudge = hit.judge.name; lastJudgeAt = performance.now();
  updateHud(keeper.apply(hit.judge));
  $('judgeNow').textContent = hit.judge.name;
}
function release(lane) {
  const h = holding.get(lane);
  if (!h) return;
  holding.delete(lane);
  h.note.hit = true;
  const judge = evaluateHold(h.note, h.pressSec, now());
  h.note.judged = judge.name;
  lastJudge = judge.name; lastJudgeAt = performance.now();
  updateHud(keeper.apply(judge));
  $('judgeNow').textContent = judge.name;
}
function completeHolds() {
  for (const [lane, h] of holding) {
    if (now() >= h.note.endTime) {
      holding.delete(lane);
      h.note.hit = true;
      const judge = evaluateHold(h.note, h.pressSec, h.note.endTime);
      h.note.judged = judge.name;
      updateHud(keeper.apply(judge));
      $('judgeNow').textContent = judge.name;
    }
  }
}
function sweepMisses() {
  const t = now();
  for (const n of chart.notes) {
    if (holding.get(n.lane)?.note === n) continue; // an LN being held is not a miss
    if (!n.hit && t - n.time > 0.2) {
      n.hit = true; n.judged = 'POOR';
      updateHud(keeper.apply(judgeFor(999)));
      $('judgeNow').textContent = 'POOR';
    }
    if (n.time - t > 1) break;
  }
}
function draw() {
  const t = now();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < LANES.length; i++) {
    const x = i * LANE_W;
    ctx.fillStyle = i === 0 ? '#241228' : (i % 2 ? '#131322' : '#17172a');
    ctx.fillRect(x, 0, LANE_W - 2, canvas.height);
    if (held.has(i)) { ctx.fillStyle = 'rgba(232,121,249,.25)'; ctx.fillRect(x, HIT_Y, LANE_W - 2, canvas.height - HIT_Y); }
    ctx.fillStyle = '#8f8fb5'; ctx.font = '11px system-ui';
    ctx.fillText(settings.keys[i].replace('Key', ''), x + 8, canvas.height - 12);
  }
  ctx.fillStyle = '#e879f9'; ctx.fillRect(0, HIT_Y, canvas.width, 3);
  for (const n of chart.notes) {
    if (n.hit) continue;
    const dt = n.time - t;
    const lead = effectiveLeadSec(settings.hiSpeed);
    if (dt > lead) break;
    if (dt < -0.2) continue;
    const y = HIT_Y - (dt / lead) * HIT_Y;
    ctx.fillStyle = n.lane === 0 ? '#ff5d8f' : '#7dd3fc';
    if (n.type === 'ln' && n.endTime != null) {
      const yEnd = HIT_Y - ((n.endTime - t) / lead) * HIT_Y;
      ctx.globalAlpha = holding.get(n.lane)?.note === n ? 0.95 : 0.55;
      ctx.fillRect(n.lane * LANE_W + 10, yEnd, LANE_W - 22, y - yEnd);
      ctx.globalAlpha = 1;
    }
    ctx.fillRect(n.lane * LANE_W + 4, y - 7, LANE_W - 10, 12);
  }
  // groove gauge
  ctx.fillStyle = '#2a2a3e'; ctx.fillRect(canvas.width - 22, 20, 12, 300);
  ctx.fillStyle = keeper.gauge >= 80 ? '#4ade80' : '#e879f9';
  const h = 300 * keeper.gauge / 100;
  ctx.fillRect(canvas.width - 22, 20 + 300 - h, 12, h);
  if (performance.now() - lastJudgeAt < 500 && lastJudge) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui'; ctx.textAlign = 'center';
    ctx.fillText(lastJudge, canvas.width / 2, 120); ctx.textAlign = 'left';
  }
}
function loop() {
  if (!playing) return;
  completeHolds(); sweepMisses(); draw();
  if (now() > chart.durationSec + 0.5) { finish(); return; }
  raf = requestAnimationFrame(loop);
}
function finish() {
  playing = false; cancelAnimationFrame(raf); draw();
  const s = keeper.snapshot();
  $('result').textContent =
    `${s.cleared ? 'CLEAR!' : 'FAILED'}\nEX ${s.ex} / ${s.maxEx}\nMax combo ${s.maxCombo}\n` +
    Object.entries(s.counts).map(([k, v]) => `${k}: ${v}`).join('\n');
  $('result').classList.remove('hidden');
}
async function start() {
  if (!audioCtx) audioCtx = new AudioContext();
  await audioCtx.resume();
  reset($('fileInput').dataset.bms || DEMO_BMS);
  startAt = audioCtx.currentTime + 1.0;
  playing = true; loop();
}

function renderBindList() {
  $('bindList').innerHTML = LANES.map((l, i) =>
    `<button data-bind="${i}" class="${pendingBindLane === i ? 'binding' : ''}">${l.name}: ${settings.keys[i].replace('Key', '')}${pendingBindLane === i ? ' (press a key...)' : ''}</button>`).join(' ');
  document.querySelectorAll('[data-bind]').forEach(b => b.onclick = () => { pendingBindLane = Number(b.dataset.bind); renderBindList(); });
}
$('hiSpeed').value = settings.hiSpeed;
$('hiSpeedVal').textContent = settings.hiSpeed.toFixed(2) + 'x';
$('hiSpeed').oninput = e => {
  settings = { ...settings, hiSpeed: clampHiSpeed(e.target.value) };
  $('hiSpeedVal').textContent = settings.hiSpeed.toFixed(2) + 'x';
  saveSettings(); draw();
};
$('resetKeys').onclick = () => { settings = { ...defaultSettings(), hiSpeed: settings.hiSpeed }; KEY_TO_LANE = keyToLaneMap(settings); saveSettings(); renderBindList(); draw(); };
renderBindList();

addEventListener('keydown', e => {
  if (pendingBindLane !== null) {
    e.preventDefault();
    const r = rebindKey(settings, pendingBindLane, e.code);
    if (r.ok) { settings = r.settings; KEY_TO_LANE = keyToLaneMap(settings); saveSettings(); }
    else { $('judgeNow').textContent = 'BIND FAILED: ' + r.reason; }
    pendingBindLane = null; renderBindList(); draw();
    return;
  }
  if (e.code === 'Enter') { start(); return; }
  const lane = KEY_TO_LANE[e.code];
  if (lane === undefined || e.repeat) return;
  e.preventDefault(); held.add(lane); press(lane); draw();
});
addEventListener('keyup', e => { const lane = KEY_TO_LANE[e.code]; if (lane !== undefined) { held.delete(lane); release(lane); draw(); } });
$('startBtn').onclick = start;
$('restartBtn').onclick = start;
$('fileInput').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $('fileInput').dataset.bms = await f.text();
  reset($('fileInput').dataset.bms);
};
reset(DEMO_BMS); draw();
