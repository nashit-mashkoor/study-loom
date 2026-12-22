import test from "node:test";
import assert from "node:assert/strict";
import { checkClient } from "./scripts/check-client.mjs";

test("allow browser keys but reject embedded private credentials without printing them", () => {
  checkClient("sb_publishable_example");
  for (const value of [
    "sb_secret_" + "x".repeat(20),
    "sbp_" + "a".repeat(28),
    "postgresql:" + "//app:example@db/test",
    "-----BEGIN " + "PRIVATE KEY-----",
    "eyJ" + "x".repeat(10) + ".eyJ" + "x".repeat(10) + "." + "x".repeat(16),
  ]) {
    assert.throws(
      () => checkClient(value),
      (e) =>
        e.message.includes("Deployment blocked") && !e.message.includes(value),
    );
  }
});
