// Document URLs belong to learner progress. Curriculum exports stay reusable.
export function documentUrl(value) {
  if (
    typeof value === "string" &&
    value.length <= 4096 &&
    URL.canParse(value)
  ) {
    const u = new URL(value);
    if (
      u.origin === "https://docs.google.com" &&
      !u.username &&
      !u.password &&
      /^\/document\/(?:u\/\d+\/)?d\/[A-Za-z0-9_-]+(?:\/|$)/.test(u.pathname)
    )
      return u.href;
  }
  throw Error(
    "Paste a Google Docs document link from docs.google.com/document/d/…",
  );
}
export function validateDocs(p) {
  if (p.docs === undefined) return;
  if (!p.docs || typeof p.docs !== "object" || Array.isArray(p.docs))
    throw Error("Invalid document links.");
  const tasks = new Set(p.config.tasks.map((a) => a.id));
  for (const o of p.config.courses || []) tasks.add("@course:" + o.id);
  for (const [id, value] of Object.entries(p.docs)) {
    if (id !== "@plan" && !tasks.has(id))
      throw Error(
        "Keep the task linked to Google Docs: " +
          id +
          ". You can unlink its document first.",
      );
    documentUrl(value);
  }
}
export function notesFor(p, id) {
  const key = id || "@plan";
  const owner = id && p.config.tasks.find((t) => t.id === id)?.course;
  return (
    p.docs?.[key] ||
    (owner && p.docs?.["@course:" + owner]) ||
    p.docs?.["@plan"] ||
    ""
  );
}
export function saveDoc(p, id, value) {
  const key = id || "@plan";
  const docs = { ...p.docs };
  if (value) docs[key] = documentUrl(value);
  else delete docs[key];
  validateDocs({ ...p, docs });
  p.docs = docs;
}
