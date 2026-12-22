import test from "node:test";
import assert from "node:assert/strict";
import {
  schedule,
  compile,
  mark,
  fresh,
  day,
  plus,
  missing,
} from "./src/engine.js";
import { append, revise, starter, migrate, restore } from "./src/store.js";
import sql from "./courses/sql.json" with { type: "json" };
const d = "2026-12-21",
  init = (c = sql) => fresh(c, d),
  run = (p) => schedule(p, d);
test("agents dates, milestones and resources", () => {
  const x = run(init(starter));
  assert.deepEqual(
    [x.all.length, x.sorted.length, x.stats.length, x.finish],
    [138, 144, 6, "2027-06-05"],
  );
  assert.equal(Object.keys(starter.resources).length, 61);
  assert.equal(x.stats[0].deps.length, 14);
  assert.equal(x.stats[0].end, "2027-01-22");
  assert.ok(x.stats.every((g) => day(g.buffer) === 6));
});
test("separate SQL plan packs, splits, locks and unlocks", () => {
  const p = init(),
    x = run(p);
  assert.deepEqual(
    x.all.map((a) => a.minutes),
    [30, 60, 60, 45],
  );
  assert.equal(x.dates.index, d);
  assert.throws(() => mark(p, x.all[1], "Done", d));
  mark(p, x.all[0], "Done", d);
  mark(p, x.all[1], "Done", d);
  assert.equal(run(p).next.sid, "index#2");
  assert.throws(() => mark(p, x.all[3], "In progress", d));
  mark(p, x.all[2], "Done", d);
  assert.deepEqual(missing(p, x.all[3]), []);
});
test("skip and adjust dates", () => {
  const p = init();
  p.off = [d];
  p.settings.lab = { start: "2027-01-04", due: "2027-01-04" };
  const x = run(p);
  assert.equal(x.dates.explain, plus(d, 1));
  assert.equal(x.stats[0].start, "2027-01-04");
  assert.ok(x.stats[0].late);
});
test("arbitrary calendar and no milestones", () => {
  const p = init({
    version: 2,
    title: "One",
    id: "one",
    calendar: { days: [7], minutes: 20 },
    tasks: [sql.tasks[0]],
    resources: sql.resources,
  });
  assert.equal(run(p).finish, "2027-01-03");
});
test("forward reference and cycle detection", () => {
  const c = structuredClone(sql);
  c.tasks.reverse();
  assert.equal(run(init(c)).next.sid, "explain");
  c.tasks.at(-1).prerequisites = ["write"];
  assert.throws(() => compile(c));
});
test("reject malformed configs", () => {
  for (const patch of [
    { id: "index" },
    { minutes: 0 },
    { type: "Lecture", minutes: 95 },
    { url: "javascript:fail" },
    { prerequisites: ["bad"] },
    { milestone: "bad" },
    { resources: ["absent"] },
  ]) {
    const c = structuredClone(sql);
    Object.assign(c.tasks[0], patch);
    assert.throws(() => compile(c));
  }
});
test("calendar caps hold on different days", () => {
  for (const c of [starter, sql])
    for (let i = 0; i < 30; i++) {
      const p = init(c);
      const x = schedule(p, plus(d, i)),
        used = {};
      for (const a of x.sorted) {
        const k = x.dates[a.sid];
        assert.ok(day(k));
        used[k] = (used[k] || 0) + a.minutes;
        assert.ok(used[k] <= 90);
      }
    }
});
test("append, backup and update preserve stable progress", () => {
  const p = init();
  mark(p, run(p).next, "Done", d);
  p.n.explain = "abc";
  const c = append(sql, {
    version: 2,
    id: sql.id,
    title: sql.title,
    tasks: [
      {
        id: "z",
        title: "Z",
        type: "Research",
        minutes: 20,
        prerequisites: ["explain"],
      },
    ],
  });
  const q = revise(p, c);
  assert.equal(run(q).next.sid, "z");
  const obj = restore(
    JSON.parse(
      JSON.stringify({
        format: "studyloom-1",
        active: 0,
        plans: [q, init(starter)],
      }),
    ),
  );
  assert.equal(obj.plans[0].n.explain, "abc");
  assert.equal(obj.plans[0].s.explain, "Done");
});
test("v3 import preserves personal tasks and settings", () => {
  const p = migrate({
    start: d,
    s: { 0: "Done" },
    when: { 0: d },
    n: { 144: "mine" },
    settings: { "CMU A1": { due: d } },
    tasks: [
      {
        id: "read",
        type: "Reading",
        title: "Read",
        minutes: 30,
        prerequisites: ["course-0"],
      },
    ],
  });
  assert.equal(run(p).next.sid, "read");
  assert.equal(p.n.read, "mine");
  assert.equal(run(p).stats[0].due, d);
});
