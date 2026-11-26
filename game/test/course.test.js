import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBMS } from '../engine.js';
import { CourseRun, gradeFor, courseGaugeDelta, demoCourse, COURSE_CLEAR_GAUGE } from '../course.js';

test('grades follow EX percent thresholds', () => {
  assert.equal(gradeFor(96), 'AAA');
  assert.equal(gradeFor(90), 'AA');
  assert.equal(gradeFor(75), 'B');
  assert.equal(gradeFor(10), 'E');
});

test('course gauge is harsher than free play and worsens per stage', () => {
  assert.ok(courseGaugeDelta('POOR', 0) < -4, 'dan POOR drains harder than free play (-4)');
  assert.ok(courseGaugeDelta('POOR', 2) < courseGaugeDelta('POOR', 0));
  assert.ok(courseGaugeDelta('PGREAT', 0) < 1.0, 'gains pay less too');
});

test('full clear: three stages aggregate EX, grade, and clear flag', () => {
  const run = new CourseRun(demoCourse(parseBMS));
  for (let s = 0; s < 3; s++) {
    run.judge('PGREAT'); run.judge('GREAT');
    assert.equal(run.finishStage({ ex: 90, maxEx: 100 }), s < 2);
  }
  const r = run.result();
  assert.equal(r.cleared, true);
  assert.equal(r.ex, 270); assert.equal(r.maxEx, 300);
  assert.equal(r.grade, 'AA');
  assert.equal(r.stagesCleared, 3);
});

test('gauge death fails the run at that stage and ends it', () => {
  const run = new CourseRun(demoCourse(parseBMS));
  for (let i = 0; i < 30; i++) run.judge('POOR');
  assert.equal(run.failedAt, 0);
  assert.equal(run.finishStage({ ex: 0, maxEx: 100 }), false);
  const r = run.result();
  assert.equal(r.cleared, false);
  assert.equal(r.stagesCleared, 0);
});

test('ending under the clear gauge is not a clear even without dying', () => {
  const run = new CourseRun(demoCourse(parseBMS));
  run.gauge = COURSE_CLEAR_GAUGE - 5;
  run.finishStage({ ex: 10, maxEx: 100 }); run.finishStage({ ex: 10, maxEx: 100 }); run.finishStage({ ex: 10, maxEx: 100 });
  assert.equal(run.result().cleared, false);
});

test('demo course stages are real parsed charts with notes', () => {
  const c = demoCourse(parseBMS);
  assert.equal(c.stages.length, 3);
  for (const s of c.stages) assert.ok(s.notes.length > 5, s.title);
});
