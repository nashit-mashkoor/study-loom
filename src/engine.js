import { completion, validateRequirements } from "./completion.js";
export const iso = (d) =>
    [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-"),
  today = () => iso(new Date()),
  dt = (x) => new Date(x + "T12:00:00"),
  day = (x) => dt(x).getDay(),
  plus = (x, n) => {
    let t = dt(x);
    t.setDate(t.getDate() + n);
    return iso(t);
  },
  monday = (x) => plus(x, -((day(x) + 6) % 7)),
  fmt = (x, y = false) =>
    x
      ? dt(x).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
          year: y ? "numeric" : undefined,
        })
      : "—";
export const valid = (x) =>
  typeof x == "string" &&
  /^\d{4}-\d\d-\d\d$/.test(x) &&
  iso(dt(x)) === x &&
  x >= "2000-01-01" &&
  x <= "2099-12-31";
export const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
export function url(x) {
  check(
    typeof x === "string" && /^https?:\/\//i.test(x) && URL.canParse(x),
    "Invalid resource URL. Use HTTP or HTTPS.",
  );
  return x;
}
function fields(o, keys) {
  check(
    o && typeof o === "object" && !Array.isArray(o),
    "Expected a JSON object.",
  );
  for (const k of Object.keys(o))
    check(keys.split(" ").includes(k), "Unknown field " + k);
}
function text(x, max = 180) {
  check(
    typeof x === "string" && x.trim() && x.length <= max,
    "Expected nonempty text up to " + max + " characters.",
  );
}
function id(x) {
  text(x, 80);
  check(
    /^[a-z][a-z0-9-]*$/.test(x) && !Object.hasOwn(Object.prototype, x),
    "Invalid ID " + x,
  );
}
function list(x) {
  check(
    Array.isArray(x) &&
      x.every((v) => typeof v === "string") &&
      new Set(x).size === x.length,
    "Expected a list of unique IDs.",
  );
  return x;
}
export const calendar = (c) =>
  c.calendar ?? { minutes: 90, days: [1, 2, 3, 4, 5, 6] };
export const allowed = (p, d) => calendar(p.config).days.includes(day(d) || 7);
export function compile(c) {
  fields(
    c,
    "version id title provider resources tasks milestones calendar courses requirements",
  );
  const { minutes: cap, days } = calendar(c);
  fields(calendar(c), "minutes days");
  check(
    Number.isInteger(cap) && cap >= 10 && cap <= 480,
    "Daily minutes must be an integer from 10 to 480.",
  );
  check(
    Array.isArray(days) &&
      days.length &&
      days.every(
        (n, i) =>
          Number.isInteger(n) && n >= 1 && n <= 7 && (!i || n > days[i - 1]),
      ),
    "Use ascending study days 1–7 (Monday–Sunday).",
  );
  check(c.version === 2, "Expected version 2.");
  id(c.id);
  text(c.title);
  if (c.provider !== undefined) text(c.provider);
  const owners = new Set();
  if ("courses" in c) {
    check(
      Array.isArray(c.courses) && c.courses.length,
      "Include at least one course.",
    );
    for (const item of c.courses) {
      fields(item, "id title provider requirements partial");
      id(item.id);
      text(item.title);
      if (item.provider !== undefined) text(item.provider);
      check(!owners.has(item.id), "Duplicate course " + item.id);
      owners.add(item.id);
    }
  }
  const ownership = (x) => {
    if ("course" in x)
      check(owners.has(x.course), "Unknown course for " + x.id);
  };
  const res = c.resources ?? {};
  check(
    typeof res === "object" && !Array.isArray(res),
    "Expected resources object.",
  );
  for (const [k, v] of Object.entries(res)) {
    text(k);
    url(v);
  }
  check(
    Array.isArray(c.tasks) && c.tasks.length && c.tasks.length <= 1500,
    "Include 1–1500 tasks.",
  );
  check(Array.isArray(c.milestones ?? []), "Milestones must be an array.");
  const groups = new Map(),
    tasks = new Map(),
    refs = new Map(),
    sessions = new Map(),
    units = new Map();
  for (const g of c.milestones || []) {
    fields(
      g,
      "id title kind label description prerequisites estimates buffer final start due course",
    );
    id(g.id);
    ownership(g);
    text(g.title);
    text(g.kind, 40);
    list(g.prerequisites);
    for (const k of ["buffer", "final"])
      if (k in g)
        check(typeof g[k] === "boolean", k + " must be true or false.");
    for (const k of ["start", "due"])
      if (k in g) check(valid(g[k]), "Invalid " + k + " date.");
    if (g.label !== undefined) text(g.label);
    if (g.description !== undefined) text(g.description, 5000);
    if (g.estimates !== undefined)
      check(
        g.estimates &&
          typeof g.estimates === "object" &&
          !Array.isArray(g.estimates) &&
          Object.values(g.estimates).every((x) => Number.isInteger(x) && x > 0),
        "Estimates must map names to positive minutes.",
      );
    check(!groups.has(g.id), "Duplicate milestone " + g.id);
    groups.set(g.id, { ...g, items: [] });
  }
  for (const a of c.tasks) {
    fields(
      a,
      "id title type minutes prerequisites milestone description resources label phase url exclusive course",
    );
    id(a.id);
    ownership(a);
    text(a.title);
    text(a.type, 32);
    list(a.prerequisites);
    check(!tasks.has(a.id) && !groups.has(a.id), "Duplicate ID " + a.id);
    if ("exclusive" in a)
      check(typeof a.exclusive === "boolean", "exclusive must be boolean.");
    for (const k of ["phase", "label", "description"])
      if (k in a) text(a[k], k === "description" ? 5000 : 180);
    if ("url" in a) url(a.url);
    for (const r of list(a.resources ?? []))
      check(Object.hasOwn(res, r), "Unknown resource " + r);
    check(
      Number.isInteger(a.minutes) && a.minutes >= 1 && a.minutes <= 1800,
      "Invalid minutes for " + a.id,
    );
    check(
      !/^(lecture|video)$/i.test(a.type.trim()) || a.minutes <= cap,
      "Lecture exceeds the daily budget. Check " + a.id,
    );
    if ("milestone" in a)
      check(groups.has(a.milestone), "Unknown milestone " + a.milestone);
    if (a.milestone)
      check(
        groups.get(a.milestone).course === a.course,
        "Task and milestone must belong to the same course: " + a.id,
      );
    tasks.set(a.id, a);
    const u = a.milestone || a.id;
    if (!units.has(u)) units.set(u, []);
    units.get(u).push(a);
    const n = Math.ceil(a.minutes / cap);
    refs.set(a.id, n === 1 ? a.id : a.id + "#" + n);
  }
  validateRequirements(c, check, id, text, list, fields);
  for (const owner of owners)
    check(
      c.tasks.some((a) => a.course === owner),
      "Empty course " + owner,
    );
  for (const g of groups.values()) {
    check(units.has(g.id), "Empty milestone " + g.id);
    if (g.final)
      g.prerequisites = [
        ...new Set([
          ...g.prerequisites,
          ...c.tasks
            .filter(
              (a) =>
                a.milestone !== g.id && (!g.course || a.course === g.course),
            )
            .map((a) => a.id),
        ]),
      ];
  }
  const ordered = [],
    seen = new Set(),
    active = new Set();
  function visit(u) {
    if (seen.has(u)) return;
    check(!active.has(u), "Circular dependency between groups at " + u);
    active.add(u);
    const g = groups.get(u),
      members = units.get(u);
    for (const r of [
      ...(g?.prerequisites || []),
      ...members.flatMap((a) => a.prerequisites),
    ]) {
      check(tasks.has(r), "Unknown prerequisite " + r);
      const v = tasks.get(r).milestone || r;
      if (u !== v) visit(v);
      else
        check(
          !g?.prerequisites.includes(r),
          "Milestone requires itself at " + r,
        );
    }
    const pending = new Set(),
      unitItems = [];
    function emit(a) {
      if (sessions.has(a.id)) return;
      check(!pending.has(a.id), "Circular prerequisite " + a.id);
      pending.add(a.id);
      for (const r of a.prerequisites)
        if (tasks.get(r).milestone === a.milestone) emit(tasks.get(r));
      const n = Math.ceil(a.minutes / cap);
      for (let j = 0; j < n; j++) {
        const sid = j ? a.id + "#" + (j + 1) : a.id;
        const deps = [
          ...new Set(
            [...(g?.prerequisites || []), ...a.prerequisites].map((x) =>
              refs.get(x),
            ),
          ),
        ];
        if (j) deps.push(j === 1 ? a.id : a.id + "#" + j);
        const item = {
          ...a,
          sid,
          deps,
          title: a.title + (n > 1 ? " · " + (j + 1) + "/" + n : ""),
          minutes: Math.floor(a.minutes / n) + (j < a.minutes % n ? 1 : 0),
        };
        sessions.set(sid, item);
        unitItems.push(item);
        g?.items.push(item);
        check(sessions.size <= 4000, "Maximum 4000 sessions.");
      }
      pending.delete(a.id);
    }
    members.forEach(emit);
    if (g) {
      g.deps = g.prerequisites.map((x) => refs.get(x));
      ordered.push(g);
    } else ordered.push({ items: unitItems });
    active.delete(u);
    seen.add(u);
  }
  for (const u of units.keys()) visit(u);
  return { groups, ordered, sessions, refs };
}
export function fresh(config, start = today()) {
  compile(config);
  return {
    config,
    start,
    s: {},
    when: {},
    types: {},
    n: {},
    off: [],
    settings: {},
  };
}
export const done = (p, i) => ["Done", "Unused"].includes(p.s[i]);
export const missing = (p, a) => a.deps.filter((i) => !done(p, i));
export function mark(p, a, status, d) {
  if (["In progress", "Done"].includes(status)) {
    check(!missing(p, a).length, "Finish prerequisites first.");
    if (status === "Done") {
      check(
        valid(d) && allowed(p, d) && d <= today(),
        "Use a scheduled weekday through today.",
      );
      check(
        !a.deps.some((i) => p.when[i] > d),
        "Completion precedes a prerequisite.",
      );
      p.when[a.sid] = d;
      p.off = p.off.filter((x) => x !== d);
    }
  }
  if (status !== "Done") delete p.when[a.sid];
  p.s[a.sid] = status;
}
export function schedule(p, t = today()) {
  const model = compile(p.config),
    { sessions, ordered } = model,
    dates = {},
    used = {},
    stats = [],
    all = [...sessions.values()];
  let cursor = p.start > t ? p.start : t;
  const { minutes: cap, days } = calendar(p.config),
    last = days.at(-1);
  const load = (a) => (a.exclusive ? cap : a.minutes);
  const off = new Set(p.off);
  for (const a of all)
    if (done(p, a.sid)) {
      const x = p.when[a.sid];
      dates[a.sid] = x;
      used[x] = (used[x] || 0) + load(a);
    }
  function fit(m) {
    while (
      !allowed(p, cursor) ||
      off.has(cursor) ||
      (used[cursor] || 0) + m > cap
    )
      cursor = plus(cursor, 1);
  }
  for (const g of ordered) {
    const settings = p.settings[g.id] || {},
      open = g.items.filter((a) => !done(p, a.sid));
    const start = settings.start || g.start;
    if (open.length && start > cursor) cursor = start;
    const b = "@" + g.id;
    let buffer;
    for (const a of open) {
      const m = load(a);
      fit(m);
      if (
        g.buffer &&
        !done(p, b) &&
        (day(cursor) || 7) === last &&
        !used[cursor] &&
        !buffer
      ) {
        // Hold the last available weekly buffer day before this block finishes.
        const remaining = open
          .slice(open.indexOf(a))
          .reduce((s, x) => s + load(x), 0);
        if (remaining < cap * days.length) {
          buffer = cursor;
          cursor = plus(cursor, 1);
          fit(m);
        }
      }
      dates[a.sid] = cursor;
      used[cursor] = (used[cursor] || 0) + m;
    }
    if (!g.id) continue;
    const span = g.items
        .map((a) => dates[a.sid])
        .filter(Boolean)
        .sort(),
      end = span.at(-1);
    if (
      g.buffer &&
      !done(p, b) &&
      open.length &&
      !buffer &&
      days.length > 1 &&
      (day(end) || 7) === last - 1 &&
      !off.has(plus(end, 1)) &&
      !used[plus(end, 1)]
    )
      buffer = plus(end, 1);
    if (g.buffer) {
      const item = {
        sid: b,
        id: b,
        title: "Buffer · " + g.title,
        minutes: cap,
        type: "Buffer",
        deps: [],
        milestone: g.id,
        course: g.course,
        buffer: true,
        description:
          "Use this time for remaining work or release it if you finish early.",
      };
      sessions.set(b, item);
      if (p.when[b]) buffer = p.when[b];
      if (buffer) {
        dates[b] = buffer;
        used[buffer] = cap;
      }
    }
    const due = settings.due || g.due || end;
    stats.push({
      ...g,
      start: span[0],
      end,
      due,
      buffer,
      open,
      late: end > due,
    });
  }
  const sorted = [...sessions.values()]
    .filter((a) => dates[a.sid])
    .sort((a, b) => dates[a.sid].localeCompare(dates[b.sid]));
  return {
    ...model,
    outcome: completion(p, { ...model, all }),
    sorted,
    dates,
    stats,
    all,
    next: sorted.find((a) => !done(p, a.sid)),
    finish: dates[sorted.at(-1)?.sid],
    completed: all.filter((a) => done(p, a.sid)).length,
  };
}
