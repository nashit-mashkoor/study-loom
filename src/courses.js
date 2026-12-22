import starter from "../courses/ai-agents.json" with { type: "json" };
import { compile, check, calendar, done } from "./engine.js";

// The original task and milestone IDs are the keys in every progress map.
export function withCourses(c) {
  if (c.courses) return c;
  const legacy =
    c.id === starter.id &&
    c.tasks.some((x) => x.id === "course-0" && x.label === "Stanford L1") &&
    c.tasks.some((x) => x.id === "course-1" && x.label === "CMU L1");
  if (!legacy)
    return {
      ...c,
      courses: [
        {
          id: c.id,
          title: c.title,
          ...(c.provider ? { provider: c.provider } : {}),
        },
      ],
      tasks: c.tasks.map((a) => ({ ...a, course: c.id })),
      milestones: (c.milestones || []).map((a) => ({ ...a, course: c.id })),
    };
  const owners = new Map(
    [...starter.tasks, ...starter.milestones].map((a) => [a.id, a.course]),
  );
  function assign(x) {
    const course = owners.get(x.milestone || x.id);
    return course ? { ...x, course } : x;
  }
  return {
    ...c,
    courses: starter.courses,
    tasks: c.tasks.map(assign),
    milestones: (c.milestones || []).map(assign),
  };
}
export function summarize(p, plan) {
  const c = withCourses(p.config);
  const rows = [...c.courses];
  if (c.tasks.some((a) => !a.course))
    rows.push({ id: "", title: "Shared coursework", provider: "Plan-wide" });
  return rows.map((o) => {
    const tasks = plan.all.filter((a) => (a.course || "") === o.id),
      groups = plan.stats.filter((a) => (a.course || "") === o.id);
    const dates = tasks
      .map((a) => plan.dates[a.sid])
      .filter(Boolean)
      .sort();
    const completed = tasks.filter((a) => done(p, a.sid)).length;
    return {
      ...o,
      result: plan.outcome.courses.find((v) => v.id === o.id),
      tasks,
      groups,
      completed,
      start: dates[0],
      end: dates.at(-1),
      minutes: tasks.reduce((n, a) => n + a.minutes, 0),
      next: tasks.find((a) => !done(p, a.sid)),
    };
  });
}
// Pull in external prerequisite sessions as shared preparation. Never copy a learner's progress.
export function selectCourses(source, selected, shared = false, picks = {}) {
  const c = withCourses(source),
    model = compile(c);
  let courses = c.courses.filter((x) => selected.includes(x.id));
  check(courses.length, "Select at least one course.");
  const keep = new Set(),
    byId = new Map(c.tasks.map((a) => [a.id, a]));
  function include(a) {
    if (keep.has(a.id)) return;
    keep.add(a.id);
    const g = model.groups.get(a.milestone);
    if (g) {
      for (const r of g.prerequisites) include(byId.get(r));
      if (!a.course || !Object.hasOwn(picks, a.course))
        for (const x of g.items) include(byId.get(x.id));
    }
    for (const r of a.prerequisites) include(byId.get(r));
  }
  for (const a of c.tasks)
    if (
      (selected.includes(a.course) &&
        (!Object.hasOwn(picks, a.course) || picks[a.course].includes(a.id))) ||
      (!a.course && shared)
    )
      include(a);
  for (const o of courses)
    if (!Object.hasOwn(picks, o.id))
      for (const r of o.requirements?.tasks || []) include(byId.get(r));
  courses = courses.map((o) => {
    if (!Object.hasOwn(picks, o.id)) return o;
    check(
      picks[o.id].length &&
        picks[o.id].every((id) => byId.get(id)?.course === o.id),
      "Select tasks for " + o.title,
    );
    const { requirements, ...part } = o;
    return { ...part, partial: true };
  });
  const own = (x) => {
    if (!x.course || selected.includes(x.course)) return x;
    const { course, ...other } = x;
    if (other.final) {
      delete other.final;
      other.prerequisites = model.groups.get(x.id).prerequisites;
    }
    return other;
  };
  const tasks = c.tasks.filter((x) => keep.has(x.id)).map(own);
  const milestones =
    c.milestones
      ?.filter((g) => tasks.some((a) => a.milestone === g.id))
      .map(own) || [];
  const resources = Object.fromEntries(
    Object.entries(c.resources || {}).filter(([k]) =>
      tasks.some((a) => a.resources?.includes(k)),
    ),
  );
  const first = courses.length === 1 ? courses[0] : c;
  const result = {
    version: 2,
    id: first.id,
    title: first.title,
    calendar: calendar(c),
    courses,
    resources,
    milestones,
    tasks,
  };
  compile(result);
  return result;
}
function unique(name, used) {
  let key = name,
    i = 1;
  while (used.has(key)) key = name.slice(0, 70) + "-" + ++i;
  used.add(key);
  return key;
}
function sameDefinition(a, b) {
  return (
    [
      "title",
      "type",
      "minutes",
      "url",
      "description",
      "label",
      "phase",
      "exclusive",
      "criterion",
      "proof",
    ].every((k) => a[k] === b[k]) &&
    JSON.stringify(a.prerequisites) === JSON.stringify(b.prerequisites) &&
    JSON.stringify(a.resources) === JSON.stringify(b.resources)
  );
}
export function attach(source, input, position = "end") {
  const base = withCourses(source);
  compile(input);
  const part = withCourses(input);
  compile(part);
  for (const next of part.courses)
    check(
      !base.courses.some((o) => o.id === next.id),
      "Course already in this plan: " + next.title,
    );
  const tasks = [...base.tasks],
    groups = [...(base.milestones || [])],
    resources = { ...base.resources };
  const used = new Set([...tasks, ...groups].map((a) => a.id)),
    map = new Map(),
    keys = new Map(),
    common = new Set();
  for (const [name, href] of Object.entries(part.resources || {})) {
    const alias =
      Object.hasOwn(resources, name) && resources[name] !== href
        ? unique(name, new Set(Object.keys(resources)))
        : name;
    Object.defineProperty(resources, alias, {
      value: href,
      enumerable: true,
      configurable: true,
    });
    keys.set(name, alias);
  }
  // Reunite shared preparation when the original course is later added.
  for (const a of part.tasks) {
    const i = tasks.findIndex((b) => b.id === a.id);
    const b = tasks[i];
    if (
      b &&
      !b.milestone &&
      !a.milestone &&
      (!a.course || !b.course) &&
      !a.prerequisites.length &&
      sameDefinition(a, b) &&
      (a.resources || []).every((k) => keys.get(k) === k)
    ) {
      common.add(a.id);
      if (a.course) tasks[i] = { ...b, course: a.course };
    }
  }
  for (const x of [...part.tasks, ...(part.milestones || [])])
    map.set(x.id, common.has(x.id) ? x.id : unique(x.id, used));
  const remap = (x) => ({
    ...x,
    id: map.get(x.id),
    prerequisites: x.prerequisites.map((id) => map.get(id)),
    ...(x.milestone ? { milestone: map.get(x.milestone) } : {}),
    ...(x.resources ? { resources: x.resources.map((k) => keys.get(k)) } : {}),
  });
  const additions = part.tasks.filter((x) => !common.has(x.id)).map(remap);
  const before =
    position === "first"
      ? 0
      : position === "end"
        ? tasks.length
        : tasks.findIndex((a) => a.course === position);
  check(before >= 0, "Choose a valid insertion point.");
  tasks.splice(before, 0, ...additions);
  const config = {
    ...base,
    courses: [
      ...base.courses,
      ...part.courses.map((o) =>
        o.requirements?.tasks
          ? {
              ...o,
              requirements: {
                ...o.requirements,
                tasks: o.requirements.tasks.map((id) => map.get(id)),
              },
            }
          : o,
      ),
    ],
    resources,
    tasks,
    milestones: [...groups, ...(part.milestones || []).map(remap)],
  };
  compile(config);
  return config;
}
export function combine(sources, meta) {
  check(sources.length, "Select a course to begin.");
  const [first, ...more] = sources;
  const base = { ...first, ...meta };
  const out = more.reduce((plan, part) => attach(plan, part), base);
  compile(out);
  return out;
}
