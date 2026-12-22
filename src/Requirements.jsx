import React from "react";
export default function Requirements({
  report: r,
  change,
  select,
  open,
  edit,
}) {
  const name = select ? "Plan" : r.partial ? "Selection" : "Course";
  return (
    <section className="pad goals">
      <div className="between">
        <h3>{name} requirements</h3>
        <strong>{r.done ? "Complete" : r.count + " / " + r.total}</strong>
      </div>
      {r.outstanding?.map((s, i) => (
        <p className="warn" key={i}>
          {s}
        </p>
      ))}
      {r.partial && (
        <p>
          Only the selected work counts here. Finishing it does not certify the
          full course.
        </p>
      )}
      {r.children.map((o) => (
        <button key={o.id} className="goalLine" onClick={() => select(o.id)}>
          <span>
            {o.title}
            {o.partial ? " · selection" : ""}
          </span>
          <small>{o.done ? "✓ Complete" : o.count + " / " + o.total}</small>
        </button>
      ))}
      {!!r.work.length && (
        <details>
          <summary>
            {r.work.filter((t) => t.done).length} of {r.work.length} required
            tasks done
          </summary>
          {r.work.map((t) => (
            <button key={t.id} className="goalLine" onClick={() => open(t.id)}>
              <span>{t.title}</span>
              <small>{t.done ? "✓ Done" : "Open →"}</small>
            </button>
          ))}
        </details>
      )}
      {r.checks.map((v) => (
        <label key={v.key}>
          <input
            type="checkbox"
            checked={v.done}
            onChange={() =>
              change((p) => {
                p.checks ??= {};
                if (v.done) delete p.checks[v.key];
                else p.checks[v.key] = true;
              }, false)
            }
          />
          {v.title}
        </label>
      ))}
      <button className="text" onClick={edit}>
        Edit requirements in config
      </button>
    </section>
  );
}
