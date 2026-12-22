import test from "node:test";
import assert from "node:assert/strict";
import { address, destination, tabs } from "./src/navigation.js";
const plans = ["alpha", "beta"].map((id) => ({ config: { id } }));
test("plan links follow stable IDs after reordering, independent of selected plan", () => {
  for (const page of tabs) {
    const hash = address("beta", page);
    assert.deepEqual(destination({ plans, active: 0 }, hash), {
      index: 1,
      page,
    });
    assert.deepEqual(
      destination({ plans: [...plans].reverse(), active: 1 }, hash),
      { index: 0, page },
    );
  }
});
test("unknown and removed plans fall back to the dashboard", () => {
  for (const hash of [
    "",
    "#/dashboard",
    "#/plans/nope",
    "#/plans/alpha/nope",
    "#/plans/alpha/settings/extra",
  ])
    assert.deepEqual(destination({ plans, active: 1 }, hash), {
      index: 1,
      page: "Dashboard",
    });
});
