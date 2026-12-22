import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  schedule,
  compile,
  mark,
  capacity,
  plus,
} from "./src/engine.js";
import { restore, revise } from "./src/store.js";
import { portfolio, normalize } from "./src/portfolio.js";
const t = "2026-12-21";
function plan(id = "alpha", n = 4, minutes = 45) {
  return fresh(
    {
      id,
      title: id,
      version: 2,
      courses: [{ id, title: id }],
      tasks: Array.from({ length: n }, (_, i) => ({
        id: "task-" + i,
        course: id,
        title: "Task " + i,
        type: "Reading",
        minutes,
        prerequisites: i ? ["task-" + (i - 1)] : [],
      })),
    },
    t,
  );
}
const db = () =>
  normalize({
    format: "studyloom-1",
    plans: [plan(), plan("beta")],
    active: 0,
  });
test("independent activation, same task IDs, and old backups", () => {
  const d = db();
  d.active = 1;
  assert.deepEqual(
    portfolio(d, t).agenda.map((x) => x.i),
    [0, 0, 0, 0],
  );
  d.plans[1].enabled = true;
  const view = portfolio(d, t);
  assert.equal(view.agenda.filter((x) => x.date === t).length, 4);
  d.plans[0].enabled = false;
  const copy = restore(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(
    portfolio(copy, t).agenda.map((x) => x.i),
    [1, 1, 1, 1],
  );
});
test("combined limit, fairness, history and rescheduling", () => {
  const d = db();
  d.dailyLimit = 90;
  d.plans[1].enabled = true;
  const a = portfolio(d, t);
  assert.deepEqual(
    a.agenda.map((x) => x.i),
    [0, 1, 0, 1, 0, 1, 0, 1],
  );
  const p = d.plans[0];
  mark(p, a.models[0].all[0], "Done", t);
  p.enabled = false;
  assert.equal(portfolio(d, t).agenda.filter((x) => x.date === t).length, 1);
  p.enabled = true;
  d.dailyLimit = 45;
  assert.equal(portfolio(d, t).agenda[0].date, plus(t, 1));
  assert.equal(portfolio(d, t).agenda[0].i, 1);
  d.dailyLimit = 20;
  assert.throws(() => portfolio(d, t), /shared limit/);
});
test("weekday and one-off overrides, intact long video, no overflow", () => {
  const p = plan("alpha", 3);
  p.config.calendar = {
    minutes: 45,
    days: [1, 2, 3, 4, 5],
    weekdays: { 6: 120 },
    dates: { [t]: 0, [plus(t, 1)]: 90 },
  };
  p.config.tasks[2].type = "Video";
  p.config.tasks[2].minutes = 95;
  const s = schedule(p, t);
  assert.deepEqual(Object.values(s.dates), [
    plus(t, 1),
    plus(t, 1),
    plus(t, 5),
  ]);
  assert.equal(s.all.length, 3);
  assert.equal(capacity(p, plus(t, 6)), 0);
  p.config.calendar.dates[t] = -1;
  assert.throws(() => compile(p.config), /override/);
});
test("proof and manual conditions at all three scopes, proof only on final part", () => {
  const p = plan("alpha", 2, 120);
  p.config.taskProof = true;
  p.config.tasks[1].proof = false;
  p.config.tasks[0].criterion = "Explain";
  p.config.courses[0].criterion = "Exam";
  p.config.proof = true;
  const s = schedule(p, t);
  mark(p, s.all[0], "Done", t);
  assert.throws(() => mark(p, s.all[1], "Done", t), /social proof/);
  p.evidence = {
    "task-0": { link: "https://example.org/post", confirmed: "Explain" },
  };
  for (const a of s.all.slice(1)) mark(p, a, "Done", t);
  assert.equal(schedule(p, t).outcome.courses[0].done, false);
  p.evidence["@course:alpha"] = { confirmed: "Exam" };
  assert.equal(schedule(p, t).outcome.courses[0].done, true);
  assert.equal(schedule(p, t).outcome.plan.done, false);
  p.evidence["@plan"] = { link: "https://example.org/portfolio" };
  assert.ok(schedule(p, t).outcome.plan.done);
  assert.throws(
    () =>
      revise(p, {
        ...p.config,
        calendar: { minutes: 60, days: [1, 2, 3] },
        tasks: p.config.tasks.map((a) => ({ ...a, minutes: 175 })),
      }),
    /Saved work/,
  );
});
test("invalid output and proof URLs cannot be restored", () => {
  const d = db();
  d.plans[1].outputs = [{ title: "Bad", url: "javascript:alert(1)" }];
  assert.throws(() => restore(d), /output/);
  delete d.plans[1].outputs;
  d.plans[0].evidence = { "task-0": { link: "data:text/plain,bad" } };
  assert.throws(() => restore(d), /evidence/);
});
