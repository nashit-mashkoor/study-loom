import { validateEvidence } from "./evidence.js";
import { validateChecks } from "./completion.js";
import { validateDocs } from "./documents.js";
import {
  fresh,
  check,
  compile,
  valid,
  url,
  today,
  schedule,
} from "./engine.js";
import agents from "../courses/ai-agents.json" with { type: "json" };
export const starter = agents;
export const KEY = "studyloom-v1";
export function append(c, delta) {
  check(
    !("requirements" in delta) && !("courses" in delta),
    "Use Update plan to edit requirements or courses.",
  );
  if (delta.version === 1)
    delta = { ...delta, version: 2, id: c.id, title: c.title };
  check(
    delta.version === 2 &&
      delta.id === c.id &&
      Array.isArray(delta.tasks) &&
      delta.tasks.length,
    "Use the active plan ID and provide new tasks.",
  );
  for (const [k, v] of Object.entries(delta.resources || {}))
    check(
      !Object.hasOwn(c.resources || {}, k) || c.resources[k] === v,
      "Resource conflicts with " + k,
    );
  const combined = {
    ...c,
    calendar: c.calendar,
    provider: c.provider,
    title: c.title,
    resources: { ...c.resources, ...delta.resources },
    milestones: [...(c.milestones || []), ...(delta.milestones || [])],
    tasks: [...c.tasks, ...delta.tasks],
  };
  // Place additions just after their latest external prerequisite, preserving the rest of the original flow.
  const incoming = new Map(delta.tasks.map((x) => [x.id, x])),
    pos = new Map(),
    stack = new Set();
  function rank(a) {
    if (pos.has(a.id)) return pos.get(a.id);
    check(!stack.has(a.id), "Circular prerequisite " + a.id);
    stack.add(a.id);
    const g = combined.milestones.find((x) => x.id === a.milestone);
    let idx = g?.final ? c.tasks.length : -1;
    for (const r of [...(a.prerequisites || []), ...(g?.prerequisites || [])])
      idx = Math.max(
        idx,
        incoming.has(r)
          ? rank(incoming.get(r))
          : c.tasks.findIndex((x) => x.id === r),
      );
    stack.delete(a.id);
    pos.set(a.id, idx);
    return idx;
  }
  compile(combined);
  const items = delta.tasks.map((a) => [rank(a), a]);
  combined.tasks = [];
  for (let i = -1; i < c.tasks.length; i++) {
    if (i >= 0) combined.tasks.push(c.tasks[i]);
    for (const [n, a] of items) if (i === n) combined.tasks.push(a);
  }
  return combined;
}
export function migrate(x) {
  const config = x.tasks?.length
    ? append(agents, { version: 1, tasks: x.tasks })
    : agents;
  const p = fresh(config, x.start);
  const map = Object.fromEntries(
    agents.tasks.map((a) => [a.id.slice(7), a.id]),
  );
  for (const [j, i] of [29, 41, 65, 83, 107, 143].entries()) {
    const g = agents.milestones[j];
    map[i] = "@" + g.id;
    if (x.settings?.[g.label]) p.settings[g.id] = x.settings[g.label];
  }
  let i = 144;
  for (const a of x.tasks || [])
    for (let j = 1; j <= Math.ceil(a.minutes / 90); j++)
      map[i++] = a.id + (j === 1 ? "" : "#" + j);
  p.off = x.off || [];
  for (const [old, k] of Object.entries(map)) {
    for (const prop of ["s", "when", "n", "types"])
      if (x[prop]?.[old]) p[prop][k] = x[prop][old];
    if (p.s[k] === "Substitute") p.s[k] = "Done";
    if (p.s[k] === "Done" && !p.when[k]) p.when[k] = today();
  }
  return p;
}
export function restore(obj) {
  if (obj.format === "agents-plan-v1")
    obj = { format: "studyloom-1", plans: [migrate(obj.progress)], active: 0 };
  check(
    obj.format === "studyloom-1" &&
      Array.isArray(obj.plans) &&
      Number.isInteger(obj.active) &&
      obj.plans[obj.active],
    "Choose a Studyloom or Agent Studies backup.",
  );
  for (const p of obj.plans) {
    compile(p.config);
    validateEvidence(p);
    validateDocs(p);
    validateChecks(p);
    check(
      valid(p.start) && Array.isArray(p.off) && p.off.every(valid),
      "Invalid schedule.",
    );
    for (const o of [p.s, p.types, p.n, p.when, p.settings])
      check(
        o && typeof o === "object" && !Array.isArray(o),
        "Invalid progress.",
      );
    for (const o of [p.s, p.types, p.n, p.when])
      check(
        Object.values(o).every((v) => typeof v === "string"),
        "Invalid progress value.",
      );
    for (const [sid, v] of Object.entries(p.s))
      if (v === "Done") check(valid(p.when[sid]), "Missing completion date.");
    for (const cfg of Object.values(p.settings)) {
      if (cfg.url) url(cfg.url);
      for (const k of ["start", "due"])
        if (cfg[k]) check(valid(cfg[k]), "Invalid date.");
      if (cfg.note) check(typeof cfg.note === "string", "Invalid note.");
    }
    schedule(p);
  }
  if (obj.dailyLimit != null)
    check(
      Number.isInteger(obj.dailyLimit) &&
        obj.dailyLimit >= 10 &&
        obj.dailyLimit <= 1440,
      "Invalid daily limit.",
    );
  return obj;
}
export function initial() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return restore(JSON.parse(raw));
    const old = localStorage.getItem("agent-studies-v1");
    if (old)
      return restore({ format: "agents-plan-v1", progress: JSON.parse(old) });
  } catch (e) {
    alert("Could not load stored progress. " + e.message);
  }
  return { format: "studyloom-1", plans: [fresh(agents)], active: 0 };
}
export function download(name, value) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  a.download = name + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
export function revise(p, c) {
  check(c.id === p.config.id, "Use the ID of the active plan.");
  const before = compile(p.config),
    after = compile(c);
  // A configuration change must not detach a recorded session, note or date.
  const history = new Set(
    ["s", "n", "types", "when"].flatMap((k) => Object.keys(p[k])),
  );
  for (const sid of history) {
    if (sid.startsWith("@")) {
      check(
        after.groups.get(sid.slice(1))?.buffer,
        "Keep the recorded buffer " + sid,
      );
      continue;
    }
    const old = before.sessions.get(sid),
      next = after.sessions.get(sid);
    check(
      old &&
        next &&
        old.minutes === next.minutes &&
        before.refs.get(old.id) === after.refs.get(old.id),
      "Saved work would be lost for " +
        sid +
        ". Keep its ID and session lengths or create a separate plan.",
    );
  }
  for (const id of Object.keys(p.settings))
    if (before.groups.has(id))
      check(
        after.groups.has(id),
        "Keep the milestone with saved settings: " + id,
      );
  validateEvidence({ ...p, config: c });
  validateDocs({ ...p, config: c });
  validateChecks({ ...p, config: c });
  return { ...p, config: c };
}
