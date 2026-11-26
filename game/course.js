// MasterBeat course mode (dan-style): a fixed sequence of charts played back
// to back on one shared, harsher groove gauge. Clear the course by finishing
// every stage with gauge to spare; grade comes from total EX percent.
// Pure logic - Node-tested; the browser supplies charts and plays them in order.
export const COURSE_GAUGE_START = 100;
export const COURSE_CLEAR_GAUGE = 30; // must end the FINAL stage at or above this

// Harsher than free play: BAD/POOR drain more, gains pay less (dan pressure).
export function courseGaugeDelta(judgeName, stageIndex) {
  const base = { PGREAT: 0.8, GREAT: 0.5, GOOD: 0.1, BAD: -3.0, POOR: -6.0 }[judgeName] ?? 0;
  return base * (1 + stageIndex * 0.15); // later stages bite harder
}

export function gradeFor(exPercent) {
  if (exPercent >= 95) return 'AAA';
  if (exPercent >= 90) return 'AA';
  if (exPercent >= 80) return 'A';
  if (exPercent >= 70) return 'B';
  if (exPercent >= 60) return 'C';
  if (exPercent >= 50) return 'D';
  return 'E';
}

export class CourseRun {
  constructor(course) {
    this.course = course; // { id, name, stages: [{title, notes}] }
    this.stageIndex = 0;
    this.gauge = COURSE_GAUGE_START;
    this.totalEx = 0;
    this.totalMaxEx = 0;
    this.counts = { PGREAT: 0, GREAT: 0, GOOD: 0, BAD: 0, POOR: 0 };
    this.failedAt = null;
  }
  // Apply one judgement during the current stage (gauge + counts; EX added at stage end).
  judge(judgeName) {
    this.counts[judgeName] = (this.counts[judgeName] || 0) + 1;
    this.gauge = Math.min(100, Math.max(0, this.gauge + courseGaugeDelta(judgeName, this.stageIndex)));
    if (this.gauge <= 0 && this.failedAt === null) this.failedAt = this.stageIndex;
    return this.gauge;
  }
  // Close a stage with its ScoreKeeper snapshot; returns whether the run continues.
  finishStage(snapshot) {
    this.totalEx += snapshot.ex;
    this.totalMaxEx += snapshot.maxEx;
    if (this.failedAt !== null) return false;
    this.stageIndex++;
    return this.stageIndex < this.course.stages.length;
  }
  get finished() { return this.failedAt !== null || this.stageIndex >= this.course.stages.length; }
  result() {
    const exPercent = this.totalMaxEx ? Math.round((this.totalEx / this.totalMaxEx) * 1000) / 10 : 0;
    const cleared = this.failedAt === null && this.stageIndex >= this.course.stages.length && this.gauge >= COURSE_CLEAR_GAUGE;
    return {
      course: this.course.name,
      cleared,
      failedAt: this.failedAt,
      stagesCleared: this.failedAt !== null ? this.failedAt : this.stageIndex,
      ex: this.totalEx, maxEx: this.totalMaxEx, exPercent,
      grade: gradeFor(exPercent),
      gauge: Math.round(this.gauge * 10) / 10,
      counts: { ...this.counts },
    };
  }
}

// Deterministic demo-chart generator (seeded) so courses ship playable with no files.
export function makeChartBMS({ title, bpm = 132, seed = 1, measures = 4, density = 0.5 }) {
  let a = seed >>> 0;
  const rand = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const chans = ['11', '12', '13', '14', '15', '18', '19'];
  const lines = [`#TITLE ${title}`, '#ARTIST MasterBeat Course', `#BPM ${bpm}`, '#PLAYER 1'];
  for (let m = 1; m <= measures; m++) {
    for (const ch of chans) {
      const slots = Array.from({ length: 8 }, () => (rand() < density ? '01' : '00'));
      if (slots.some(s => s !== '00')) lines.push(`#00${m}${ch}:${slots.join('')}`);
    }
    if (m % 2 === 0) lines.push(`#00${m}16:${rand() < 0.8 ? '10' : '00'}000000000000000000000000000000`);
  }
  return lines.join('\n');
}

export function demoCourse(parseBMS) {
  const mk = (title, seed, density) => {
    const c = parseBMS(makeChartBMS({ title, seed, density }));
    return { title, notes: c.notes };
  };
  return {
    id: 'dan-1', name: 'MasterBeat Dan Course 1',
    stages: [mk('Course Stage 1 - Warmup', 11, 0.35), mk('Course Stage 2 - Drive', 22, 0.5), mk('Course Stage 3 - Peak', 33, 0.65)],
  };
}
