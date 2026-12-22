import {
  allowed,
  plus,
  schedule,
  done,
  check,
  capacity,
  today,
} from "./engine.js";
import { withCourses } from "./courses.js";

// The selected plan is navigation state. Legacy libraries had only a selection.
export function normalize(db) {
  return {
    ...db,
    plans: db.plans.map((p, i) => ({
      ...p,
      enabled: p.enabled ?? i === db.active,
      config: withCourses(p.config),
    })),
  };
}
export function portfolio(db, t = today()) {
  const plans = db.plans;
  const models = plans.map((p) => schedule(p, t));
  const limit = db.dailyLimit;
  if (limit != null) {
    check(
      Number.isInteger(limit) && limit >= 10 && limit <= 1440,
      "Use a shared limit of 10–1440 minutes.",
    );
    const load = {},
      queues = [],
      last = [];
    models.forEach((m, i) => {
      const p = plans[i];
      for (const a of m.all)
        if (done(p, a.sid)) {
          const d = p.when[a.sid];
          if (d >= t) load[d] = (load[d] || 0) + a.minutes;
          if (d && (!last[i] || d > last[i])) last[i] = d;
        }
      if (!p.enabled) return;
      const queue = m.sorted.filter((a) => !done(p, a.sid));
      for (const a of queue)
        check(
          a.buffer || a.minutes <= limit,
          "Raise the shared limit to fit " +
            p.config.title +
            " · " +
            a.title +
            " (" +
            a.minutes +
            " min).",
        );
      if (queue.length)
        queues.push({
          i,
          queue,
          k: 0,
          date: m.dates[queue[0].sid],
          off: new Set(p.off),
        });
    });
    // Each plan gets a turn before the same plan takes a second slot.
    let turn = 0;
    queues.sort((a, b) => (last[a.i] || "").localeCompare(last[b.i] || ""));
    while (queues.length) {
      let d = queues.reduce(
        (best, q) => (!best || q.date < best ? q.date : best),
        null,
      );

      let left = limit - (load[d] || 0);
      const used = {};
      let changed = true;
      while (changed && left > 0) {
        changed = false;
        for (const q of queues) {
          const { i, queue, k } = q,
            a = queue[k],
            p = plans[i],
            m = models[i];
          if (!a || m.dates[a.sid] > d || q.off.has(d) || !allowed(p, d))
            continue;
          const cap = capacity(p, d),
            cost = a.buffer ? Math.min(cap, limit) : a.minutes;
          if (
            cost > left ||
            (used[i] || 0) + (a.exclusive || a.buffer ? cap : cost) > cap ||
            cost > cap
          )
            continue;
          if (a.buffer) a.minutes = cost;
          m.dates[a.sid] = d;
          used[i] = (used[i] || 0) + (a.exclusive || a.buffer ? cap : cost);
          left -= cost;
          q.k++;
          q.turn = ++turn;
          changed = true;
        }
      }
      for (let j = queues.length - 1; j >= 0; j--) {
        const q = queues[j];
        if (q.k === q.queue.length) queues.splice(j, 1);
        else
          q.date = [plus(d, 1), models[q.i].dates[q.queue[q.k].sid]]
            .sort()
            .at(-1);
      }
      queues.sort((a, b) => (a.turn || 0) - (b.turn || 0));
    }
    models.forEach((m, i) => {
      if (!plans[i].enabled) return;
      m.sorted.sort((a, b) => m.dates[a.sid].localeCompare(m.dates[b.sid]));
      m.finish = m.dates[m.sorted.at(-1)?.sid];
      for (const g of m.stats) {
        const span = g.items.map((a) => m.dates[a.sid]).sort();
        g.start = span[0];
        g.end = span.at(-1);
        g.buffer = m.dates["@" + g.id];
        g.due = plans[i].settings[g.id]?.due || m.groups.get(g.id).due || g.end;
        g.late = g.end > g.due;
      }
    });
  }
  const agenda = models
    .flatMap((m, i) =>
      plans[i].enabled
        ? m.sorted
            .filter((a) => !done(plans[i], a.sid))
            .map((a) => ({ i, a, date: m.dates[a.sid] }))
        : [],
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  return { models, agenda };
}
