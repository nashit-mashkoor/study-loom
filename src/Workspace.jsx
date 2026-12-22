import React, { useState } from "react";
import { calendar, capacity, day, fmt, valid, check, done } from "./engine";
import { revise } from "./store";
import { pending, rule } from "./evidence";
import DocLinks from "./DocLinks";
import Requirements from "./Requirements";
import { Landscape } from "./Auth";
import {
  Play,
  BookOpen,
  ClipboardList,
  Code2,
  CalendarDays,
  Settings2,
  ArrowUpRight,
  ChevronRight,
} from "lucide-react";
const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function Link({ url, children }) {
  return (
    <a className="outLink" href={url} target="_blank" rel="noreferrer">
      {children} <ArrowUpRight />
    </a>
  );
}
function Toggle({ p, i, change }) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        aria-label={"Active · " + p.config.title}
        checked={p.enabled}
        onChange={() =>
          change((_, d) => {
            d.plans[i].enabled = !p.enabled;
          }, false)
        }
      />
      {p.enabled ? "Active" : "Paused"}
    </label>
  );
}
export function Dashboard({ db, view, change, visit, t, add }) {
  const [range, set] = useState(7),
    active = db.plans.filter((p) => p.enabled);
  const grouped = new Map();
  for (const x of view.agenda) {
    if (!grouped.has(x.date)) grouped.set(x.date, []);
    grouped.get(x.date).push(x);
  }
  const sum = (rows) => rows.reduce((n, x) => n + x.a.minutes, 0);
  const spent = db.plans.reduce(
    (n, p, i) =>
      n +
      view.models[i].all
        .filter((a) => p.when[a.sid] === t && done(p, a.sid))
        .reduce((n, a) => n + a.minutes, 0),
    0,
  );
  return (
    <div className="workspace">
      <div>
        <section className="pad daily">
          <Landscape />
          <small>
            {fmt(t, true)} · {active.length} active{" "}
            {active.length === 1 ? "plan" : "plans"}
          </small>
          <h2>{sum(grouped.get(t) || [])} min remaining today</h2>
          <p>
            {spent} min logged ·{" "}
            {db.dailyLimit
              ? db.dailyLimit + " min shared limit"
              : "Independent plan budgets"}
          </p>
          {grouped.get(t)?.length > 0 && (
            <button
              className="light"
              onClick={() => {
                const { i, a } = grouped.get(t)[0];
                visit(i, "Dashboard", a.sid);
              }}
            >
              <Play /> Review next task
            </button>
          )}
        </section>
        {!active.length ? (
          <section className="pad">
            Turn on a plan to schedule its tasks.
          </section>
        ) : !grouped.size ? (
          <section className="pad">
            No scheduled sessions left. Review any pending completion
            requirements in your plans.
          </section>
        ) : null}
        {[...grouped].slice(0, range).map(([d, rows]) => (
          <section className="pad" key={d}>
            <div className="between">
              <h3 className="agendaDate">
                <CalendarDays />
                {d === t
                  ? "Today"
                  : days[(day(d) || 7) - 1] + " · " + fmt(d, true)}
              </h3>
              <small>{sum(rows)} min</small>
            </div>
            {rows.map(({ a, i }) => (
              <button
                className="agendaRow"
                key={i + ":" + a.sid}
                onClick={() => visit(i, "Dashboard", a.sid)}
              >
                <span className="taskKind">
                  {/lecture|video/i.test(db.plans[i].types[a.sid] || a.type) ? (
                    <Play />
                  ) : /reading/i.test(db.plans[i].types[a.sid] || a.type) ? (
                    <BookOpen />
                  ) : /project/i.test(db.plans[i].types[a.sid] || a.type) ? (
                    <Code2 />
                  ) : (
                    <ClipboardList />
                  )}
                </span>
                <span className="fill">
                  <small>
                    {db.plans[i].config.title} ·{" "}
                    {db.plans[i].config.courses.find(
                      (o) =>
                        o.id === a.course &&
                        o.title !== db.plans[i].config.title,
                    )?.title &&
                      db.plans[i].config.courses.find((o) => o.id === a.course)
                        .title + " · "}
                    {db.plans[i].types[a.sid] || a.type}
                  </small>
                  <strong>{a.title}</strong>
                </span>
                <small>{a.minutes} min</small>
                <ChevronRight />
              </button>
            ))}
          </section>
        ))}
        {grouped.size > range && (
          <button className="outline" onClick={() => set(range + 7)}>
            Show more days
          </button>
        )}
      </div>
      <div>
        <section className="pad">
          <div className="between">
            <h3>My plans</h3>
            <small>{active.length} active</small>
          </div>
          {db.plans.map((p, i) => {
            const m = view.models[i],
              r = m.outcome.plan;
            return (
              <div className="planLine" key={i}>
                <div className="between">
                  <button className="text" onClick={() => visit(i, "Overview")}>
                    {p.config.title}
                  </button>
                  <Toggle {...{ p, i, change }} />
                </div>
                <progress
                  aria-label={p.config.title + " progress"}
                  max={p.config.tasks.length}
                  value={m.outcome.completedTasks}
                />
                <small>
                  {r.done
                    ? "Complete"
                    : m.outcome.completedTasks +
                      " / " +
                      p.config.tasks.length +
                      " tasks"}{" "}
                  ·{" "}
                  {p.enabled
                    ? (p.off.includes(t) ? 0 : capacity(p, t)) + " min today"
                    : "Schedule on hold"}
                </small>
                {p.enabled && m.next && (
                  <small>
                    Next · {fmt(m.dates[m.next.sid])} · {m.next.title}
                  </small>
                )}
                <div className="between">
                  <button className="text" onClick={() => visit(i, "Overview")}>
                    Open plan <ChevronRight />
                  </button>
                  <button
                    className="text"
                    onClick={() => visit(i, "Plan settings")}
                  >
                    <Settings2 /> Configure
                  </button>
                  {p.docs?.["@plan"] && (
                    <Link url={p.docs["@plan"]}>Notes</Link>
                  )}
                </div>
                {p.enabled && <OutputLinks p={p} />}
              </div>
            );
          })}
        </section>
        <Attention {...{ db, view, visit, t }} />
        <section className="pad">
          <h3>Combined workload</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const n = e.currentTarget.elements.budget.value;
              change((_, d) => {
                d.dailyLimit = n ? +n : null;
              }, false);
            }}
          >
            <label>
              Shared daily limit in minutes
              <input
                key={db.dailyLimit}
                type="number"
                name="budget"
                min="10"
                max="1440"
                placeholder="No limit"
                defaultValue={db.dailyLimit ?? ""}
              />
            </label>
            <p>
              Leave blank to add each plan’s budget independently. With a limit,
              plans take turns and excess work moves to the next available day.
            </p>
            <button className="outline">Apply limit</button>
          </form>
        </section>
      </div>
    </div>
  );
}
function Budget({ p, change }) {
  const cal = calendar(p.config);
  const [saved, signal] = useState(false);
  const [special, set] = useState(Object.entries(cal.dates || {}));
  return (
    <section className="pad">
      <h3>Time budget</h3>
      <form
        onChange={() => signal(false)}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const ok = change((v) => {
            const weekdays = {},
              dates = {};
            for (let i = 1; i <= 7; i++)
              if (f.get("d" + i) !== "") weekdays[i] = +f.get("d" + i);
            for (const [date, m] of special) {
              check(
                valid(date) && !Object.hasOwn(dates, date) && m !== "",
                "Use distinct dates and specify minutes.",
              );
              dates[date] = +m;
            }
            const minutes = +f.get("minutes");
            const next = {
              ...v.config,
              calendar: { ...cal, minutes, weekdays, dates },
            };
            check(valid(f.get("start")), "Choose a valid start date.");
            Object.assign(v, revise(v, next), { start: f.get("start") });
          }, false);
          signal(!!ok);
        }}
      >
        <div className="two">
          <label>
            Start date
            <input name="start" type="date" required defaultValue={p.start} />
          </label>
          <label>
            Daily minutes
            <input
              type="number"
              min="10"
              max="480"
              name="minutes"
              defaultValue={cal.minutes}
              required
            />
          </label>
        </div>
        <p>
          Use blank for the usual schedule and 0 for a rest day. Enter minutes
          to override a weekday.
        </p>
        <div className="dayBudget">
          {days.map((d, j) => (
            <label key={d}>
              {d}
              <input
                type="number"
                min="0"
                max="480"
                name={"d" + (j + 1)}
                defaultValue={cal.weekdays?.[j + 1] ?? ""}
                placeholder={cal.days.includes(j + 1) ? "Base" : "Off"}
              />
            </label>
          ))}
        </div>
        <h4>Special dates</h4>
        {special.map(([d, m], i) => (
          <div className="override" key={i}>
            <input
              type="date"
              aria-label="Special date"
              required
              value={d}
              onChange={(e) =>
                set(special.map((x, j) => (j === i ? [e.target.value, m] : x)))
              }
            />
            <input
              type="number"
              aria-label="Special minutes"
              required
              min="0"
              max="480"
              value={m}
              onChange={(e) =>
                set(special.map((x, j) => (j === i ? [d, e.target.value] : x)))
              }
            />
            <button
              type="button"
              className="text"
              onClick={() => set(special.filter((_, j) => i !== j))}
            >
              Remove
            </button>
          </div>
        ))}
        <div className="buttons">
          <button
            type="button"
            className="outline"
            onClick={() => set([...special, ["", cal.minutes]])}
          >
            + Add date
          </button>
          <button className="primary">Save schedule</button>
          {saved && <small>Saved</small>}
        </div>
      </form>
    </section>
  );
}
export function Evidence({ p, scope, change }) {
  const task = !scope.startsWith("@"),
    plan = scope === "@plan",
    owner = (c) =>
      plan
        ? c
        : task
          ? c.tasks.find((a) => a.id === scope)
          : c.courses.find((o) => o.id === scope.slice(8));
  const item = owner(p.config),
    r = rule(p.config, scope),
    v = p.evidence?.[scope] || {};
  const save = (fn) =>
    change((x) => {
      x.evidence ??= {};
      const entry = (x.evidence[scope] ??= {});
      fn(entry, owner(x.config));
      if (!Object.keys(entry).length) delete x.evidence[scope];
    }, false);
  return (
    <div className="proofBox">
      <h3>{task ? "Task" : plan ? "Plan" : "Course"} completion</h3>
      {plan && (
        <label className="tick">
          <input
            type="checkbox"
            checked={!!p.config.taskProof}
            onChange={(e) => save((_, o) => (o.taskProof = e.target.checked))}
          />
          Require social proof by default for tasks
        </label>
      )}
      <label>
        Social proof
        <select
          value={item.proof === undefined ? "" : String(item.proof)}
          onChange={(e) =>
            save((_, o) => {
              if (!e.target.value) delete o.proof;
              else o.proof = e.target.value === "true";
            })
          }
        >
          <option value="">
            {task
              ? "Plan default · " +
                (p.config.taskProof ? "required" : "optional")
              : "Optional"}
          </option>
          <option value="true">Required</option>
          {task && <option value="false">Optional for this task</option>}
        </select>
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            link = f.get("link").trim(),
            criterion = f.get("criterion").trim();
          save((entry, o) => {
            if (link) entry.link = link;
            else delete entry.link;
            if (criterion !== o.criterion) delete entry.confirmed;
            if (criterion) o.criterion = criterion;
            else delete o.criterion;
          });
        }}
      >
        <label>
          Post or evidence URL {r.proof ? "(required)" : ""}
          <input
            key={v.link}
            type="url"
            name="link"
            placeholder="https://…"
            defaultValue={v.link || ""}
          />
        </label>
        <label>
          Additional completion condition
          <input
            key={item.criterion}
            name="criterion"
            maxLength="500"
            placeholder="e.g. Publish a walkthrough"
            defaultValue={item.criterion || ""}
          />
        </label>
        <div className="buttons">
          <button className="outline">Save completion settings</button>
          {v.link && <Link url={v.link}>View proof</Link>}
        </div>
      </form>
      {item.criterion && (
        <label className="tick">
          <input
            type="checkbox"
            checked={v.confirmed === item.criterion}
            onChange={(e) =>
              save((entry) => {
                if (e.target.checked) entry.confirmed = item.criterion;
                else delete entry.confirmed;
              })
            }
          />
          {item.criterion}
        </label>
      )}
      {r.proof && !v.link && (
        <small className="warn">
          Add a link to meet this requirement. Studyloom never posts for you.
        </small>
      )}
    </div>
  );
}
export function Settings({ p, db, view, change, add, open, showCourse }) {
  const [scope, set] = useState("@plan");
  const c = p.config,
    outputs = p.outputs || [];
  return (
    <div className="workspace">
      <div>
        <section className="pad">
          <div className="between">
            <h2>Plan settings</h2>
            <Toggle p={p} i={db.active} change={change} />
          </div>
          <button className="text" onClick={() => add("Update plan")}>
            Edit full plan config
          </button>
        </section>
        <Budget key={JSON.stringify(c.calendar) + p.start} {...{ p, change }} />
        <section className="pad">
          <h3>Completion settings</h3>
          <label>
            Configure
            <select value={scope} onChange={(e) => set(e.target.value)}>
              <option value="@plan">Entire plan</option>
              {c.courses.map((o) => (
                <option key={o.id} value={"@course:" + o.id}>
                  Course · {o.title}
                </option>
              ))}
              {c.tasks.map((a) => (
                <option key={a.id} value={a.id}>
                  Task · {a.label || a.type} · {a.title}
                </option>
              ))}
            </select>
          </label>
          <Evidence key={scope} {...{ p, scope, change }} />
        </section>
      </div>
      <div>
        <section className="pad">
          <h3>Output resources</h3>
          <DocLinks p={p} change={change} index />
          {outputs.map((x, i) => (
            <div className="between planLine" key={i}>
              <Link url={x.url}>{x.title}</Link>
              <button
                className="text"
                onClick={() => change((v) => v.outputs.splice(i, 1), false)}
              >
                Unlink
              </button>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget;
              const item = Object.fromEntries(new FormData(f));
              if (
                change((v) => {
                  v.outputs ??= [];
                  v.outputs.push(item);
                }, false)
              )
                f.reset();
            }}
          >
            <label>
              Resource name
              <input
                name="title"
                required
                placeholder="Repository, portfolio, certificate…"
              />
            </label>
            <label>
              Resource URL
              <input name="url" type="url" required placeholder="https://…" />
            </label>
            <button className="outline">Add output</button>
          </form>
          <h4>Social proof</h4>
          {[
            { id: "@plan", title: c.title },
            ...c.courses.map((o) => ({ ...o, id: "@course:" + o.id })),
            ...c.tasks,
          ]
            .filter((o) => p.evidence?.[o.id]?.link || rule(c, o.id).proof)
            .map((o) => (
              <div key={o.id} className="planLine">
                {p.evidence?.[o.id]?.link ? (
                  <Link url={p.evidence[o.id].link}>{o.title}</Link>
                ) : (
                  <button
                    className="text"
                    onClick={() => {
                      set(o.id);
                      document.querySelector(".proofBox")?.scrollIntoView();
                    }}
                  >
                    Pending · {o.title}
                  </button>
                )}
              </div>
            ))}
          <small>
            Links are saved with your progress. They are excluded from reusable
            configs.
          </small>
        </section>
        <Requirements
          report={view.models[db.active].outcome.plan}
          change={change}
          select={showCourse}
          open={open}
          edit={() => add("Update plan")}
        />
      </div>
    </div>
  );
}

function OutputLinks({ p }) {
  const items = [];
  for (const [key, e] of Object.entries(p.evidence || {})) {
    if (!e.link) continue;
    const name =
      key === "@plan"
        ? p.config.title
        : key.startsWith("@course:")
          ? p.config.courses.find((x) => x.id === key.slice(8))?.title
          : p.config.tasks.find((x) => x.id === key)?.title;
    items.push({ title: "Proof · " + name, url: e.link });
  }
  return (
    <>
      {p.outputs?.map((o, i) => (
        <div className="directOutput" key={i}>
          <Link url={o.url}>{o.title}</Link>
        </div>
      ))}
      {items.length ? (
        <details className="quickOutputs">
          <summary>Social proof · {items.length}</summary>
          {items.map((o, i) => (
            <Link key={i} url={o.url}>
              {o.title}
            </Link>
          ))}
        </details>
      ) : null}
    </>
  );
}
export function PlanSummary({ p, db, change, go, t }) {
  return (
    <section className="pad homeCard">
      <div className="between">
        <h3>Plan settings</h3>
        <Toggle p={p} i={db.active} change={change} />
      </div>
      <p>
        {p.enabled
          ? (p.off.includes(t) ? 0 : capacity(p, t)) + " min available today"
          : "Paused on your dashboard"}{" "}
        · From {fmt(p.start, true)}
      </p>
      <button className="outline" onClick={() => go("Plan settings")}>
        <Settings2 />
        Edit schedule & settings
      </button>
      <details className="quickBudget">
        <summary>Adjust time budget</summary>
        <Budget
          key={p.config.id + JSON.stringify(p.config.calendar) + p.start}
          p={p}
          change={change}
        />
      </details>
      <OutputLinks p={p} />
    </section>
  );
}
function Attention({ db, view, visit, t }) {
  const deadlines = [],
    checks = [];
  db.plans.forEach((p, i) => {
    if (!p.enabled) return;
    const m = view.models[i];
    for (const g of m.stats)
      if (g.open.length)
        deadlines.push({
          i,
          id: g.id,
          title: g.title,
          due: g.due,
          late: g.late,
        });
    for (const a of p.config.tasks) {
      const outstanding = pending(p, a.id);
      if (outstanding.length && (p.s[a.id] || m.dates[a.id] <= t))
        checks.push({ i, id: a.id, title: a.title, action: outstanding[0] });
    }
    for (const r of [m.outcome.plan, ...m.outcome.courses]) {
      const missing = [
        ...r.outstanding,
        ...r.checks.filter((c) => !c.done).map((c) => c.title),
      ];
      if (missing.length)
        checks.push({
          i,
          title: r.title,
          action: missing[0],
          course: r === m.outcome.plan ? null : r.id,
        });
    }
  });
  const entries = [
    ...deadlines.sort((a, b) => a.due.localeCompare(b.due)),
    ...checks,
  ];
  const [expanded, set] = useState(false);
  if (!entries.length) return null;
  return (
    <section className="pad">
      <h3>Deadlines & requirements</h3>
      {entries.slice(0, expanded ? entries.length : 4).map((x, j) => (
        <button
          key={j}
          className="agendaRow reminderRow"
          onClick={() =>
            visit(
              x.i,
              x.id ? "Dashboard" : x.course ? "Courses" : "Plan settings",
              x.id,
              x.course,
            )
          }
        >
          <span className="fill">
            <small>{db.plans[x.i].config.title}</small>
            <strong>{x.title}</strong>
            <small className={x.late || x.due < t ? "warn" : ""}>
              {x.due
                ? (x.due < t ? "Overdue · " : "Due ") + fmt(x.due, true)
                : x.action}
            </small>
          </span>
          <ChevronRight />
        </button>
      ))}
      {entries.length > 4 && (
        <button className="text" onClick={() => set(!expanded)}>
          {expanded ? "Show fewer" : "View all " + entries.length}
        </button>
      )}
    </section>
  );
}
