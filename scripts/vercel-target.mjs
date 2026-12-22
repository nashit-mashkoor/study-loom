import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const domain = "study.nashit.dev";

export async function resolveTarget(token, request = fetch) {
  if (!token)
    throw Error("Add VERCEL_TOKEN to GitHub Actions repository secrets.");
  async function get(path) {
    const response = await request("https://api.vercel.com" + path, {
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok)
      throw Error(
        "Vercel returned HTTP " +
          response.status +
          ". Check token access to the team and project serving " +
          domain +
          ".",
      );
    return response.json();
  }
  const alias = await get("/v4/aliases/" + domain);
  const id = alias.projectId;
  if (
    alias.alias !== domain ||
    alias.redirect ||
    typeof id !== "string" ||
    !/^prj_[a-zA-Z0-9_-]+$/.test(id)
  )
    throw Error("Cannot identify a direct project alias for " + domain + ".");
  const project = await get("/v9/projects/" + id);
  if (
    project.id !== id ||
    typeof project.accountId !== "string" ||
    !/^[a-zA-Z0-9_-]+$/.test(project.accountId)
  )
    throw Error("Vercel did not confirm the owning account and project.");
  const binding = await get("/v9/projects/" + id + "/domains/" + domain);
  if (
    binding.name !== domain ||
    binding.projectId !== id ||
    binding.verified !== true ||
    binding.redirect ||
    binding.gitBranch ||
    binding.customEnvironmentId
  )
    throw Error("Expected a verified production domain for " + domain + ".");
  return { VERCEL_ORG_ID: project.accountId, VERCEL_PROJECT_ID: id };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const target = await resolveTarget(process.env.VERCEL_TOKEN);
  for (const [name, value] of Object.entries(target)) {
    console.log("::add-mask::" + value);
    appendFileSync(process.env.GITHUB_ENV, name + "=" + value + "\n");
  }
}
