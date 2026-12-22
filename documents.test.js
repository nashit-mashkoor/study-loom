import test from "node:test";
import assert from "node:assert/strict";
import { documentUrl, notesFor, saveDoc } from "./src/documents.js";
import { fresh, schedule } from "./src/engine.js";
import { restore, revise } from "./src/store.js";
import { selectCourses } from "./src/courses.js";
import sql from "./courses/sql.json" with { type: "json" };
const link = "https://docs.google.com/document/d/sample-id/edit?tab=t.1",
  section = link + "#heading=h.example";
test("one plan doc, task override across split days and fallback", () => {
  const p = fresh(sql);
  assert.equal(notesFor(p, "index"), "");
  saveDoc(p, null, link);
  saveDoc(p, "index", section);
  const days = schedule(p).all.filter((a) => a.id === "index");
  assert.equal(days.length, 2);
  for (const a of days) assert.equal(notesFor(p, a.id), section);
  assert.equal(notesFor(p, "explain"), link);
  saveDoc(p, "index", "");
  assert.equal(notesFor(p, "index"), link);
  saveDoc(p, null, "");
  assert.equal(notesFor(p, "index"), "");
});
test("progress transfers links, template exports and other plans stay independent", () => {
  const p = fresh(sql);
  saveDoc(p, "write", section);
  p.n.write = "Keep this";
  const copy = restore(
    JSON.parse(
      JSON.stringify({ format: "studyloom-1", plans: [p], active: 0 }),
    ),
  ).plans[0];
  assert.equal(notesFor(copy, "write"), section);
  assert.equal(copy.n.write, "Keep this");
  assert.equal(notesFor(fresh(sql), "write"), "");
  assert.ok(
    !JSON.stringify(selectCourses(p.config, [sql.id])).includes(section),
  );
  assert.equal(
    notesFor(revise(copy, { ...sql, title: "Updated" }), "write"),
    section,
  );
  const c = structuredClone(sql);
  c.tasks[2].id = "rewritten";
  delete copy.n.write;
  assert.throws(() => revise(copy, c), /unlink/);
});
test("validate pasted and restored links before rendering", () => {
  assert.equal(
    documentUrl(
      "https://docs.google.com/document/u/0/d/abc/edit#bookmark=id.12",
    ),
    "https://docs.google.com/document/u/0/d/abc/edit#bookmark=id.12",
  );
  for (const href of [
    "https://docs.google.com.example.com/document/d/x",
    "javascript:alert(1)",
    "https://docs.google.com/spreadsheets/d/example",
    "https://docs.google.com/document/create",
    "http://docs.google.com/document/d/abc",
  ]) {
    assert.throws(() => documentUrl(href));
    assert.throws(() =>
      restore({
        format: "studyloom-1",
        plans: [{ ...fresh(sql), docs: { "@plan": href } }],
        active: 0,
      }),
    );
  }
});
