import { execFileSync, spawnSync } from "node:child_process";
import { matchesGlob, resolve } from "node:path";

export interface Check {
  name: string;
  paths: readonly string[];
  command: readonly [string, ...string[]];
  cwd?: string;
}

export function changedFiles(root: string, base?: string) {
  const git = (...args: string[]) =>
    execFileSync("git", ["--no-optional-locks", ...args], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 128 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  if (git("rev-parse", "--show-prefix").trim()) throw Error("Run check-changed at the Git root");
  const files = new Set<string>();
  const collect = (...args: string[]) => {
    for (const file of git(...args).split("\0")) if (file) files.add(file);
  };
  const diff = (...refs: string[]) =>
    collect("diff", "--no-renames", "--name-only", "-z", ...refs, "--");
  if (base !== undefined) {
    const commit = git("rev-parse", "--verify", "--end-of-options", base + "^{commit}").trim();
    diff(commit + "...HEAD");
  }
  // With an unborn HEAD all tracked paths are new.
  if (git("rev-parse", "--revs-only", "HEAD").trim()) {
    diff("--cached", "HEAD");
    diff();
  } else collect("ls-files", "--cached", "-z");
  collect("ls-files", "--others", "--exclude-standard", "-z");
  return [...files].sort();
}

export function selectChecks(files: readonly string[], checks: readonly Check[]) {
  if (!Array.isArray(checks) || !checks.length) throw Error("Export a nonempty array of checks");
  const valid = (value: unknown) => typeof value === "string" && !!value.trim();
  const names = new Set<string>();
  return checks.filter((check: Check) => {
    if (
      !valid(check?.name) ||
      names.has(check.name) ||
      ![check.paths, check.command].every(
        (list) => Array.isArray(list) && list.length && list.every(valid),
      ) ||
      (check.cwd !== undefined && !valid(check.cwd))
    )
      throw Error("Invalid or duplicate check: " + check?.name);
    names.add(check.name);
    return files.some((file) => check.paths.some((pattern) => matchesGlob(file, pattern)));
  });
}

export function runChecks(root: string, checks: readonly Check[], dryRun = false) {
  const failed: string[] = [];
  for (const {
    name,
    command: [bin, ...args],
    cwd,
  } of checks) {
    console.log("> " + name + " — " + [bin, ...args].join(" "));
    if (dryRun) continue;
    const result = spawnSync(bin, args, { cwd: resolve(root, cwd ?? "."), stdio: "inherit" });
    if (result.error) console.error(result.error.message);
    if (result.status !== 0) failed.push(name);
  }
  return failed;
}
