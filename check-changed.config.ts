import { readdirSync } from "node:fs";
import type { Check } from "./packages/check-changed/src/index.ts";

const shared = [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.json",
  "vite.config.ts",
  "check-changed.config.ts",
];
const checks: Check[] = [];
for (const dir of readdirSync("packages", { withFileTypes: true })) {
  if (!dir.isDirectory() || dir.name === "ui") continue;
  const pkg = "packages/" + dir.name;
  const paths = [...shared, pkg + "/src/**", pkg + "/package.json"];
  checks.push(
    {
      name: dir.name + " lint and types",
      paths,
      command: ["vp", "lint", "--type-aware", "--type-check", pkg + "/src"],
    },
    { name: dir.name + " tests", paths, command: ["vp", "test", "run", pkg + "/src/"] },
  );
}
checks.push({
  name: "Workspace scripts",
  paths: [...shared, "scripts/**", "packages/date-version/src/**"],
  command: ["vp", "lint", "--type-aware", "--type-check", "scripts", "check-changed.config.ts"],
});
const ui = [...shared, "packages/ui/**"];
const web = [...ui, "apps/web/**", "packages/*/README.md"];
checks.push(
  { name: "UI types", paths: ui, command: ["pnpm", "--filter", "@chrislally/ui", "check"] },
  { name: "Website tests", paths: web, command: ["vp", "test", "run", "apps/web/src/lib/"] },
  { name: "Website build", paths: web, command: ["pnpm", "--dir", "apps/web", "build"] },
);
export default checks;
