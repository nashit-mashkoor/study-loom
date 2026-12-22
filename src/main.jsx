import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  LockKeyhole,
  ListChecks,
  Layers,
  ArrowUpRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Play,
  Clock,
  BookOpen,
  ArrowRight,
  ClipboardList,
  X,
  Settings2,
  Undo2,
  Download,
  Upload,
  NotebookPen,
  Code2,
  CalendarCheck,
  History,
  Search,
  SlidersHorizontal,
  ExternalLink,
  Flag,
  GraduationCap,
} from "lucide-react";
import {
  allowed,
  calendar,
  fresh,
  schedule,
  mark,
  missing,
  done,
  fmt,
  dt,
  day,
  monday,
  today,
  plus,
  check,
  url,
  valid,
} from "./engine";
import { initial, download, restore, KEY, starter } from "./store";
import Importer from "./Importer";
import "./style.css";
const range = (n) => Array.from({ length: n }, (_, i) => i);
function Scene() {
  return (
    <svg
      className="scene"
      viewBox="0 0 540 260"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sun" x2="0" y2="1">
          <stop stopColor="#ffdfaf" />
          <stop offset="1" stopColor="#ffa09c" />
        </linearGradient>
        <linearGradient id="fade">
          <stop stopColor="#1d1c43" />
          <stop offset="1" stopColor="#1d1c43" stopOpacity="0" />
        </linearGradient>
      </defs>
      {range(48).map((i) => (
        <circle
          key={i}
          fill="#fff"
          opacity={0.25 + (i % 4) * 0.15}
          cx={(i * 97) % 530}
          cy={(i * i * 11) % 148}
          r={(i % 3) * 0.38 + 0.4}
        />
      ))}
      <circle cx="388" cy="112" r="68" fill="url(#sun)" />
      {range(3).map((i) => (
        <circle
          key={i}
          cx="388"
          cy="112"
          r={80 + i * 17}
          fill="none"
          stroke="#ffe5de"
          opacity=".15"
        />
      ))}
      {["#7267cc", "#454198", "#302c72", "#191b4b"].map((color, j) => {
        const points = range(109).map((i) => {
          let x = i * 5;
          return [
            x,
            142 +
              j * 31 +
              Math.sin(x / 72 + j * 1.8) * 33 +
              Math.cos(x / 29 + j * 3) * 12 -
              0.06 * x,
          ];
        });
        return (
          <g key={color}>
            <polygon
              fill={color}
              points={points.join(" ") + " 540,300 0,300"}
            />
            {range(24).map((b) => (
              <polyline
                key={b}
                points={points
                  .map(([x, y]) => [x, y + b * (4.8 + 1.3 * Math.sin(x / 65))])
                  .join(" ")}
                fill="none"
                stroke="#c0bfff"
                opacity={j === 3 ? 0.32 : 0.46}
                strokeWidth=".8"
              />
            ))}
          </g>
        );
      })}
      <rect width="335" height="260" fill="url(#fade)" />
    </svg>
  );
}
function Dialog({ children, onClose }) {
  const ref = useRef();
  useEffect(() => {
    const e = ref.current;
    e.showModal();
    return () => e.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="inside">
        <button className="close icon" aria-label="Close" onClick={onClose}>
          <X />
        </button>
        {children}
      </div>
    </dialog>
  );
}
function TypeEditor({ value, original, onChange }) {
  const [draft, edit] = useState(value);
  return (
    <div className="typeEdit">
      <label>
        Task type
        <input
          list="activityTypes"
          value={draft}
          maxLength={32}
          placeholder="Choose or enter a type"
          onFocus={(e) => e.target.select()}
          onChange={(e) => edit(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="outline"
        disabled={!draft.trim() || draft.trim() === value}
        onClick={() => onChange(draft.trim())}
      >
        Save type
      </button>
      {value !== original && (
        <button
          className="text"
          onClick={() => {
            edit(original);
            onChange(original);
          }}
        >
          Reset
        </button>
      )}
    </div>
  );
}
function Link({ name, href }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {name}
      <ArrowUpRight />
    </a>
  );
}
import Requirements from "./Requirements";
import { Shelf, Courses } from "./CourseViews";
import { summarize, withCourses } from "./courses";
import { Dashboard, Settings, Evidence } from "./Workspace";
import { normalize, portfolio } from "./portfolio";
import { rule as evidenceRule, validateEvidence } from "./evidence";
import { studyDays } from "./engine";
import { address, destination, tabs } from "./navigation";
import { PlanSummary } from "./Workspace";
import DocLinks from "./DocLinks";
import { Account } from "./Cloud";
function App({ cloud }) {
  const [stored, set] = useState(() => cloud?.db || initial()),
    library = React.useMemo(() => normalize(stored), [stored]),
    [route, nav] = useState(() => destination(library, window.location.hash)),
    page = route.page,
    db = React.useMemo(
      () => ({
        ...library,
        active: library.plans[route.index] ? route.index : library.active,
      }),
      [library, route.index],
    ),
    [modal, open] = useState(null),
    [undo, remember] = useState(null),
    [week, move] = useState(null),
    [t, tick] = useState(today),
    [q, search] = useState(""),
    [filter, choose] = useState(""),
    [saved, signal] = useState(true);
  const [selected, select] = useState(null),
    [initialMode, mode] = useState("Build plan"),
    [courseFilter, filterCourse] = useState("*");
  const raw = db.plans[db.active],
    c = React.useMemo(() => withCourses(raw.config), [raw.config]),
    p = React.useMemo(() => ({ ...raw, config: c }), [raw, c]),
    view = React.useMemo(() => portfolio(db, t), [db, t]),
    plan = view.models[db.active],
    { all, stats, dates, sorted, next, finish, completed, sessions } = plan;
  const courseList = summarize(p, plan),
    courseName = (x) =>
      c.courses.find((o) => o.id === x.course)?.title || "Shared coursework";
  function add(m) {
    go("Add");
    mode(m);
  }
  function showCourse(id) {
    go("Courses");
    select(id);
  }
  const cal = { ...calendar(c), days: studyDays(c) },
    weekLabel =
      cal.days.join() === "1,2,3,4,5,6"
        ? "Mon – Sat"
        : cal.days
            .map((x) => ["", "Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"][x])
            .join(" ");
  let past = t;
  while (!allowed(p, past)) past = plus(past, -1);
  const w = week || monday(dates[next?.sid] || finish || t),
    weeks = [
      ...new Set([w, ...sorted.map((a) => monday(dates[a.sid]))]),
    ].sort(),
    upcoming = stats.filter((g) => g.open.length),
    weekly = sorted.filter(
      (a) => dates[a.sid] >= w && dates[a.sid] <= plus(w, 6),
    );
  const type = (a) => p.types[a.sid] || a.type,
    types = [
      ...new Set([
        ...all.map(type),
        "Lecture",
        "Reading",
        "Coding",
        "Writing",
        "Review",
        "Experiment",
      ]),
    ].sort();
  const a = sessions.get(modal),
    g = stats.find((x) => x.id === modal);
  useEffect(() => {
    const f = () => tick(today());
    let timer = setInterval(f, 30000);
    window.addEventListener("focus", f);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", f);
    };
  }, []);
  function save(d) {
    set(d);
    if (cloud) {
      cloud.save(d);
      return;
    }
    try {
      localStorage.setItem(KEY, JSON.stringify(d));
      signal(true);
    } catch {
      signal(false);
    }
  }
  function change(fn, close = true, track = true) {
    try {
      const d = structuredClone(db);
      if (!d.plans[d.active].config.courses)
        d.plans[d.active].config = structuredClone(c);
      fn(d.plans[d.active], d);
      for (const v of d.plans) validateEvidence(v);
      if (track) portfolio(d, t);
      if (track) remember(db);
      else remember(null);
      save(d);
      if (close) {
        open(null);
        move(null);
      }
      return true;
    } catch (e) {
      alert(e.message);
    }
  }
  function visit(i, page, sid, course) {
    if (page === "Dashboard" && sid) nav({ index: i, page });
    else go(page, i);
    if (sid) open(sid);
    if (course) select(course);
  }
  function go(page, index = db.active, target = db) {
    const hash = address(target.plans[index].config.id, page);
    if (window.location.hash !== hash) window.history.pushState(null, "", hash);
    display({ index, page });
  }
  useEffect(() => {
    function follow() {
      display(destination(library, window.location.hash));
    }
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, [library]);
  useEffect(() => {
    document.title =
      (page === "Dashboard" ? "Dashboard" : c.title + " · " + page) +
      " | Studyloom";
  }, [page, c.title]);
  function display(nextRoute) {
    nav(nextRoute);
    select(null);
    filterCourse("*");
    mode("Build plan");
    open(null);
    move(null);
    choose("");
    search("");
    window.scrollTo(0, 0);
  }
  function row(x) {
    const k = x.sid,
      locked = missing(p, x).length > 0,
      ok = done(p, k),
      Icon = ok
        ? Check
        : locked
          ? LockKeyhole
          : type(x) === "Lecture"
            ? Play
            : type(x) === "Coding"
              ? Code2
              : BookOpen;
    return (
      <button
        className={"session " + (ok ? "complete " : next === x ? "next" : "")}
        key={k}
        onClick={() => open(k)}
      >
        <span className="day">
          {dt(dates[k]).toLocaleDateString("en-GB", { weekday: "short" })}
          <strong>{dt(dates[k]).getDate()}</strong>
        </span>
        <span className="glyph">
          <Icon />
        </span>
        <span className="fill">
          <strong>{x.title}</strong>
          <small>
            {[
              fmt(dates[k]),
              courseName(x),
              x.label,
              x.phase,
              type(x),
              x.minutes + " min",
              p.docs?.[x.id] ? "Task doc" : "",
              locked && !ok ? "Locked" : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </span>
        <em>
          {p.s[k] && p.s[k] !== "Not started"
            ? p.s[k]
            : next === x
              ? "Up next"
              : ""}
        </em>
        <ChevronRight />
      </button>
    );
  }
  function gate(x) {
    if (!x.deps.length) return null;
    const req = missing(p, x);
    return (
      <section className={"gate " + (!req.length ? "ready" : "")}>
        <h3>
          {req.length ? <LockKeyhole /> : <CheckCircle2 />}
          {req.length ? "Locked" : "Unlocked"} · {x.deps.length - req.length}/
          {x.deps.length} prerequisites
        </h3>
        {!!req.length && (
          <button className="primary" onClick={() => open(req[0])}>
            Open {sessions.get(req[0]).title}
            <ArrowRight />
          </button>
        )}
        <details>
          <summary>All prerequisites</summary>
          {x.deps.map((k) => row(sessions.get(k)))}
        </details>
      </section>
    );
  }
  function card(g) {
    const pending = missing(p, g).length;
    return (
      <div key={g.id} className="assignment">
        <button className="assignHead" onClick={() => open(g.id)}>
          <span className="fill">
            <small>
              {courseName(g)} · {g.label || g.kind} ·{" "}
              {g.items.length - g.open.length}/{g.items.length} sessions
            </small>
            <strong>{g.title}</strong>
          </span>
          <ChevronRight />
        </button>
        <div className="dates">
          Start <b>{fmt(g.start)}</b> · Finish <b>{fmt(g.end)}</b> · Due{" "}
          <b>{fmt(g.due)}</b>
        </div>
        <button
          className={"gateMini " + (!pending ? "ready" : "")}
          onClick={() => open(g.id)}
        >
          {pending ? <LockKeyhole /> : <CheckCircle2 />}
          {!g.open.length ? "Complete" : pending ? "Locked" : "Ready"} ·{" "}
          {g.deps.length - pending}/{g.deps.length} prerequisites{" "}
          <ChevronRight />
        </button>
        {g.late && <p className="warn">Projected past target</p>}
      </div>
    );
  }
  function links(items) {
    const refs = [...new Set(items.flatMap((x) => x.resources || []))],
      urls = [...new Set(items.map((x) => x.url).filter(Boolean))];
    return (
      <div className="links">
        {refs.map((n) => (
          <Link key={n} name={n} href={c.resources[n]} />
        ))}
        {urls.map((u) => (
          <Link
            key={u}
            name={
              urls.length > 1
                ? items.find((x) => x.url === u)?.title
                : "Open resource"
            }
            href={u}
          />
        ))}
      </div>
    );
  }
  const catalog = sorted.filter(
    (x) =>
      (page !== "History" || done(p, x.sid)) &&
      (courseFilter === "*" || (x.course || "") === courseFilter) &&
      (!filter || type(x) === filter) &&
      [
        courseName(x),
        x.title,
        x.label,
        x.phase,
        x.id,
        x.description,
        p.n[x.sid],
        type(x),
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <header>
        <div className="wrap top">
          <button className="logo" onClick={() => go("Dashboard")}>
            <span>
              <Layers />
            </span>
            Studyloom
          </button>
          <nav aria-label="Workspace">
            <button
              className={page === "Dashboard" ? "selected" : ""}
              onClick={() => go("Dashboard")}
            >
              Dashboard
            </button>
            <button
              className={page !== "Dashboard" ? "selected" : ""}
              onClick={() => go("Overview")}
            >
              {page === "Dashboard" ? "Overview" : "Plan home"}
            </button>
            <button onClick={() => add("Build plan")}>Add</button>
          </nav>
          <div className="tools">
            {undo && (
              <button
                className="icon"
                aria-label="Undo last change"
                onClick={() => {
                  save(undo);
                  remember(null);
                  go("Dashboard", undo.active, undo);
                }}
              >
                <Undo2 />
              </button>
            )}
            <select
              aria-label="Switch plan"
              value={db.active}
              onChange={(e) => {
                if (e.target.value === "new") return go("Add");
                visit(+e.target.value, "Overview");
              }}
            >
              {db.plans.map((v, i) => (
                <option key={i} value={i}>
                  {v.config.title}
                </option>
              ))}
              <option value="new">+ New plan</option>
            </select>
            <button
              aria-label="Settings"
              className="icon"
              onClick={() => go("Plan settings")}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {cloud?.banner}
        {!saved && (
          <p className="warn">
            Storage unavailable. Export a backup before leaving.
          </p>
        )}
        <div className="pageTitle homeHeading">
          <div>
            <div className="eyebrow">
              {page === "Dashboard"
                ? "Personal workspace"
                : c.provider || "Study plan"}
            </div>
            <h1>
              {page === "Dashboard"
                ? "Dashboard"
                : page === "Add"
                  ? "Plan builder"
                  : c.title}
            </h1>
          </div>
          {page === "Dashboard" ? (
            <button className="primary" onClick={() => add("Build plan")}>
              + New plan
            </button>
          ) : (
            <span className="planStatus">
              {p.enabled ? "Active" : "Paused"} · {cal.minutes} min base
            </span>
          )}
        </div>
        {page !== "Dashboard" && (
          <nav className="planTabs" aria-label="Plan sections">
            {tabs.map((x) => (
              <button
                key={x}
                className={page === x ? "selected" : ""}
                aria-current={page === x ? "page" : undefined}
                onClick={() => go(x)}
              >
                {x === "Add" ? "Add content" : x}
              </button>
            ))}
          </nav>
        )}
        {page === "Dashboard" && (
          <Dashboard {...{ db, view, change, visit, t, add }} />
        )}
        {page === "Plan settings" && (
          <Settings
            key={db.active}
            {...{ p, db, view, change, add, open, showCourse }}
          />
        )}
        {page === "Add" && (
          <Importer
            key={db.active + "-" + initialMode}
            initialMode={initialMode}
            p={p}
            plans={db.plans}
            t={t}
            apply={(candidate, adding) => {
              if (adding) download("studyloom-before-change-backup", stored);
              const applied = change((v, d) => {
                if (adding) d.plans[d.active] = candidate;
                else
                  d.active = d.plans.push({ ...candidate, enabled: true }) - 1;
              });
              if (applied)
                go(
                  "Overview",
                  adding ? db.active : db.plans.length,
                  adding ? db : { plans: [...db.plans, candidate] },
                );
            }}
          />
        )}
        {page === "Courses" && (
          <Courses
            {...{
              p,
              plan,
              courses: courseList,
              change,
              row,
              card,
              links,
              add,
              selected,
              select,
              open,
            }}
          />
        )}
        {page === "Overview" && (
          <div className="grid">
            <div className="left">
              <div className="hero">
                <Scene />
                <div className="heroBody">
                  <div className="eyebrow">
                    <i />
                    {plan.outcome.plan.done
                      ? "PLAN COMPLETE"
                      : !next
                        ? "REQUIREMENTS PENDING"
                        : dates[next.sid] === t
                          ? "TODAY’S SESSION"
                          : "NEXT SESSION · " + fmt(dates[next.sid], true)}
                  </div>
                  <h2>
                    {next?.title ||
                      (plan.outcome.plan.done
                        ? "All requirements complete"
                        : "Review remaining requirements")}
                  </h2>
                  {next && (
                    <>
                      <div className="meta">
                        <Clock />
                        {next.minutes} min · {type(next)} · {courseName(next)}{" "}
                        {next.label && " · " + next.label}
                      </div>
                      <div className="buttons">
                        <button
                          className="light"
                          onClick={() => open(next.sid)}
                        >
                          <BookOpen /> Open session
                        </button>
                        {dates[next.sid] === t ? (
                          <button
                            className="ghost"
                            onClick={() => change((v) => v.off.push(t))}
                          >
                            Skip today
                          </button>
                        ) : (
                          p.off.includes(t) && (
                            <button
                              className="ghost"
                              onClick={() =>
                                change(
                                  (v) => (v.off = v.off.filter((x) => x !== t)),
                                )
                              }
                            >
                              Restore today
                            </button>
                          )
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
              <DocLinks key={db.active} p={p} change={change} index />
              <Requirements
                report={plan.outcome.plan}
                change={change}
                select={showCourse}
                open={open}
                edit={() => add("Update plan")}
              />
              <section className="stats">
                <div>
                  <small>Task progress</small>
                  <strong>
                    {Math.round(
                      (plan.outcome.completedTasks / c.tasks.length) * 100,
                    )}
                    %{" "}
                    <small>
                      · {plan.outcome.completedTasks}/{c.tasks.length}
                    </small>
                  </strong>
                  <progress
                    value={plan.outcome.completedTasks}
                    max={c.tasks.length}
                  />
                </div>
                <div>
                  <small>Study schedule</small>
                  <strong>{weekLabel}</strong>
                  <small>{cal.minutes} min base</small>
                </div>
                <div>
                  <small>{next ? "Scheduled through" : "Last session"}</small>
                  <strong>{fmt(finish, true)}</strong>
                  <small>{stats.length} milestones</small>
                </div>
              </section>
              <section>
                <div className="weekTop">
                  <div>
                    <h3>Weekly schedule</h3>
                    <select
                      className="weekPicker"
                      aria-label="Jump to week"
                      value={w}
                      onChange={(e) => move(e.target.value)}
                    >
                      {weeks.map((d) => (
                        <option key={d} value={d}>
                          {fmt(d)} – {fmt(plus(d, cal.days.at(-1) - 1), true)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="buttons">
                    <button
                      className="icon"
                      aria-label="Previous week"
                      onClick={() => move(plus(w, -7))}
                    >
                      <ChevronLeft />
                    </button>
                    <button className="outline" onClick={() => move(null)}>
                      Next up
                    </button>
                    <button
                      className="icon"
                      aria-label="Next week"
                      onClick={() => move(plus(w, 7))}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                </div>
                {weekly.length ? (
                  weekly.map(row)
                ) : (
                  <p className="empty">No sessions this week.</p>
                )}
              </section>
            </div>
            <aside>
              <PlanSummary key={c.id} {...{ p, change, go, db, t }} />
              <Shelf
                courses={courseList}
                add={() => add("Add course")}
                select={showCourse}
              />
              <section className="timeline">
                <div className="between">
                  <h3>Milestones</h3>
                  <button className="text" onClick={() => go("Milestones")}>
                    View all
                  </button>
                </div>
                {upcoming.length ? (
                  upcoming.map(card)
                ) : (
                  <p>
                    {stats.length
                      ? "All milestones complete."
                      : "This plan contains individual tasks."}
                  </p>
                )}
              </section>
            </aside>
          </div>
        )}
        {["Resources", "History", "Milestones"].includes(page) && (
          <div className="switches courseFilters">
            {[{ id: "*", title: "All courses" }, ...courseList].map((o) => (
              <button
                key={o.id}
                aria-pressed={courseFilter === o.id}
                className={courseFilter === o.id ? "primary" : "outline"}
                onClick={() => filterCourse(o.id)}
              >
                {o.title}
              </button>
            ))}
          </div>
        )}
        {page === "Milestones" && (
          <div className="cards">
            {stats
              .filter(
                (g) =>
                  courseFilter === "*" || (g.course || "") === courseFilter,
              )
              .map((g) => (
                <section key={g.id} className="pad">
                  {card(g)}
                  {links(g.items)}
                </section>
              ))}
            {!stats.some(
              (g) => courseFilter === "*" || (g.course || "") === courseFilter,
            ) && (
              <p>
                No milestones for this selection. All tasks are in Resources.
              </p>
            )}
          </div>
        )}
        {["History", "Resources"].includes(page) && (
          <section className="pad">
            <div className="search">
              <Search />
              <input
                placeholder="Search tasks and notes"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
              <select
                aria-label="Filter"
                value={filter}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="">All types</option>
                {types.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            {page === "Resources" && (
              <details>
                <summary>Course links</summary>
                {courseFilter !== "*" ? (
                  links(
                    c.tasks.filter((x) => (x.course || "") === courseFilter),
                  )
                ) : (
                  <>
                    <div className="links">
                      {Object.entries(c.resources || {}).map(([k, v]) => (
                        <Link key={k} name={k} href={v} />
                      ))}
                      {c.tasks
                        .filter((x) => x.url)
                        .map((x) => (
                          <Link key={x.id} name={x.title} href={x.url} />
                        ))}
                    </div>
                  </>
                )}
              </details>
            )}
            {catalog.length ? (
              (page === "History" ? catalog.reverse() : catalog).map(row)
            ) : (
              <p>No matching sessions.</p>
            )}
          </section>
        )}
        <footer>
          <span>
            {cloud
              ? cloud.status
              : saved
                ? "Saved in this browser"
                : "Export to save"}{" "}
            · Studyloom
          </span>
          {page !== "Dashboard" && (
            <button onClick={() => download(c.id, c)}>
              <Download />
              Export config
            </button>
          )}
          <button onClick={() => download("studyloom-backup", db)}>
            <Download />
            Export progress
          </button>
          <button onClick={() => document.getElementById("restore").click()}>
            <Upload />
            Import progress
          </button>
          <input
            hidden
            id="restore"
            type="file"
            accept=".json"
            onChange={async (e) => {
              let f = e.target.files[0];
              e.target.value = "";
              if (!f) return;
              try {
                const value = restore(JSON.parse(await f.text()));
                if (
                  confirm(
                    "Replace all saved plans with this backup? Export current progress first to keep a copy.",
                  )
                ) {
                  download("studyloom-before-restore-backup", db);
                  remember(db);
                  const restored = normalize(value);
                  portfolio(restored, t);
                  save(restored);
                  go("Dashboard", restored.active, restored);
                }
              } catch (e) {
                alert(e.message);
              }
            }}
          />
        </footer>
      </main>
      {modal && (
        <Dialog key={modal} onClose={() => open(null)}>
          {a ? (
            <>
              <span className="eyebrow">
                {courseName(a)} · {a.label || type(a)} ·{" "}
                {fmt(dates[a.sid], true)}
              </span>
              {page === "Dashboard" && (
                <button
                  className="text planOrigin"
                  onClick={() => go("Overview")}
                >
                  {c.title} <ChevronRight />
                </button>
              )}
              <h2>{a.title}</h2>
              <p>
                {a.minutes} min · {type(a)} · {p.s[a.sid] || "Not started"}
              </p>
              {a.milestone && (
                <button className="outline" onClick={() => open(a.milestone)}>
                  {plan.groups.get(a.milestone).title}
                  <ChevronRight />
                </button>
              )}
              {!a.buffer && <DocLinks p={p} task={a} change={change} />}
              {!a.buffer && (
                <details
                  open={
                    evidenceRule(c, a.id).proof ||
                    a.criterion !== undefined ||
                    undefined
                  }
                >
                  <summary>Task completion & social proof</summary>
                  <Evidence scope={a.id} p={p} change={change} />
                </details>
              )}
              {gate(a)}
              {links([a])}
              <p className="description">{a.description}</p>
              {!a.buffer && (
                <>
                  <datalist id="activityTypes">
                    {types.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </datalist>
                  <TypeEditor
                    original={a.type}
                    value={type(a)}
                    onChange={(v) => change((x) => (x.types[a.sid] = v), false)}
                  />
                </>
              )}
              <label>
                Notes · autosaved
                <textarea
                  rows="3"
                  value={p.n[a.sid] || ""}
                  onChange={(e) =>
                    change((x) => (x.n[a.sid] = e.target.value), false, false)
                  }
                />
              </label>
              {(!missing(p, a).length || done(p, a.sid)) && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    change((x) => mark(x, a, f.get("status"), f.get("date")));
                  }}
                >
                  <div className="two">
                    <label>
                      Status
                      <select
                        name="status"
                        defaultValue={p.s[a.sid] || "Not started"}
                      >
                        {[
                          "Not started",
                          "In progress",
                          "Blocked",
                          "Done",
                          ...(a.buffer ? ["Unused"] : []),
                        ].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Completion date
                      <input
                        type="date"
                        name="date"
                        required
                        max={t}
                        defaultValue={p.when[a.sid] || past}
                      />
                    </label>
                  </div>
                  <div className="links">
                    <button className="outline">Save status</button>
                    {!done(p, a.sid) && allowed(p, t) && (
                      <button
                        type="button"
                        className="primary"
                        onClick={() => change((v) => mark(v, a, "Done", t))}
                      >
                        Complete today
                      </button>
                    )}
                  </div>
                </form>
              )}
            </>
          ) : g ? (
            <>
              <div className="eyebrow">{g.label || g.kind}</div>
              <h2>{g.title}</h2>
              <p>
                Start {fmt(g.start, true)} · Finish {fmt(g.end, true)} · Due{" "}
                {fmt(g.due, true)}
              </p>
              <p>{g.description}</p>
              {gate(g)}
              {links(g.items)}
              {p.settings[g.id]?.url && (
                <Link name="My work" href={p.settings[g.id].url} />
              )}
              <details>
                <summary>Edit dates, notes and work link</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = Object.fromEntries(new FormData(e.currentTarget));
                    change((v) => {
                      if (f.url) url(f.url);
                      check(
                        !f.start || !f.due || f.start <= f.due,
                        "Due date precedes start.",
                      );
                      v.settings[g.id] = f;
                    });
                  }}
                >
                  <div className="two">
                    {["start", "due"].map((k) => (
                      <label key={k}>
                        {k === "start"
                          ? "Start no earlier than"
                          : "Target due date"}
                        <input
                          name={k}
                          type="date"
                          min="2000-01-01"
                          max="2099-12-31"
                          defaultValue={
                            p.settings[g.id]?.[k] ||
                            plan.groups.get(g.id)[k] ||
                            ""
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <label>
                    Work link
                    <input
                      type="url"
                      name="url"
                      defaultValue={p.settings[g.id]?.url}
                    />
                  </label>
                  <label>
                    Notes
                    <textarea
                      name="note"
                      defaultValue={p.settings[g.id]?.note}
                    />
                  </label>
                  <button className="outline">Save changes</button>
                </form>
              </details>
              {g.estimates && (
                <details>
                  <summary>Problem estimates</summary>
                  {Object.entries(g.estimates).map(([k, v]) => (
                    <div className="between" key={k}>
                      {k}
                      <b>{v} min</b>
                    </div>
                  ))}
                </details>
              )}
              <h3>Scheduled sessions</h3>
              {sorted.filter((x) => x.milestone === g.id).map(row)}
              {p.s["@" + g.id] === "Unused" && (
                <button
                  className="outline"
                  onClick={() => change((v) => delete v.s["@" + g.id])}
                >
                  Restore buffer
                </button>
              )}
              {!!g.open.length && !missing(p, g).length && allowed(p, t) && (
                <button
                  className="primary"
                  onClick={() => {
                    if (
                      confirm(
                        "Mark all remaining work in this milestone done today?",
                      )
                    )
                      change((v) =>
                        g.open.forEach((x) => mark(v, x, "Done", t)),
                      );
                  }}
                >
                  Finish whole milestone
                </button>
              )}
            </>
          ) : (
            <>
              <h2>Plan settings</h2>
              <DocLinks p={p} change={change} />
              <p>
                {c.title} · {cal.minutes} minutes · {weekLabel}. Unfinished
                sessions move forward automatically.
              </p>
              <label>
                Start date
                <input
                  type="date"
                  min="2000-01-01"
                  max="2099-12-31"
                  value={p.start}
                  onChange={(e) => {
                    if (valid(e.target.value))
                      change((x) => (x.start = e.target.value), false);
                  }}
                />
              </label>
              <p>
                Export config to reuse the course. Export progress to back up
                all plans and notes.{" "}
                {cloud
                  ? "Your signed-in devices share this library."
                  : "Storage is local to this browser."}
              </p>
              <button className="outline" onClick={() => download(c.id, c)}>
                Export config
              </button>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <Account>{(cloud) => <App key={cloud?.generation} cloud={cloud} />}</Account>,
);
