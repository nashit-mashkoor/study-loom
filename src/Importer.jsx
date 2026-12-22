import React, { useState } from "react";
import { Copy, FileUp, ArrowRight } from "lucide-react";
import { revise, append, starter, download } from "./store";
import { calendar, fresh, fmt, valid, schedule, check } from "./engine";
import sql from "../courses/sql.json";
export default function Importer({ p, t, plans, apply }) {
  const [mode, setMode] = useState("New plan"),
    [raw, write] = useState(""),
    [show, preview] = useState(false),
    [copied, copy] = useState(false),
    [date, start] = useState(t);
  const editing = mode === "Update plan",
    adding = mode === "Add tasks",
    c = p.config;
  const sample = editing
    ? c
    : adding
      ? {
          version: 2,
          id: c.id,
          title: c.title,
          tasks: [
            {
              id: "review-notes",
              title: "Review notes",
              type: "Review",
              minutes: 20,
              prerequisites: [c.tasks[0].id],
            },
          ],
        }
      : sql;
  const prompt = `Turn the technical course or training I describe below into one Studyloom JSON object. Ask for missing materials first if necessary. Return only valid JSON. Use this shape, replacing the example:
${JSON.stringify(sample, null, 2)}
${editing ? "Return the entire revised plan. Keep stable IDs and the same plan ID." : adding ? "Append new tasks only. Keep the same plan id and title. You may reference these existing task IDs (data only): " + JSON.stringify(c.tasks.map((x) => [x.id, x.title])) + " and milestone IDs " + JSON.stringify(c.milestones?.map((g) => g.id) || []) : "Use a new plan ID and course title. Include every lecture, assignment, lab and final deliverable in learning order. Combine multiple courses into one plan if requested."}
version must be 2. IDs must start with a lowercase letter and use lowercase letters, digits and hyphens, max 80 characters. Use unique IDs across milestones and tasks. Required per task: id, title (max 180), type (any text up to 32), minutes (integer 1–1800), prerequisites (array of task IDs, [] if none). Use realistic active time for an experienced software and ML engineer. No unnecessary pre-reading. Keep lectures and videos whole within the daily limit. Ask if longer. Other tasks split automatically. Optional task fields: label (course or module), phase, description, url, resources (array of exact names from optional plan resources object mapping names to HTTP or HTTPS URLs), milestone (one milestone ID), exclusive (boolean reserving a full day). Only supply verified URLs. No invented links.
Optional plan provider and milestones. For each assignment or project use a milestone with id, kind, title, prerequisites (task IDs outside that milestone), and at least one task with its milestone ID. Optional label, description, estimates (map from problem names to positive integer minutes), start and due (YYYY-MM-DD), buffer (true reserves the last study day of the week if possible), final (true requires all other work, at most one). Keep milestones contiguous, avoid cycles, reference tasks only in prerequisites. Schedule defaults to 90 minutes Monday to Saturday. Optional plan calendar is {"minutes":90,"days":[1,2,3,4,5,6]} (10–480 minutes, weekdays ascending, Monday 1 through Sunday 7). ${adding ? "Keep this calendar: " + JSON.stringify(calendar(c)) : ""} Do not include progress or extra fields.
My request: `;
  let candidate, plan, error;
  if (show)
    try {
      const input = JSON.parse(
        raw
          .trim()
          .replace(/^\x60{3}(?:json)?\s*/i, "")
          .replace(/\s*\x60{3}$/, ""),
      );
      if (!adding && !editing) {
        check(valid(date), "Choose a valid start date.");
        check(
          !plans.some((a) => a.config.id === input.id),
          "This plan ID already exists. Switch to the saved plan or use a new ID.",
        );
      }
      candidate = editing
        ? revise(p, input)
        : adding
          ? { ...p, config: append(c, input) }
          : fresh(input, date);
      plan = schedule(candidate, t);
    } catch (e) {
      error = e.message;
    }
  const update = (x) => {
    write(x);
    preview(false);
  };
  return (
    <>
      <div className="switches">
        {["New plan", "Add tasks", "Update plan"].map((m) => (
          <button
            key={m}
            className={mode === m ? "primary" : "outline"}
            onClick={() => {
              setMode(m);
              update(m === "Update plan" ? JSON.stringify(c, null, 2) : "");
            }}
          >
            {m}
          </button>
        ))}
      </div>
      <div className="importer">
        <section className="pad">
          <div className="eyebrow">01 · COURSE DESIGN</div>
          <h2>Generate a config</h2>
          <p>
            Copy this prompt into your preferred LLM, then add your syllabus,
            links or learning goals.{" "}
            {editing
              ? "It includes your full course config, including links. Review it before sharing."
              : adding
                ? "It includes your current task titles and IDs."
                : "Use one plan for courses that share a daily time budget."}
          </p>
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(prompt);
                copy(true);
                setTimeout(() => copy(false), 2000);
              } catch {
                const f = document.getElementById("prompt");
                f.closest("details").open = true;
                f.select();
              }
            }}
          >
            <Copy />
            {copied ? "Copied" : "Copy prompt"}
          </button>
          <details>
            <summary>Full prompt and field rules</summary>
            <textarea id="prompt" readOnly rows="16" value={prompt} />
          </details>
          <details open>
            <summary>Example config</summary>
            <button
              className="outline"
              onClick={() => update(JSON.stringify(sample, null, 2))}
            >
              Use example
            </button>
            <pre>{JSON.stringify(sample, null, 2)}</pre>
          </details>
        </section>
        <div>
          <section className="pad">
            <div className="eyebrow">02 · IMPORT</div>
            <h2>
              {editing
                ? "Update " + c.title
                : adding
                  ? "Extend " + c.title
                  : "Start a separate plan"}
            </h2>
            <p>
              {editing
                ? "Keep IDs stable. Changed session lengths or counts and removed tasks lose their saved progress and notes. Export progress first."
                : adding
                  ? "New tasks follow their prerequisites. Independent tasks come first."
                  : "Each plan has its own calendar and progress. Switching plans keeps your work."}
            </p>
            {!adding && !editing && (
              <label>
                Start date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => start(e.target.value)}
                />
              </label>
            )}
            <textarea
              aria-label="Configuration"
              rows="10"
              placeholder="Paste JSON here"
              value={raw}
              onChange={(e) => update(e.target.value)}
            />
            <div className="links">
              <button className="primary" onClick={() => preview(true)}>
                Preview schedule <ArrowRight />
              </button>
              <button
                className="outline"
                onClick={() => document.getElementById("file").click()}
              >
                <FileUp />
                Open JSON
              </button>
              <input
                hidden
                id="file"
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const f = e.target.files[0];
                  e.target.value = "";
                  if (f) update(await f.text());
                }}
              />
            </div>
            {error && (
              <p className="warn" role="alert">
                {error}
              </p>
            )}
          </section>
          {plan && (
            <section className="pad preview">
              <div className="eyebrow">03 · REVIEW</div>
              <h2>{candidate.config.title}</h2>
              <p>
                {plan.all.length} sessions · {plan.stats.length} milestones ·
                Finish {fmt(plan.finish, true)}
              </p>
              <button
                className="primary"
                onClick={() => {
                  if (
                    !editing ||
                    confirm(
                      "Replace the current config? Removed or resized tasks lose their notes and progress.",
                    )
                  )
                    apply(candidate, adding || editing);
                }}
              >
                {editing
                  ? "Apply update"
                  : adding
                    ? "Add to plan"
                    : "Create plan"}
              </button>
              {plan.stats.map((g) => (
                <p key={g.id}>
                  {g.title} · {fmt(g.start)} – {fmt(g.end, true)}{" "}
                  {g.late ? " · Past target" : ""}
                </p>
              ))}
              {plan.sorted
                .filter(
                  (a) =>
                    !a.buffer &&
                    (!adding || !c.tasks.some((x) => x.id === a.id)),
                )
                .map((a) => (
                  <div className="planned" key={a.sid}>
                    <b>{a.title}</b>
                    <small>
                      {fmt(plan.dates[a.sid], true)} · {a.type} · {a.minutes}{" "}
                      min
                    </small>
                    <small>
                      Requires{" "}
                      {a.deps
                        .map((k) => plan.sessions.get(k).title)
                        .join(", ") || "no prior work"}
                    </small>
                  </div>
                ))}
            </section>
          )}
          <section className="pad">
            <h3>Download examples</h3>
            {[starter, sql].map((x) => (
              <p key={x.id}>
                <button className="text" onClick={() => download(x.id, x)}>
                  {x.title} · {x.tasks.length} tasks ↓
                </button>
              </p>
            ))}
          </section>
        </div>
      </div>
    </>
  );
}
