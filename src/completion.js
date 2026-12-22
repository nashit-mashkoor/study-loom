import { pending, rule } from "./evidence.js";
// Requirements describe outcomes. Sessions are only the calendar representation.
export function validateRequirements(c, check, id, text, list, fields) {
  const tasks = new Set(c.tasks.map((t) => t.id)),
    courses = new Set(c.courses?.map((o) => o.id));
  for (const scope of [c, ...(c.courses || [])]) {
    const plan = scope === c;
    if (plan && scope.requirements)
      check(
        c.courses,
        "Declare courses explicitly when setting plan requirements.",
      );
    if (!plan && "partial" in scope)
      check(typeof scope.partial === "boolean", "Invalid partial flag");
    if (!("requirements" in scope)) continue;
    const r = scope.requirements;
    fields(r, plan ? "courses tasks checks" : "tasks checks");
    for (const key of ["courses", "tasks"])
      if (key in r)
        for (const k of list(r[key]))
          check(
            (key === "courses" ? courses : tasks).has(k),
            "Unknown required " + key + " ID " + k,
          );
    if ("checks" in r) {
      check(Array.isArray(r.checks), "Expected completion checks");
      for (const v of r.checks) {
        fields(v, "id title");
        id(v.id);
        text(v.title);
      }
      list(r.checks.map((v) => v.id));
    }
    if (plan)
      check(
        (r.courses ?? [...courses]).length ||
          (r.tasks ?? c.tasks.filter((t) => !t.course)).length,
        "Require a course or task in the plan.",
      );
    else
      check(
        r.tasks === undefined || r.tasks.length,
        "Require at least one course task.",
      );
  }
}
export function checkKey(course, id) {
  return (course || "@plan") + ":" + id;
}
export function validateChecks(p) {
  if (p.checks === undefined) return;
  if (!p.checks || typeof p.checks !== "object" || Array.isArray(p.checks))
    throw Error("Invalid saved requirements.");
  const keys = new Set();
  for (const scope of [p.config, ...(p.config.courses || [])])
    for (const v of scope.requirements?.checks || [])
      keys.add(checkKey(scope === p.config ? null : scope.id, v.id));
  for (const [key, value] of Object.entries(p.checks))
    if (!keys.has(key) || value !== true)
      throw Error(
        "Keep the completed requirement " + key + " or uncheck it first.",
      );
}
export function completion(p, model) {
  const c = p.config,
    tasks = new Map(c.tasks.map((t) => [t.id, t]));
  const finished = new Set();
  for (const a of model.all)
    if (
      p.s[a.sid] === "Done" &&
      (model.refs.get(a.id) !== a.sid || !pending(p, a.id).length) &&
      a.deps.every((d) => finished.has(d))
    )
      finished.add(a.sid);
  function report(scope, children = []) {
    const plan = scope === c,
      r = scope.requirements || {};
    const ids =
      r.tasks ??
      c.tasks
        .filter((t) => (plan ? !t.course : t.course === scope.id))
        .map((t) => t.id);
    const work = ids.map((id) => ({
      id,
      title: tasks.get(id).title,
      done: finished.has(model.refs.get(id)),
    }));
    const checks = (r.checks || []).map((v) => {
      const key = checkKey(plan ? null : scope.id, v.id);
      return { ...v, key, done: !!p.checks?.[key] };
    });
    const key = plan ? "@plan" : "@course:" + scope.id;
    const outstanding = pending(p, key),
      policy = rule(c, key);
    const met =
      Number(!!policy.proof) + Number(!!policy.criterion) - outstanding.length;
    const rows = [
        ...children,
        ...work,
        ...checks,
        ...outstanding.map(() => ({ done: false })),
      ],
      count = rows.filter((x) => x.done).length + met;
    return {
      id: scope.id,
      title: scope.title,
      partial: scope.partial,
      outstanding,
      work,
      checks,
      children,
      count,
      total: rows.length + met,
      done: count === rows.length + met,
    };
  }
  const courses = (c.courses || []).map((o) => report(o));
  const plan = report(
    c,
    courses.filter(
      (o) => !c.requirements?.courses || c.requirements.courses.includes(o.id),
    ),
  );
  return {
    plan,
    courses,
    completedTasks: [...model.refs.values()].filter((s) => finished.has(s))
      .length,
  };
}
