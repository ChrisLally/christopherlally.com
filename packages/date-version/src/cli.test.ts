import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vite-plus/test";

function run(...args: string[]) {
  const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
  return spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
}

it("prints a CI version without touching a file", () => {
  const result = run("next", "--base", "1.2.3", "--channel", "preview", "--number", "42");
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toMatch(/^1\.2\.3-preview\.\d{8}\.42$/);
});

it("bumps a manifest and leaves it intact on invalid input", ({ onTestFinished }) => {
  const dir = mkdtempSync(join(tmpdir(), "date-version-"));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "plugin.json");
  writeFileSync(file, '{"name":"demo"}');
  const result = run("bump", file);
  expect(result.status).toBe(0);
  expect(result.stdout.trim()).toMatch(/^0\.0\.0-\d{8}\.1$/);
  const original = readFileSync(file, "utf8");
  expect(JSON.parse(original)).toEqual({ name: "demo", version: result.stdout.trim() });
  expect(run("bump", file, "--number", "1").status).toBe(1);
  expect(run("bump", file, "--channel", "bad.name").status).toBe(1);
  expect(readFileSync(file, "utf8")).toBe(original);
});
