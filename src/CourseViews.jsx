import { Evidence } from "./Workspace";
import Requirements from "./Requirements";
import DocLinks from "./DocLinks";
import React, { useState } from "react";
import {
  Plus,
  Layers,
  ChevronRight,
  ArrowRight,
  BookOpen,
  GraduationCap,
  Download,
  Check,
} from "lucide-react";
import {
  selectCourses,
  withCourses,
  combine,
  attach,
  summarize,
} from "./courses";
import { calendar, check, fresh, schedule, fmt, valid } from "./engine";
import { starter, download } from "./store";
import sql from "../courses/sql.json";
const duration = (m) =>
  [
    Math.floor(m / 60) ? Math.floor(m / 60) + "h" : "",
    m % 60 ? (m % 60) + "m" : "",
  ]
    .filter(Boolean)
    .join(" ") || "0m";
export function Shelf({ courses, add, select }) {
  return (
    <section className="pad shelf">
      <div className="between">
        <h3>Courses</h3>
        <button className="text" onClick={add}>
          <Plus />
          Add course
        </button>
      </div>
      {courses.map((x) => (
        <button className="shelfRow" key={x.id} onClick={() => select(x.id)}>
          <span className="courseIcon">
            <BookOpen />
          </span>
          <span className="fill">
            <strong>{x.title}</strong>
            <small>
              {x.completed} of {x.tasks.length} sessions{" "}
              {x.partial ? "· selection" : ""}{" "}
              {x.result?.done ? "· complete" : ""}
            </small>
            <progress value={x.completed} max={x.tasks.length} />
          </span>
          <ChevronRight />
        </button>
      ))}
    </section>
  );
}
export function Courses({
  p,
  plan,
  courses,
  change,
  row,
  card,
  links,
  add,
  selected,
  select,
  open,
}) {
  const item = courses.find((x) => x.id === selected);
  const [section, tab] = useState("Sessions");
  if (item) {
    const list = plan.sorted.filter((a) => (a.course || "") === item.id);
    return (
      <>
        <div className="between courseNav">
          <button className="text" onClick={() => select(null)}>
            ← All courses
          </button>
          {item.id && (
            <button
              className="outline"
              onClick={() =>
                download(item.id, selectCourses(p.config, [item.id]))
              }
            >
              <Download />
              Export course
            </button>
          )}
        </div>
        <section className="pad courseHero">
          <div>
            <small>{item.provider}</small>
            <h2>{item.title}</h2>
            <p>
              {item.completed}/{item.tasks.length} sessions ·{" "}
              {duration(item.minutes)} · {fmt(item.start)} –{" "}
              {fmt(item.end, true)}
            </p>
          </div>
          {item.next && (
            <button className="primary" onClick={() => open(item.next.sid)}>
              Next session <ArrowRight />
            </button>
          )}
        </section>
        <DocLinks key={item.id} p={p} course={item.id} change={change} />
        {item.id && (
          <details className="pad">
            <summary>Course completion & social proof</summary>
            <Evidence
              key={item.id}
              p={p}
              change={change}
              scope={"@course:" + item.id}
            />
          </details>
        )}
        {item.result && (
          <Requirements
            report={item.result}
            change={change}
            open={open}
            edit={() => add("Update plan")}
          />
        )}
        <div className="switches">
          {["Sessions", "Milestones", "Links"].map((k) => (
            <button
              className={section === k ? "primary" : "outline"}
              key={k}
              onClick={() => tab(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <section className={section === "Sessions" ? "" : "pad"}>
          {section === "Sessions" ? (
            list.map(row)
          ) : section === "Milestones" ? (
            item.groups.length ? (
              item.groups.map(card)
            ) : (
              <p>No milestones for this course.</p>
            )
          ) : list.some((a) => a.url || a.resources?.length) ? (
            links(list)
          ) : (
            <p>No linked materials.</p>
          )}
        </section>
      </>
    );
  }
  return (
    <>
      <div className="between courseNav">
        <p>
          {p.config.courses.length}{" "}
          {p.config.courses.length === 1 ? "course" : "courses"} · One shared
          calendar · {calendar(p.config).minutes} minutes per study day
        </p>
        <div className="buttons">
          <button className="outline" onClick={() => add("Build plan")}>
            <Layers />
            New plan
          </button>
          <button className="primary" onClick={() => add("Add course")}>
            <Plus />
            Add course
          </button>
        </div>
      </div>
      <div className="courseGrid">
        {courses.map((x) => (
          <section className="pad courseCard" key={x.id}>
            <div className="between">
              <span className="courseIcon">
                <GraduationCap />
              </span>
              <small>
                {fmt(x.start)} – {fmt(x.end, true)}
              </small>
            </div>
            <p className="eyebrow">{x.provider || "Course"}</p>
            <h2>{x.title}</h2>
            {x.result && (
              <small>
                {x.partial ? "Selection" : "Course"} ·{" "}
                {x.result.done
                  ? "Complete"
                  : x.result.count + " / " + x.result.total + " requirements"}
              </small>
            )}
            <div className="links">
              {[
                ...new Set([
                  ...x.tasks.map((a) => p.types[a.sid] || a.type),
                  ...x.groups.map((g) => g.kind),
                ]),
              ].map((k) => (
                <span className="chip" key={k}>
                  {k}
                </span>
              ))}
            </div>
            <p>
              {duration(x.minutes)} · {x.groups.length} milestones
            </p>
            <div className="meter">
              <div className="between">
                <small>
                  {x.completed} / {x.tasks.length} sessions
                </small>
                <b>{Math.round((x.completed * 100) / x.tasks.length)}%</b>
              </div>
              <progress max={x.tasks.length} value={x.completed} />
            </div>
            <button className="library" onClick={() => select(x.id)}>
              View {x.title}
              <ChevronRight />
            </button>
          </section>
        ))}
      </div>
    </>
  );
}
export function Summary({ candidate, plan, baseline }) {
  const list = summarize(candidate, plan);
  return (
    <div className="planSummary">
      <h3>{candidate.config.title}</h3>
      <p>
        {plan.all.length} sessions · {plan.stats.length} milestones ·{" "}
        {duration(plan.all.reduce((n, a) => n + a.minutes, 0))}
      </p>
      <p>
        Finish {baseline && fmt(baseline.finish, true) + " → "}
        <b>{fmt(plan.finish, true)}</b>
      </p>
      {list.map((x) => (
        <div className="between previewRow" key={x.id}>
          <strong>
            {x.title}
            {x.partial ? " · selection" : ""}
          </strong>
          <small>
            {x.tasks.length} sessions · {duration(x.minutes)}
          </small>
        </div>
      ))}
      <p>
        {plan.outcome.plan.children.length} required courses or selections ·{" "}
        {plan.outcome.plan.work.length} direct task requirements ·{" "}
        {plan.outcome.plan.checks.length} plan checks
      </p>
      <details>
        <summary>Study order · {candidate.config.tasks.length} tasks</summary>
        <ol>
          {plan.all
            .filter((a) => a.id === a.sid)
            .map((a) => (
              <li key={a.id}>{a.title}</li>
            ))}
        </ol>
      </details>
      {plan.stats.map((g) => (
        <p key={g.id}>
          <b>{g.kind}</b> · {g.title}
          <br />
          {fmt(g.start)} – {fmt(g.end, true)}{" "}
          {g.late && <span className="warn">Past target {fmt(g.due)}</span>}
        </p>
      ))}
    </div>
  );
}
export function Builder({ p, t, plans, apply, adding, importJSON }) {
  const [choices, set] = useState([]),
    [title, name] = useState(""),
    [date, start] = useState(t),
    [minutes, budget] = useState(calendar(p.config).minutes),
    [days, week] = useState(calendar(p.config).days),
    [position, place] = useState("end"),
    [grouped, group] = useState(false),
    [shared, include] = useState({});
  const c = p.config;
  const sources = plans.map((x) => withCourses(x.config));
  for (const builtin of [starter, sql])
    if (!sources.some((s) => s.id === builtin.id))
      sources.push(withCourses(builtin));
  const available = sources
    .map((s, i) => ({
      s,
      i,
      options: s.courses.filter(
        (o) => !adding || !c.courses.some((a) => a.id === o.id),
      ),
    }))
    .filter((x) => x.options.length);
  let candidate, plan, error;
  const slug =
    title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 68) || "plan";
  const base = /^[a-z]/.test(slug) ? slug : "plan-" + slug;
  let id = base,
    n = 1;
  while (plans.some((p) => p.config.id === id)) id = base + "-" + ++n;
  if (choices.length)
    try {
      const parts = [...new Set(choices.map((x) => x.i))].map((i) =>
        selectCourses(
          sources[i],
          choices.filter((x) => x.i === i).map((x) => x.id),
          shared[i],
          Object.fromEntries(
            choices
              .filter((x) => x.i === i && x.picks)
              .map((x) => [x.id, x.picks]),
          ),
        ),
      );
      const meta = adding
        ? { id: "selection", title: "Selection", calendar: calendar(c) }
        : {
            id,
            title: title.trim() || "Untitled plan",
            calendar: { minutes: +minutes, days },
          };
      const part = combine(parts, meta);
      if (grouped) {
        const priority = new Map(choices.map((x, j) => [x.id, j]));
        part.tasks = [...part.tasks].sort(
          (a, b) =>
            (priority.get(a.course) ?? choices.length) -
            (priority.get(b.course) ?? choices.length),
        );
      }
      check(adding || valid(date), "Choose a start date.");
      candidate = adding
        ? { ...p, config: attach(c, part, position) }
        : fresh(part, date);
      plan = schedule(candidate, t);
    } catch (e) {
      error = e.message;
    }
  return (
    <div className="importer">
      <section className="pad">
        <div className="eyebrow">
          {adding ? "ADD TO " + c.title : "NEW PLAN"}
        </div>
        <h2>{adding ? "Add courses" : "Build a study plan"}</h2>
        {!adding && (
          <>
            <label>
              Plan name
              <input
                value={title}
                placeholder="e.g. Applied AI engineering"
                onChange={(e) => name(e.target.value)}
                maxLength={150}
              />
            </label>
            <div className="two">
              <label>
                Start date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => start(e.target.value)}
                />
              </label>
              <label>
                Minutes per day
                <input
                  type="number"
                  min="10"
                  max="480"
                  value={minutes}
                  onChange={(e) => budget(e.target.value)}
                />
              </label>
            </div>
            <div className="days">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
                <button
                  key={d}
                  aria-pressed={days.includes(i + 1)}
                  onClick={() =>
                    week(
                      days.includes(i + 1)
                        ? days.filter((n) => n !== i + 1)
                        : [...days, i + 1].sort(),
                    )
                  }
                >
                  {d}
                </button>
              ))}
            </div>
          </>
        )}
        <p>
          Select a course, then choose individual tasks if needed. Tasks from
          the same source keep their sequence. Prerequisites are included
          automatically. Use the preview to verify the final study order.
        </p>
        {available.map(({ s, i, options }) => (
          <div key={i} className="sourceGroup">
            <small>From {s.title}</small>
            {options.map((o) => {
              const index = choices.findIndex(
                (v) => v.id === o.id && v.i === i,
              );
              return (
                <div key={o.id}>
                  <label className="choice">
                    <input
                      type="checkbox"
                      checked={index !== -1}
                      onChange={(e) =>
                        set(
                          e.target.checked
                            ? [...choices, { id: o.id, i }]
                            : choices.filter((_, j) => j !== index),
                        )
                      }
                    />
                    <span className="fill">
                      <strong>{o.title}</strong>
                      <small>
                        {s.tasks.filter((a) => a.course === o.id).length} tasks
                        · {o.provider || "Self-paced"}
                      </small>
                    </span>
                    {index !== -1 && <Check />}
                  </label>
                  {index !== -1 && (
                    <details className="taskPick">
                      <summary>
                        {choices[index].picks
                          ? choices[index].picks.length + " tasks selected"
                          : "Choose individual tasks"}
                      </summary>
                      <div className="buttons">
                        {[
                          ["Full course", undefined],
                          ["Clear selection", []],
                        ].map(([label, picks]) => (
                          <button
                            key={label}
                            className="text"
                            onClick={() =>
                              set(
                                choices.map((x, j) =>
                                  j === index ? { ...x, picks } : x,
                                ),
                              )
                            }
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {s.tasks
                        .filter((a) => a.course === o.id)
                        .map((a) => (
                          <label key={a.id}>
                            <input
                              type="checkbox"
                              checked={
                                !choices[index].picks ||
                                choices[index].picks.includes(a.id)
                              }
                              onChange={(e) => {
                                const all = s.tasks
                                  .filter((t) => t.course === o.id)
                                  .map((t) => t.id);
                                const prev = choices[index].picks || all;
                                const picks = e.target.checked
                                  ? [...prev, a.id]
                                  : prev.filter((id) => id !== a.id);
                                set(
                                  choices.map((x, j) =>
                                    j === index
                                      ? {
                                          ...x,
                                          picks:
                                            picks.length === all.length
                                              ? undefined
                                              : picks,
                                        }
                                      : x,
                                  ),
                                );
                              }}
                            />
                            <span>
                              {a.title}
                              <small>
                                {a.type} · {a.minutes} min
                              </small>
                            </span>
                          </label>
                        ))}
                    </details>
                  )}
                </div>
              );
            })}
            {s.tasks.some((a) => !a.course) &&
              choices.some((x) => x.i === i) && (
                <label className="choice">
                  <input
                    type="checkbox"
                    checked={!!shared[i]}
                    onChange={(e) =>
                      include({ ...shared, [i]: e.target.checked })
                    }
                  />
                  Include shared coursework and any joint project
                </label>
              )}
          </div>
        ))}
        <button className="outline" onClick={importJSON}>
          Import {adding ? "a course" : "a plan"} from JSON <ArrowRight />
        </button>
      </section>
      <div>
        <section className="pad preview">
          <div className="eyebrow">SCHEDULE PREVIEW</div>
          {adding && (
            <label>
              Place new courses
              <select value={position} onChange={(e) => place(e.target.value)}>
                <option value="end">
                  After current courses, before the final project
                </option>
                <option value="first">First</option>
                {c.courses.map((o) => (
                  <option key={o.id} value={o.id}>
                    Before {o.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {choices.length > 1 && (
            <label>
              Study order
              <select
                value={grouped ? "grouped" : "source"}
                onChange={(e) => group(e.target.value === "grouped")}
              >
                <option value="source">Keep source sequence</option>
                <option value="grouped">
                  Group by course in selection order
                </option>
              </select>
              <small>
                {choices
                  .map(
                    (x) =>
                      sources[x.i].courses.find((o) => o.id === x.id).title,
                  )
                  .join(" → ")}
                . Prerequisites always take priority.
              </small>
            </label>
          )}
          {error ? (
            <p role="alert" className="warn">
              {error}
            </p>
          ) : plan ? (
            <>
              <Summary
                candidate={candidate}
                plan={plan}
                baseline={adding ? schedule(p, t) : null}
              />
              <button
                className="primary"
                disabled={!adding && !title.trim()}
                onClick={() => apply(candidate, adding)}
              >
                {adding ? "Add to plan" : "Create plan"}
                <ArrowRight />
              </button>
            </>
          ) : (
            <p>Select a course to see dates, total work and milestones.</p>
          )}
          <p>
            <small>
              Courses are copied without personal notes or completion history.
              Existing progress stays in its original plan.
            </small>
          </p>
        </section>
      </div>
    </div>
  );
}
