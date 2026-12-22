import test from "node:test";
import assert from "node:assert/strict";
import { resolveTarget } from "./scripts/vercel-target.mjs";

const domain = "study.nashit.dev",
  projectId = "prj_example";
const mock =
  (binding = {}) =>
  async (url, options) => {
    assert.equal(options.headers.Authorization, "Bearer sample");
    assert.equal(options.redirect, "error");
    const data = {
      ["https://api.vercel.com/v4/aliases/" + domain]: {
        alias: domain,
        projectId,
      },
      ["https://api.vercel.com/v9/projects/" + projectId]: {
        id: projectId,
        accountId: "team_example",
      },
      ["https://api.vercel.com/v9/projects/" +
      projectId +
      "/domains/" +
      domain]: {
        name: domain,
        projectId,
        verified: true,
        ...binding,
      },
    }[url];
    assert.ok(data);
    return Response.json(data);
  };
test("discover both Vercel IDs from the production domain", async () => {
  assert.deepEqual(await resolveTarget("sample", mock()), {
    VERCEL_ORG_ID: "team_example",
    VERCEL_PROJECT_ID: projectId,
  });
});
test("stop when the domain is unverified, redirected, preview or mismatched", async () => {
  for (const binding of [
    { verified: false },
    { redirect: "other.example" },
    { gitBranch: "dev" },
    { customEnvironmentId: "staging" },
    { projectId: "prj_other" },
    { name: "other.example" },
  ])
    await assert.rejects(
      resolveTarget("sample", mock(binding)),
      /verified production/,
    );
});
test("stop on missing credentials and API failures", async () => {
  await assert.rejects(resolveTarget(""), /VERCEL_TOKEN/);
  await assert.rejects(
    resolveTarget("sample", async () => new Response(null, { status: 403 })),
    /403/,
  );
});
