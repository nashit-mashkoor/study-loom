import React, { useState } from "react";
import { FileText, ArrowUpRight, Plus, Link2 } from "lucide-react";
import { documentUrl, notesFor, saveDoc } from "./documents";

function External({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight />
    </a>
  );
}
export default function DocLinks({ p, task, course, change, index = false }) {
  const id = task?.id || (course ? "@course:" + course : null),
    own = p.docs?.[id || "@plan"],
    link = notesFor(p, id);
  const [draft, set] = useState(null),
    [error, warn] = useState("");
  const scope = course ? "course" : id ? "task" : "plan";
  const inherited = task?.course && p.docs?.["@course:" + task.course];
  const [copied, copy] = useState(false);
  const outline = index
    ? [
        p.config.title,
        ...[
          ...p.config.courses,
          { id: "", title: "Shared coursework" },
        ].flatMap((o) => {
          const rows = p.config.tasks.filter((t) => (t.course || "") === o.id);
          return rows.length
            ? [
                "",
                o.title,
                ...rows.map((t) => t.type + " — " + t.title),
                ...(o.requirements?.checks || []).map((v) => "☐ " + v.title),
              ]
            : [];
        }),
        ...(p.config.requirements?.checks || []).map((v) => "☐ " + v.title),
      ].join("\n")
    : "";

  const linked = index ? p.config.tasks.filter((a) => p.docs?.[a.id]) : [];
  function edit(v) {
    set(v);
    warn("");
  }
  function save(value) {
    try {
      const url = value ? documentUrl(value) : "";
      change((v) => saveDoc(v, id, url), false);
      edit(null);
    } catch (e) {
      warn(e.message);
    }
  }
  return (
    <section className="docBox" aria-label={scope + " Google Docs"}>
      <div className="docBar">
        <span className="docIcon">
          <FileText />
        </span>
        <div className="fill">
          <strong>{id ? "Google Docs" : "Plan notes"}</strong>
          {link ? (
            <External href={link}>
              {own && id
                ? "Open " + scope + " doc"
                : inherited
                  ? "Open course doc"
                  : "Open plan doc"}
            </External>
          ) : (
            <small>
              {id
                ? "Link your main document in Overview, or add a section here."
                : "Link one Google Doc for the whole plan."}
            </small>
          )}
        </div>
        {draft === null && (
          <button
            type="button"
            className="text"
            onClick={() => edit(own || "")}
          >
            {own ? <Link2 /> : <Plus />}
            {own
              ? "Edit link"
              : id
                ? "Link " + scope + " doc"
                : "Link plan doc"}
          </button>
        )}
      </div>
      {index && (
        <details>
          <summary>Notes outline · {p.config.tasks.length} tasks</summary>
          <p>
            Paste this outline into one Google Doc. You can link directly to a
            heading from any course or task.
          </p>
          <textarea
            readOnly
            rows={6}
            value={outline}
            aria-label="Plan notes outline"
            onFocus={(e) => e.target.select()}
          />
          <button
            className="text"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(outline);
                copy(true);
              } catch {
                document
                  .querySelector('[aria-label="Plan notes outline"]')
                  .select();
              }
            }}
          >
            {copied ? "Copied" : "Copy outline"}
          </button>
        </details>
      )}
      {draft !== null && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(draft.trim());
          }}
        >
          <label>
            Google Docs link for this {scope}
            <input
              type="url"
              required
              autoFocus
              maxLength={4096}
              value={draft}
              placeholder="https://docs.google.com/document/d/…"
              onChange={(e) => edit(e.target.value)}
            />
          </label>
          <small>
            {id
              ? "This link applies to all sessions here unless a more specific link is saved."
              : "All courses and tasks use this document by default."}{" "}
            You can link directly to a heading or bookmark.
          </small>
          <small>
            <External href="https://docs.google.com/document/create">
              Create a Google Doc
            </External>{" "}
            and paste its link here. Sharing permissions stay unchanged.
          </small>
          {error && (
            <span className="warn" role="alert">
              {error}
            </span>
          )}
          <div className="links">
            <button className="primary" disabled={!draft.trim()}>
              Save link
            </button>
            <button
              type="button"
              className="outline"
              onClick={() => edit(null)}
            >
              Cancel
            </button>
            {own && (
              <button type="button" className="text" onClick={() => save("")}>
                {inherited
                  ? "Use course doc"
                  : id && p.docs?.["@plan"]
                    ? "Use plan doc"
                    : "Unlink"}
              </button>
            )}
          </div>
        </form>
      )}
      {linked.length > 0 && (
        <details>
          <summary>Task documents · {linked.length}</summary>
          {linked.map((a) => (
            <div key={a.id} className="docRow">
              <External href={p.docs[a.id]}>{a.title}</External>
              <small>
                {a.label ||
                  p.config.courses?.find((x) => x.id === a.course)?.title ||
                  a.type}
              </small>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
