import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vite-plus/test";
import pkg from "../package.json" with { type: "json" };

function run(...args: string[]) {
  const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
  return spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
}

it("reports the package version", () => {
  const result = run("--version");
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toBe(pkg.version);
});

it("rejects unknown options", () => {
  const result = run("--unknown");
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("--unknown");
});
