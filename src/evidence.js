export function rule(c, key) {
  const scope =
    key === "@plan"
      ? c
      : key.startsWith("@course:")
        ? c.courses?.find((o) => o.id === key.slice(8))
        : c.tasks.find((a) => a.id === key);
  return {
    proof: scope?.proof ?? (!key.startsWith("@") && !!c.taskProof),
    criterion: scope?.criterion,
  };
}
export function pending(p, key) {
  const r = rule(p.config, key),
    e = p.evidence?.[key];
  return [
    r.criterion && e?.confirmed !== r.criterion ? r.criterion : null,
    r.proof && !e?.link ? "Add a social proof link" : null,
  ].filter(Boolean);
}
export function validateEvidence(p) {
  if (p.enabled !== undefined && typeof p.enabled !== "boolean")
    throw Error("Invalid plan status.");
  const validUrl = (x) =>
    typeof x === "string" &&
    x.length <= 4096 &&
    /^https?:\/\//i.test(x) &&
    URL.canParse(x);
  if (
    p.outputs !== undefined &&
    (!Array.isArray(p.outputs) ||
      !p.outputs.every(
        (x) =>
          x && typeof x.title === "string" && x.title.trim() && validUrl(x.url),
      ))
  )
    throw Error("Use a title and an HTTP or HTTPS output URL.");
  if (p.evidence === undefined) return;
  if (
    !p.evidence ||
    typeof p.evidence !== "object" ||
    Array.isArray(p.evidence)
  )
    throw Error("Invalid evidence.");
  const keys = new Set([
    "@plan",
    ...(p.config.courses || []).map((o) => "@course:" + o.id),
    ...p.config.tasks.map((a) => a.id),
  ]);
  for (const [k, v] of Object.entries(p.evidence)) {
    if (
      !keys.has(k) ||
      !v ||
      typeof v !== "object" ||
      Array.isArray(v) ||
      ("link" in v && !validUrl(v.link)) ||
      ("confirmed" in v && typeof v.confirmed !== "string")
    )
      throw Error("Keep the task or course and valid evidence for " + k);
  }
}
