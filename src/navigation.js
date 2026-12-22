export const tabs = [
  "Overview",
  "Courses",
  "Milestones",
  "Resources",
  "History",
  "Plan settings",
  "Add",
];
const slug = (page) =>
  page === "Plan settings" ? "settings" : page.toLowerCase();
export function address(id, page) {
  if (page === "Dashboard") return "#/dashboard";
  return "#/plans/" + id + (page === "Overview" ? "" : "/" + slug(page));
}
export function destination(db, hash) {
  const [, prefix, id, section, extra] = hash.split("/");
  const index = db.plans.findIndex((p) => p.config.id === id);
  const page = tabs.find((p) => slug(p) === (section || "overview"));
  if (prefix === "plans" && index >= 0 && page && extra === undefined)
    return { index, page };
  return { index: db.active, page: "Dashboard" };
}
