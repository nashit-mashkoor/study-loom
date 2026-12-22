import test from "node:test";
import assert from "node:assert/strict";
import { fresh, schedule, compile } from "./src/engine.js";
import { restore, revise } from "./src/store.js";
import { selectCourses, attach } from "./src/courses.js";
import { notesFor, saveDoc } from "./src/documents.js";
const c = {
  version: 2,
  id: "training",
  title: "Training",
  courses: [
    {
      id: "one",
      title: "One",
      requirements: {
        tasks: ["demo"],
        checks: [{ id: "pass", title: "Exam passed" }],
      },
    },
    { id: "two", title: "Two", requirements: { tasks: ["demo"] } },
  ],
  tasks: [
    {
      id: "demo",
      title: "Shared demo",
      minutes: 150,
      type: "Project",
      prerequisites: ["video", "book"],
    },
    {
      id: "video",
      title: "Lecture",
      minutes: 60,
      type: "Video",
      course: "one",
      prerequisites: [],
    },
    {
      id: "book",
      title: "Chapter",
      type: "Reading",
      minutes: 45,
      course: "two",
      prerequisites: [],
    },
    {
      id: "extra",
      title: "Further reading",
      type: "Reading",
      minutes: 20,
      course: "two",
      prerequisites: [],
    },
  ],
  requirements: {
    tasks: [],
    checks: [{ id: "pass", title: "Submit evidence" }],
  },
};
const backup = (p) =>
  restore(
    JSON.parse(
      JSON.stringify({ format: "studyloom-1", plans: [p], active: 0 }),
    ),
  ).plans[0];
test("one shared project, two courses and independent confirmations", () => {
  const p = fresh(c);
  assert.deepEqual(
    schedule(p).all.map((x) => x.sid),
    ["video", "book", "demo", "demo#2", "extra"],
  );
  for (const sid of ["video", "book", "demo", "demo#2"]) {
    p.s[sid] = "Done";
    p.when[sid] = "2026-12-21";
  }
  const outcome = () => schedule(p).outcome;
  assert.equal(outcome().completedTasks, 3);
  assert.deepEqual(
    outcome().courses.map((x) => x.done),
    [false, true],
  );
  p.checks = { "one:pass": true };
  assert.equal(outcome().plan.done, false);
  p.checks["@plan:pass"] = true;
  assert.equal(schedule(backup(p)).outcome.plan.done, true);
  delete p.s.demo;
  assert.equal(outcome().plan.done, false);
  assert.equal(outcome().completedTasks, 2);
  assert.throws(
    () => revise(p, { ...c, requirements: { tasks: [] } }),
    /completed requirement/,
  );
});
test("partial selections and course dependencies", () => {
  const part = selectCourses(c, ["two"], false, { two: ["book"] });
  assert.equal(part.courses[0].partial, true);
  assert.deepEqual(
    part.tasks.map((a) => a.id),
    ["book"],
  );
  assert.equal(part.courses[0].requirements, undefined);
  const full = selectCourses(c, ["one"]);
  assert.deepEqual(
    full.tasks.map((a) => a.id),
    ["demo", "video", "book"],
  );
  assert.equal(full.courses[0].requirements.checks.length, 1);
  const combined = attach(
    {
      ...part,
      tasks: [
        ...part.tasks,
        { ...c.tasks[0], prerequisites: [], title: "Different" },
      ],
    },
    full,
  );
  assert.deepEqual(combined.courses[1].requirements.tasks, ["demo-2"]);
});
test("plan can target named courses and individual tasks", () => {
  const p = fresh({ ...c, requirements: { courses: [], tasks: ["book"] } });
  p.s.book = "Done";
  p.when.book = "2026-12-21";
  assert.equal(schedule(p).outcome.plan.done, true);
  assert.equal(schedule(p).outcome.courses[1].done, false);
  for (const requirements of [
    { courses: ["bad"] },
    { tasks: ["bad"] },
    { courses: [], tasks: [] },
    {
      checks: [
        { id: "a", title: "A" },
        { id: "a", title: "B" },
      ],
    },
  ])
    assert.throws(() => compile({ ...c, requirements }));
});
test("document inheritance and removing overrides survive restore", () => {
  const p = fresh(c),
    doc = "https://docs.google.com/document/d/example/edit";
  saveDoc(p, null, doc);
  saveDoc(p, "@course:one", doc + "#heading=h.course");
  saveDoc(p, "video", doc + "#heading=h.video");
  assert.equal(notesFor(backup(p), "video"), doc + "#heading=h.video");
  saveDoc(p, "video", "");
  assert.equal(notesFor(p, "video"), doc + "#heading=h.course");
  assert.equal(notesFor(p, "book"), doc);
  saveDoc(p, "@course:one", "");
  assert.equal(notesFor(p, "video"), doc);
});
