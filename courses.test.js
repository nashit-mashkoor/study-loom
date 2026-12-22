import test from "node:test";
import assert from "node:assert/strict";
import {
  compile,
  fresh,
  schedule,
  mark,
  missing,
  day,
  plus,
} from "./src/engine.js";
import { starter, restore, revise, append } from "./src/store.js";
import {
  selectCourses,
  withCourses,
  attach,
  summarize,
  combine,
} from "./src/courses.js";
import sql from "./courses/sql.json" with { type: "json" };
const t = "2026-12-21",
  run = (p) => schedule(p, t),
  [s, m] = starter.courses.map((o) => o.id);
const legacy = structuredClone(starter);
delete legacy.courses;
for (const a of [...legacy.milestones, ...legacy.tasks]) delete a.course;
test("old mixed plan retains every calendar slot, session ID and all progress maps", () => {
  const p = fresh(legacy, t);
  p.s = { "course-0": "Done", "course-21": "In progress", "@cmu-a1": "Unused" };
  p.when = { "course-0": t };
  p.off = [plus(t, 4)];
  p.settings = {
    "cmu-a1": {
      start: "2027-01-16",
      note: "checkpoint",
      url: "https://example.org",
    },
  };
  p.n = { "course-21": "checkpoint", "course-106": "later" };
  p.types = { "course-21": "Development" };
  const db = { format: "studyloom-1", plans: [p], active: 0 };
  const old = JSON.stringify(db),
    copy = restore(JSON.parse(old)).plans[0];
  const a = run(copy),
    newPlan = { ...copy, config: withCourses(copy.config) },
    b = run(newPlan);
  assert.equal(JSON.stringify(copy), JSON.stringify(p));
  assert.deepEqual(a.dates, b.dates);
  assert.deepEqual(
    a.sorted.map((v) => v.sid),
    b.sorted.map((v) => v.sid),
  );
  assert.deepEqual(
    b.all.map((x) => x.deps),
    a.all.map((x) => x.deps),
  );
  assert.deepEqual(
    summarize(newPlan, b).map((x) => x.tasks.length),
    [47, 56, 35],
  );
  const q = revise(newPlan, attach(newPlan.config, sql));
  for (const k of ["s", "when", "off", "types", "n", "settings", "start"])
    assert.deepEqual(p[k], q[k]);
  assert.equal(JSON.stringify(db), old);
  const saved = restore(JSON.parse(JSON.stringify({ ...db, plans: [q] })));
  assert.deepEqual(saved.plans[0].n, p.n);
});
test("course extraction includes prerequisite lectures from the other university", () => {
  const part = selectCourses(starter, [s]);
  assert.equal(part.courses.length, 1);
  assert.ok(part.tasks.some((a) => !a.course && a.label === "CMU L2"));
  assert.ok(part.milestones.every((a) => a.course === s));
  const both = attach(part, selectCourses(starter, [m]));
  assert.equal(both.tasks.length, 103);
  assert.equal(both.tasks.filter((x) => !x.course).length, 0);
  assert.ok(
    both.tasks.every((a) =>
      starter.tasks.some((b) => b.id === a.id && b.course === a.course),
    ),
  );
  const paired = selectCourses(starter, [s, m], true);
  assert.deepEqual(run(fresh(paired, t)).dates, run(fresh(starter, t)).dates);
});
test("one plan budget, shared capstone last and course finals local", () => {
  const extra = structuredClone(sql);
  extra.milestones[1].final = true;
  const c = attach(starter, extra);
  const p = fresh(c, t),
    x = run(p);
  assert.equal(x.stats.at(-1).id, "joint-capstone");
  assert.deepEqual(
    new Set(x.groups.get("report").deps),
    new Set(["index#2", "explain"]),
  );
  assert.ok(x.groups.get("joint-capstone").deps.includes("write"));
  const mins = {};
  for (const a of x.sorted) {
    const d = x.dates[a.sid];
    assert.ok(day(d));
    mins[d] = (mins[d] || 0) + a.minutes;
    assert.ok(mins[d] <= 90);
  }
  assert.throws(() => attach(c, extra), /already/);
});
test("same task and milestone names in unrelated courses remap links, IDs and prerequisites", () => {
  const other = structuredClone(sql);
  other.id = "db";
  other.resources["Using EXPLAIN"] = "https://example.com";
  const mixed = attach(sql, other, "first"),
    x = compile(mixed);
  assert.equal([...x.sessions.keys()][0], "explain-2");
  assert.deepEqual(x.groups.get("lab-2").deps, ["explain-2"]);
  assert.deepEqual(x.groups.get("report-2").deps, ["index-2#2"]);
  assert.equal(
    mixed.resources[x.sessions.get("explain-2").resources[0]],
    "https://example.com",
  );
  assert.equal(
    mixed.resources["Using EXPLAIN"],
    sql.resources["Using EXPLAIN"],
  );
});
test("reject destructive plan changes while preserving non-destructive edits", () => {
  const p = fresh(withCourses(sql), t);
  p.n.index = "some notes";
  const bad = structuredClone(p.config);
  bad.tasks[1].minutes = 130;
  assert.throws(() => revise(p, bad), /Saved work/);
  const ok = revise(p, { ...p.config, title: "Renamed" });
  assert.deepEqual(ok.n, p.n);
  assert.throws(() => compile({ ...ok.config, courses: [] }));
  assert.throws(
    () =>
      compile({
        ...ok.config,
        tasks: ok.config.tasks.map((x) => ({ ...x, course: "wrong" })),
      }),
    /Unknown course/,
  );
});
test("cross-course prerequisites keep their locks and are independent in another plan", () => {
  const c = combine([withCourses(sql), selectCourses(starter, [m])], {
    id: "training",
    title: "Training",
  });
  const config = append(c, {
    version: 2,
    id: c.id,
    title: c.title,
    tasks: [
      {
        course: m,
        id: "extra",
        title: "Practice",
        type: "Quiz",
        minutes: 30,
        prerequisites: ["write"],
      },
    ],
  });
  const p = fresh(config, t),
    other = fresh(config, t);
  const x = run(p);
  assert.throws(() => mark(p, x.sessions.get("extra"), "Done", t));
  mark(p, x.next, "Done", t);
  assert.deepEqual(missing(p, x.sessions.get("index")), []);
  assert.deepEqual(missing(other, x.sessions.get("index")), ["explain"]);
  assert.equal(other.s.explain, undefined);
});
