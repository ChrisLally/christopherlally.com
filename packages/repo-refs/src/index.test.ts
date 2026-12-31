import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { expect, it, onTestFinished } from "vite-plus/test";
import { syncRefs } from "./index.ts";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "repo refs "));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const origin = join(root, "source");
  const target = join(root, ".repos", "sample", "demo");
  const env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: join(root, "gitconfig"),
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_ALLOW_PROTOCOL: "file",
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  git(root, "init", "-q", "-b", "main", origin);
  git(origin, "config", "user.name", "Test");
  git(origin, "config", "user.email", "test@example.org");
  git(origin, "config", "uploadpack.allowFilter", "true");
  git(
    root,
    "config",
    "--global",
    `url.${pathToFileURL(origin).href}.insteadOf`,
    "https://github.com/sample/demo.git",
  );
  for (const dir of ["docs", "src"]) {
    mkdirSync(join(origin, dir));
    writeFileSync(join(origin, dir, "file"), dir);
  }
  function commit(value: string) {
    writeFileSync(join(origin, "README"), value);
    git(origin, "add", ".");
    git(origin, "commit", "-qm", value);
  }
  commit("first");
  git(origin, "tag", "-a", "main", "-m", "pinned");
  commit("second");
  function run(config: unknown, ...args: string[]) {
    writeFileSync(join(root, "repo-refs.json"), JSON.stringify(config));
    const result = spawnSync(
      process.execPath,
      [join(import.meta.dirname, "cli.ts"), "-C", root, ...args],
      { env, encoding: "utf8" },
    );
    return { status: result.status, output: result.stdout + result.stderr };
  }
  return { root, target, git, run, commit };
}

const demo = { repository: "sample/demo", branch: "main" };
it("previews one entry without touching the filesystem or fetching", () => {
  const { root, run } = fixture();
  const result = run(
    { demo, other: { repository: "test/missing", tag: "v1" } },
    "--repo",
    "other",
    "--dry-run",
  );
  expect(result.status).toBe(0);
  expect(result.output).toContain("other: planned .repos/test/missing (refs/tags/v1)");
  expect(result.output).not.toContain("demo");
  expect(existsSync(join(root, ".repos"))).toBe(false);
  expect(run({ demo }, "--repo", "typo").status).toBe(1);
});

it("updates a shallow checkout, pins annotated tags and changes sparse directories", () => {
  const { target, git, run, commit } = fixture();
  const read = () => readFileSync(join(target, "README"), "utf8");
  const sparse = { demo: { ...demo, sparse: ["docs"] } };
  expect(run(sparse).output).toContain("cloned");
  expect(read()).toBe("second");
  expect(git(target, "rev-parse", "--is-shallow-repository")).toBe("true");
  expect(existsSync(join(target, "src/file"))).toBe(false);
  expect(existsSync(join(target, "docs/file"))).toBe(true);
  expect(run(sparse).output).toContain("unchanged");
  commit("third");
  expect(run({ demo }).output).toContain("updated");
  expect(read()).toBe("third");
  expect(existsSync(join(target, "src/file"))).toBe(true);
  expect(run({ demo: { repository: demo.repository, tag: "main" } }).output).toContain("updated");
  expect(read()).toBe("first");
});

it("leaves edits and mismatched checkouts alone", () => {
  const { target, git, run } = fixture();
  expect(run({ demo }).status).toBe(0);
  writeFileSync(join(target, "README"), "mine");
  expect(run({ demo }).output).toContain("Local changes");
  expect(readFileSync(join(target, "README"), "utf8")).toBe("mine");
  git(target, "remote", "set-url", "origin", "https://github.com/example/other.git");
  expect(run({ demo }).output).toContain("Unexpected origin");
});

it("continues after failures without leaving a partial checkout", () => {
  const { root, run } = fixture();
  const result = run({ bad: { repository: "sample/missing", branch: "main" }, demo });
  expect(result.status).toBe(1);
  expect(result.output).toContain("bad: failed");
  expect(result.output).toContain("demo: cloned");
  expect(readdirSync(join(root, ".repos/sample"))).toEqual(["demo"]);
});

it("rejects symlinks, traversal, duplicate targets and ambiguous refs", async () => {
  const { root, run } = fixture();
  symlinkSync(root, join(root, ".repos"), "dir");
  expect(run({ demo }).output).toContain("symlink");
  expect(run({ demo: { ...demo, tag: "main" } }).status).toBe(1);
  await expect(syncRefs(root, { demo, other: demo })).rejects.toThrow("same checkout");
  await expect(syncRefs(root, { demo: { ...demo, repository: "sample/.." } })).rejects.toThrow(
    "owner/repo",
  );
  await expect(syncRefs(root, { demo: { ...demo, sparse: ["../escape"] } })).rejects.toThrow(
    "relative",
  );
});

it("maps a public gist to its owner directory and Git clone URL", () => {
  const { root, git, run } = fixture();
  const id = "0123456789abcdef0123456789abcdef";
  const url = `https://gist.github.com/${id}.git`;
  git(
    root,
    "config",
    "--global",
    "--add",
    `url.${pathToFileURL(join(root, "source")).href}.insteadOf`,
    url,
  );
  const result = run({
    gist: { repository: `https://gist.github.com/sample/${id}`, branch: "main" },
  });
  expect(result.status, result.output).toBe(0);
  expect(git(join(root, ".repos/sample", id), "config", "remote.origin.url")).toBe(url);
});
