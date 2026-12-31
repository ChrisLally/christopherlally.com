import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it, expect, onTestFinished } from "vite-plus/test";
import { changedFiles, selectChecks } from "./index.ts";

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "changed files "));
  onTestFinished(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args: string[]) =>
    execFileSync(
      "git",
      [
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.org",
        "-c",
        "core.hooksPath=/dev/null",
        ...args,
      ],
      { cwd },
    );
  git("init", "-q", "-b", "main");
  const write = (name: string, value = "initial") => writeFileSync(join(cwd, name), value);
  return { cwd, write, git };
}

it("includes both sides of renames, staged, unstaged and untracked changes and an optional committed range", () => {
  const { cwd, git, write } = fixture();
  write("old.ts");
  write("local");
  write(".gitignore", "ignored\n");
  git("add", ".");
  expect(changedFiles(cwd)).toContain("old.ts");
  git("commit", "-qm", "base");
  git("mv", "old.ts", "new file.ts");
  git("commit", "-qm", "rename");
  write("local", "edit");
  write("staged");
  git("add", "staged");
  write("new");
  write("ignored");
  expect(changedFiles(cwd)).toEqual(["local", "new", "staged"]);
  expect(changedFiles(cwd, "HEAD~1")).toEqual(["local", "new", "new file.ts", "old.ts", "staged"]);
  expect(() => changedFiles(cwd, "missing")).toThrow(/missing/);
});
it("runs a matching rule once and rejects duplicate names", () => {
  const check = { name: "lint", paths: ["**/*.ts"], command: ["lint"] } as const;
  expect(selectChecks(["a.ts", "b.ts"], [check])).toEqual([check]);
  expect(selectChecks(["a.md"], [check])).toEqual([]);
  expect(() => selectChecks([], [check, check])).toThrow("duplicate");
});
it("previews without running commands, continues after failure and exits nonzero", () => {
  const { cwd, write } = fixture();
  write(
    "check-changed.config.ts",
    "export default " +
      JSON.stringify([
        { name: "failed", paths: ["*.ts"], command: [process.execPath, "-e", "process.exit(2)"] },
        {
          name: "after",
          paths: ["*.ts"],
          command: [process.execPath, "-e", "require('node:fs').writeFileSync('ran','')"],
        },
      ]),
  );
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [join(import.meta.dirname, "cli.ts"), ...args], {
      cwd,
      encoding: "utf8",
    });
  expect(run("--dry-run").status).toBe(0);
  expect(existsSync(join(cwd, "ran"))).toBe(false);
  const result = run();
  expect(result.status).toBe(1);
  expect(result.stderr).toContain("Failed checks: failed");
  expect(existsSync(join(cwd, "ran"))).toBe(true);
});
