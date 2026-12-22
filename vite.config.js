import { checkClient } from "./scripts/check-client.mjs";
import { defineConfig, loadEnv } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const env = { ...loadEnv("production", process.cwd()), ...process.env };
const project = "https://your-project-ref.supabase.co";
const endpoint = env.VITE_SUPABASE_URL || project;
// Supabase publishable keys are client identifiers. Never use a secret key here.
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  (endpoint === project ? "sb_publishable_example" : "");
if (!endpoint.startsWith("https://") || !key.startsWith("sb_publishable_"))
  throw Error("Provide an HTTPS Supabase URL and matching public sb_publishable_ key.");

export default defineConfig({
  define: {
    "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(endpoint),
    "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(key)
  },
  base: "./",
  plugins: [viteSingleFile(), {
    name: "verify-browser-output",
    enforce: "post",
    writeBundle(_, bundle) {
      for (const asset of Object.values(bundle)) {
        checkClient(asset.type === "chunk" ? asset.code : Buffer.from(asset.source).toString("utf8"));
      }
    }
  }],
  build: { target: "es2022" },
});
