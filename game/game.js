// MasterBeat web playfield: canvas renderer + keyboard input + WebAudio synth hits.
import { parseBMS, ScoreKeeper, nearestNote, judgeFor, evaluateHold, DEMO_BMS, LANES } from './engine.js';
import { parseSettings, serializeSettings, clampHiSpeed, effectiveLeadSec, rebindKey, keyToLaneMap, defaultSettings } from './settings.js';
import { CourseRun, demoCourse } from './course.js';
import { parseScores, recordScore, topScores, serializeScores } from './scores.js';
import { matchWavFiles } from './keysound.js';

const wavBuffers = new Map(); // WAV id -> AudioBuffer (decoded, this machine only)
async function loadSoundFiles(fileList) {
  if (!audioCtx) audioCtx = new AudioContext();
  const files = [...fileList];
  const { matched, missing } = matchWavFiles(chart, files);
  let loaded = 0;
  for (const [id, name] of Object.entries(matched)) {
    const f = files.find(x => x.name === name);
    if (!f) continue;
    try { wavBuffers.set(id, await audioCtx.decodeAudioData(await f.arrayBuffer())); loaded++; }
    catch { /* undecodable file: synth fallback for that id */ }
  }
  $('soundStat').textContent = `Keysounds: ${loaded} loaded${missing.length ? `, missing: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? '...' : ''}` : ''}`;
}
function playNoteSound(note, lane) {
  const buf = note?.wav && wavBuffers.get(note.wav);
  if (buf && audioCtx) {
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start();
    return;
  }
  beep(LANE_FREQ[lane], lane === 0 ? 0.12 : 0.07, lane === 0 ? 'sawtooth' : 'square');
}

let scoreStore = parseScores(localStorage.getItem('masterbeat.scores'));
function saveScore(entry) {
  scoreStore = recordScore(scoreStore, entry);
  localStorage.setItem('masterbeat.scores', serializeScores(scoreStore));
  return topScores(scoreStore, entry.chartTitle, 5);
}
const boardText = list => list.length
  ? '\n- LOCAL BEST -\n' + list.map((e, i) => `${i + 1}. ${e.percent}% (EX ${e.ex}/${e.maxEx}) ${e.grade || ''} ${e.dateISO.slice(0, 10)}`).join('\n')
  : '';

let courseRun = null; // active CourseRun in course mode, else null
let courseCharts = [];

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

// MIDI keyboard input (Web MIDI): notes resolve through MidiMapper into the
// same press/release path as the computer keyboard.
import { MidiMapper } from './midi.js';
const midiMapper = MidiMapper.parse(localStorage.getItem('masterbeat.midi'));
$('midiBtn').onclick = async () => {
  if (!navigator.requestMIDIAccess) { $('midiStat').textContent = 'MIDI: Web MIDI not supported in this browser'; return; }
  try {
    const access = await navigator.requestMIDIAccess();
    const hook = () => {
      let count = 0;
      for (const input of access.inputs.values()) {
        count++;
        input.onmidimessage = ev => {
          const [status, note, vel] = ev.data;
          const cmd = status & 0xf0;
          if (cmd === 0x90 && vel > 0) {
            const hit = midiMapper.handleNoteOn(note, vel);
            if (hit?.learned !== undefined) {
              localStorage.setItem('masterbeat.midi', midiMapper.serialize());
              $('midiStat').textContent = `MIDI: learned note ${hit.note} -> lane ${hit.learned}`;
              return;
            }
            if (hit) { held.add(hit.lane); press(hit.lane); draw(); }
          } else if (cmd === 0x80 || (cmd === 0x90 && vel === 0)) {
            const off = midiMapper.handleNoteOff(note);
            if (off) { held.delete(off.lane); release(off.lane); draw(); }
          }
        };
      }
      $('midiStat').textContent = count ? `MIDI: ${count} device(s) live - play!` : 'MIDI: access granted, no devices found';
    };
    access.onstatechange = hook;
    hook();
  } catch (e) {
    $('midiStat').textContent = 'MIDI unavailable: ' + e.message;
  }
};

function now() { return audioCtx ? audioCtx.currentTime - startAt : 0; }

function reset(bmsText) {
  chart = parseBMS(bmsText);
  keeper = new ScoreKeeper(chart.notes.length);
  // A fresh chart is a fresh run: drop course mode, stale input, and stale judgements.
  courseRun = null; courseCharts = [];
  held.clear(); holding.clear();
  lastJudge = ''; lastJudgeAt = 0;
  $('courseStat').textContent = '';
  $('judgeNow').textContent = 'READY';
  const ignored = [...new Set(chart.unsupported || [])];
  $('songInfo').textContent = `${chart.title || 'Untitled'} - ${chart.artist || ''} (BPM ${chart.bpm}, ${chart.notes.length} notes)` + (ignored.length ? ` — ignored: ${ignored.slice(0, 3).join(', ')}${ignored.length > 3 ? ` +${ignored.length - 3} more` : ''}` : '');
  $('songInfo').title = ignored.length ? `Unsupported commands reported, not loaded: ${ignored.join(', ')}` : 'Loaded chart info';
  $('maxEx').textContent = keeper.maxEx;
  updateHud(keeper.snapshot()); $('result').classList.add('hidden');
}
function updateHud(s) {
  $('ex').textContent = s.ex; $('combo').textContent = s.combo; $('gauge').textContent = s.gauge;
  $('counts').textContent = Object.entries(s.counts).map(([k, v]) => `${k} ${v}`).join('  ');
}
// Every judgement also feeds the course gauge when a course is running.
function applyJudge(judge) {
  const snap = keeper.apply(judge);
  if (courseRun) {
    courseRun.judge(judge.name);
    $('courseStat').textContent = `${courseRun.course.name} - Stage ${courseRun.stageIndex + 1}/${courseRun.course.stages.length} - COURSE GAUGE ${Math.round(courseRun.gauge)}`;
    if (courseRun.failedAt !== null && playing) finish();
  }
  return snap;
}

function press(lane) {
  if (!playing) return;
  const hit0 = nearestNote(chart.notes, lane, now());
  playNoteSound(hit0?.note, lane);
  const hit = hit0;
  if (!hit) return;
  if (hit.note.type === 'ln') { holding.set(lane, { note: hit.note, pressSec: now() }); return; }
  hit.note.hit = true; hit.note.judged = hit.judge.name;
  lastJudge = hit.judge.name; lastJudgeAt = performance.now();
  updateHud(applyJudge(hit.judge));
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
  updateHud(applyJudge(judge));
  $('judgeNow').textContent = judge.name;
}
function completeHolds() {
  for (const [lane, h] of holding) {
    if (now() >= h.note.endTime) {
      holding.delete(lane);
      h.note.hit = true;
      const judge = evaluateHold(h.note, h.pressSec, h.note.endTime);
      h.note.judged = judge.name;
      updateHud(applyJudge(judge));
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
      updateHud(applyJudge(judgeFor(999)));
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
  // groove gauge (course gauge takes over in course mode)
  const gaugeVal = courseRun ? courseRun.gauge : keeper.gauge;
  ctx.fillStyle = '#2a2a3e'; ctx.fillRect(canvas.width - 22, 20, 12, 300);
  ctx.fillStyle = gaugeVal >= 80 ? '#4ade80' : '#e879f9';
  const h = 300 * gaugeVal / 100;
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
  if (courseRun) {
    const continues = courseRun.finishStage(s) && courseRun.failedAt === null;
    if (continues) {
      $('courseStat').textContent = `Stage cleared - next stage starting...`;
      loadCourseStage(courseRun.stageIndex);
      startAt = audioCtx.currentTime + 1.5;
      playing = true; loop();
      return;
    }
    const r = courseRun.result();
    const totalStages = courseRun.course.stages.length;
    courseRun = null;
    $('result').textContent =
      `${r.cleared ? 'COURSE CLEAR!' : 'COURSE FAILED'}\n${r.course}\nGrade ${r.grade} - EX ${r.ex}/${r.maxEx} (${r.exPercent}%)\nFinal course gauge ${r.gauge}\nStages cleared ${r.stagesCleared}/${totalStages}\n` +
      Object.entries(r.counts).map(([k, v]) => `${k}: ${v}`).join('\n') +
      boardText(saveScore({ chartTitle: r.course, ex: r.ex, maxEx: r.maxEx, grade: r.grade, course: true }));
    $('result').classList.remove('hidden');
    $('courseStat').textContent = '';
    return;
  }
  $('result').textContent =
    `${s.cleared ? 'CLEAR!' : 'FAILED'}\nEX ${s.ex} / ${s.maxEx}\nMax combo ${s.maxCombo}\n` +
    Object.entries(s.counts).map(([k, v]) => `${k}: ${v}`).join('\n') +
    boardText(saveScore({ chartTitle: chart.title || 'Untitled', ex: s.ex, maxEx: s.maxEx }));
  $('result').classList.remove('hidden');
}
function loadCourseStage(idx) {
  chart = courseCharts[idx];
  keeper = new ScoreKeeper(chart.notes.length);
  holding.clear(); held.clear();
  $('songInfo').textContent = `${chart.title} (Course stage ${idx + 1})`;
  $('maxEx').textContent = keeper.maxEx;
  updateHud(keeper.snapshot());
}
async function ensureAudio() {
  // Browsers gate AudioContext behind a trusted user gesture. CDP-synthesized
  // clicks (and background tabs) resolve resume() without running, which used
  // to leave the game silently stalled at READY. Report that state honestly.
  if (!audioCtx) audioCtx = new AudioContext();
  // resume() may never settle without a trusted gesture (CDP-synthesized
  // clicks, background tabs) — race it so START never stalls silently.
  try { await Promise.race([audioCtx.resume(), new Promise(r => setTimeout(r, 1000))]); } catch (_) { /* fall through to state check */ }
  return audioCtx.state === 'running';
}
async function startCourse() {
  const audioOk = await ensureAudio();
  const course = demoCourse(parseBMS);
  courseCharts = course.stages.map(s => ({
    title: s.title, bpm: 132, notes: s.notes.map(n => ({ ...n, hit: false, judged: null })),
    durationSec: (s.notes.length ? s.notes[s.notes.length - 1].time : 0) + 2,
  }));
  courseRun = new CourseRun(course);
  loadCourseStage(0);
  $('result').classList.add('hidden');
  $('courseStat').textContent = `${course.name} - Stage 1/${course.stages.length} - COURSE GAUGE 100`;
  startAt = audioCtx.currentTime + 1.0;
  playing = true;
  if (!audioOk) $('judgeNow').textContent = 'PLAYING (audio blocked — click START COURSE again for sound)';
  loop();
}
async function start() {
  const audioOk = await ensureAudio();
  courseRun = null; $('courseStat').textContent = '';
  reset($('fileInput').dataset.bms || DEMO_BMS);
  startAt = audioCtx.currentTime + 1.0;
  playing = true;
  if (!audioOk) $('judgeNow').textContent = 'PLAYING (audio blocked — click START again for sound)';
  loop();
}

function renderBindList() {
  $('bindList').innerHTML = LANES.map((l, i) =>
    `<button data-bind="${i}" title="Rebind ${l.name}: click, then press a key" class="${pendingBindLane === i ? 'binding' : ''}">${l.name}: ${settings.keys[i].replace('Key', '')}${pendingBindLane === i ? ' (press a key...)' : ''}</button>`).join(' ');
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
$('courseBtn').onclick = startCourse;
$('restartBtn').onclick = start;
$('fileInput').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $('fileInput').dataset.bms = await f.text();
  reset($('fileInput').dataset.bms);
  $('pasteStat').textContent = `File loaded: ${f.name} (${chart.notes.length} notes).`;
  const want = Object.keys(chart.wavs || {}).length;
  $('soundStat').textContent = want
    ? `Keysounds: chart wants ${want} samples - load its audio files below (missing samples use synth)`
    : 'Keysounds: synth fallback (this chart has no #WAV samples)';
};
$('soundInput').onchange = e => { if (e.target.files.length) loadSoundFiles(e.target.files); };
$('pasteBtn').onclick = () => {
  const text = $('pasteInput').value.trim();
  if (!text) { $('pasteStat').textContent = 'Paste empty — nothing loaded.'; return; }
  $('fileInput').dataset.bms = text;
  reset(text);
  $('pasteStat').textContent = `Pasted chart loaded (${chart.notes.length} notes).`;
};
$('folderInput').onchange = async e => {
  const files = [...(e.target.files || [])].filter(f => /\.(bms|bme|bml)$/i.test(f.name));
  if (!files.length) { $('pasteStat').textContent = 'Folder has no .bms/.bme/.bml files.'; return; }
  const text = await files[0].text();
  $('fileInput').dataset.bms = text;
  reset(text);
  $('pasteStat').textContent = `Folder: ${files.length} chart(s) found — loaded ${files[0].name} (${chart.notes.length} notes).`;
};
const midiWindowText = () => {
  const b = midiMapper.baseNote;
  return `MIDI: base ${b} — scratch ${b - 1}, keys ${b}/${b + 2}/${b + 4}/${b + 5}/${b + 7}/${b + 9}/${b + 11}`;
};
if ($('midiStat').textContent === 'MIDI: not enabled') $('midiStat').textContent = `${midiWindowText()} — not enabled`;
const savedTheme = localStorage.getItem('masterbeat.theme');
const prefersLight = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches;
const initialTheme = savedTheme || (prefersLight ? 'light' : 'dark');
if (initialTheme === 'light') document.documentElement.dataset.theme = 'light';
$('themeStat').textContent = `Theme: ${initialTheme}.`;
$('themeBtn').onclick = () => {
  const next = document.documentElement.dataset.theme === 'light' ? '' : 'light';
  if (next) document.documentElement.dataset.theme = next;
  else delete document.documentElement.dataset.theme;
  localStorage.setItem('masterbeat.theme', next || 'dark');
  $('themeStat').textContent = next ? 'Theme: light.' : 'Theme: dark.';
};
$('midiBase').value = midiMapper.baseNote;
$('midiBase').onchange = e => {
  const n = Number(e.target.value);
  if (!Number.isInteger(n) || n < 21 || n > 108) { $('midiStat').textContent = 'MIDI: base note must be 21-108'; return; }
  const fresh = new MidiMapper(n);
  midiMapper.baseNote = fresh.baseNote; midiMapper.map = fresh.map; midiMapper.cancelLearn();
  localStorage.setItem('masterbeat.midi', midiMapper.serialize());
  $('midiStat').textContent = `MIDI: base note ${n} (window reset; custom learns cleared) — ${midiWindowText()}`;
};
$('midiLearnBtn').onclick = () => {
  const lane = Number($('midiLane').value);
  if (!Number.isInteger(lane) || lane < 0 || lane > 7) { $('midiStat').textContent = 'MIDI: pick lane 0-7 first'; return; }
  midiMapper.beginLearn(lane);
  $('midiStat').textContent = `MIDI: learn armed for lane ${lane} — play one note`;
};
$('midiCancelBtn').onclick = () => {
  midiMapper.cancelLearn();
  $('midiStat').textContent = `MIDI: learn cancelled — ${midiWindowText()}`;
};
reset(DEMO_BMS); draw();
