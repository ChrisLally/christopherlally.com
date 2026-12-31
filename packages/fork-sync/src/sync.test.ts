import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it, onTestFinished } from "vite-plus/test";
import type { ForkSyncConfig } from "./index.ts";

const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
function fixture(options: Partial<ForkSyncConfig> = {}) {
  const root = mkdtempSync(join(tmpdir(), "fork sync "));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const upstream = join(root, "upstream");
  const fork = join(root, "fork");
  const origin = join(root, "origin.git");
  const env = {
    ...process.env,
    HOME: root,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_AUTHOR_NAME: "Tester",
    GIT_AUTHOR_EMAIL: "test@example.com",
    GIT_COMMITTER_NAME: "Tester",
    GIT_COMMITTER_EMAIL: "test@example.com",
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: "pipe" }).trim();
  const write = (cwd: string, file: string, value: string) => {
    mkdirSync(dirname(join(cwd, file)), { recursive: true });
    writeFileSync(join(cwd, file), value);
  };
  const commit = (cwd: string, files: Record<string, string>) => {
    for (const [name, body] of Object.entries(files)) write(cwd, name, body);
    git(cwd, "add", ".");
    git(cwd, "commit", "-m", "fix: update");
    return git(cwd, "rev-parse", "HEAD");
  };
  git(root, "init", "-b", "v2", upstream);
  git(root, "init", "--bare", "-b", "main", origin);
  const base = commit(upstream, {
    "AGENTS.md": "base\n",
    code: "base",
    "bun.lock": "base",
    "package.json": '{"dependencies":{"lib":"1"}}',
  });
  git(root, "clone", "-o", "executor", upstream, fork);
  git(fork, "checkout", "-b", "main");
  git(fork, "remote", "add", "origin", origin);
  const config = {
    upstream: "executor",
    branch: "v2",
    mirror: "executor/v2",
    references: { "AGENTS.md": "UPSTREAM.md" },
    ...options,
  };
  const head = commit(fork, {
    "AGENTS.md": "fork",
    "UPSTREAM.md": "base\n",
    code: "local",
    "bun.lock": "local",
    ".github/workflows/local.yml": "mine",
    "fork-sync.config.ts": "export default " + JSON.stringify(config),
  });
  git(fork, "push", "origin", "main");
  const run = (...args: string[]) => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [cli, "-C", fork, ...args], {
      cwd: root,
      env,
      encoding: "utf8",
    });
    return { status, output: stdout + stderr };
  };
  const ref = (name = "main") => git(origin, "rev-parse", name);
  return { run, git, commit, ref, write, upstream, origin, head, fork, base, root };
}

it("previews conflicts and review warnings without moving refs, running hooks or touching the index", () => {
  const f = fixture({
    preserve: [".github/workflows/**"],
    watch: { "ui/**/*.tsx": "Accounts" },
    install: "exit 9",
  });
  f.commit(f.upstream, {
    "AGENTS.md": "changed",
    code: "incoming",
    "ui/page.tsx": "new",
    ".github/workflows/new.yml": "ignore",
  });
  const before = f.git(f.fork, "show-ref");
  const index = readFileSync(join(f.fork, ".git/index"));
  const result = f.run("--check");
  expect(result.status, result.output).toBe(0);
  expect(result.output).toContain("Conflict: code");
  expect(result.output).toContain("Preserve: .github/workflows/new.yml");
  expect(result.output).toContain("AGENTS.md -> UPSTREAM.md");
  expect(result.output).toContain("ui/page.tsx -> Accounts");
  expect(f.git(f.fork, "show-ref")).toBe(before);
  expect(readFileSync(join(f.fork, ".git/index"))).toEqual(index);
  expect(f.git(f.fork, "status", "--porcelain")).toBe("");
  expect(f.ref()).toBe(f.head);
});

it("preserves owned files and updates references when finishing a pinned conflict", () => {
  const f = fixture({
    preserve: [".github/workflows/**"],
    takeUpstream: ["bun.lock"],
    install: "echo installed > generated && git add generated",
    check: "test -f generated",
  });
  const target = f.commit(f.upstream, {
    "AGENTS.md": "updated\n\n",
    code: "incoming",
    "bun.lock": "new",
    ".github/workflows/new.yml": "ignore",
  });
  const tip = f.commit(f.upstream, { after: "later" });
  const result = f.run(target);
  expect(result.status).toBe(1);
  expect(result.output).toContain("--finish");
  expect(f.ref()).toBe(f.head);
  expect(f.git(f.fork, "diff", "--name-only", "--diff-filter=U")).toBe("code");
  f.write(f.fork, "code", "resolved");
  f.write(f.fork, ".github/workflows/extra.yml", "ignored");
  f.git(f.fork, "add", ".");
  const done = f.run("--finish");
  expect(done.status, done.output).toBe(0);
  expect(done.output).toContain("AGENTS.md -> UPSTREAM.md");
  expect(f.ref("main^1")).toBe(f.head);
  expect(f.ref("main^2")).toBe(target);
  expect(f.ref("executor/v2")).toBe(tip);
  expect(f.git(f.origin, "show", "main:AGENTS.md")).toBe("fork");
  expect(f.ref("main:UPSTREAM.md")).toBe(f.ref("main^2:AGENTS.md"));
  expect(f.git(f.origin, "ls-tree", "-r", "--name-only", "main", ".github")).toBe(
    ".github/workflows/local.yml",
  );
  expect(f.git(f.origin, "show", "main:bun.lock")).toBe("new");
  expect(f.git(f.fork, "status", "--porcelain")).toBe("");
});

it("stops before publishing on a check failure, and abort restores the original checkout", () => {
  const f = fixture({ check: "exit 4" });
  f.commit(f.upstream, { added: "new" });
  expect(f.run().output).toContain("Command failed");
  expect(f.ref()).toBe(f.head);
  expect(f.run("--abort").status).toBe(0);
  expect(f.git(f.fork, "status", "--porcelain")).toBe("");
  expect(f.run("--abort").status).toBe(1);
  expect(f.run("--skip-checks").status).toBe(0);
});
it("never finishes or aborts an unrelated merge", () => {
  const f = fixture();
  f.commit(f.upstream, { other: "work" });
  f.git(f.fork, "pull", "--no-ff", "--no-commit", "executor", "v2");
  for (const arg of ["--abort", "--finish"]) expect(f.run(arg).status).toBe(1);
  expect(f.git(f.fork, "rev-parse", "MERGE_HEAD")).toBe(f.git(f.upstream, "rev-parse", "HEAD"));
});
it("refuses dirty, divergent and off-branch targets, and edited references", () => {
  const f = fixture();
  f.commit(f.upstream, { file: "new" });
  expect(f.run(f.head).output).toContain("not on executor/v2");
  f.write(f.fork, "UPSTREAM.md", "edited");
  expect(f.run().output).toContain("not clean");
  f.commit(f.fork, {});
  expect(f.run().output).toContain("differs");
  f.git(f.fork, "push", "origin", "main");
  expect(f.run().output).toContain("was edited");
});
it("rejects forbidden upstream files and local workflow collisions", () => {
  const f = fixture({ forbid: ["blocked"], rejectCollisions: [".github/workflows"] });
  f.commit(f.upstream, { ".github/workflows/local.yml": "collision" });
  expect(f.run().output).toContain("also owns");
  f.commit(f.upstream, { "blocked/new": "forbidden" });
  expect(f.run().output).toContain("Forbidden");
  expect(f.git(f.fork, "status", "--porcelain")).toBe("");
});
it("checks forbidden paths before repairing a missing mirror", () => {
  const f = fixture({ forbid: ["code"] });
  expect(f.run().output).toContain("Forbidden upstream path: code");
  expect(f.git(f.origin, "branch", "--list", "executor/v2")).toBe("");
});

it("repairs a missing mirror and publishes neither branch if the mirror diverged", () => {
  const f = fixture();
  expect(f.run().status).toBe(0);
  expect(f.ref("executor/v2")).toBe(f.base);
  f.git(f.fork, "push", "origin", "main:executor/v2");
  f.commit(f.upstream, { item: "new" });
  const result = f.run();
  expect(result.status).toBe(1);
  expect(result.output).toContain("committed locally");
  expect(f.ref()).toBe(f.head);
  expect(f.ref("executor/v2")).toBe(f.head);
});

it("works from an external TypeScript config on a linked worktree without publishing a mirror", () => {
  const f = fixture();
  const checkout = join(f.root, "linked");
  f.git(f.fork, "worktree", "add", "-b", "release", checkout);
  f.git(checkout, "push", "origin", "release");
  f.write(
    f.root,
    "external.ts",
    'const destination: string = "release"; export default { upstream: "executor", branch: "v2", destination }',
  );
  const tip = f.commit(f.upstream, { extra: "example" });
  const result = execFileSync(process.execPath, [cli, "-C", checkout, "--config", "external.ts"], {
    cwd: f.root,
    encoding: "utf8",
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Tester",
      GIT_COMMITTER_NAME: "Tester",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  });
  expect(result).toContain("Published release");
  expect(f.ref("release^2")).toBe(tip);
  expect(f.ref()).toBe(f.head);
  expect(f.git(f.origin, "branch", "--list", "executor/v2")).toBe("");
});

it("blocks hook edits to preserved paths", () => {
  const f = fixture({ check: "echo overwritten > AGENTS.md && git add AGENTS.md" });
  f.commit(f.upstream, { extra: "example" });
  expect(f.run().output).toContain("preserved paths");
  expect(f.ref()).toBe(f.head);
});

it("stops on a misspelled config option before fetching or merging", () => {
  const f = fixture();
  f.write(
    f.root,
    "bad.ts",
    'export default {upstream:"executor",branch:"v2",perserve:["AGENTS.md"]}',
  );
  expect(f.run("--config", "bad.ts").output).toContain("perserve");
});

it("audits committed changes even when current, without publishing or applying owned paths", () => {
  const f = fixture({ owned: ["custom"], watch: { "ui/**": "UI" }, check: "exit 9" });
  f.commit(f.fork, {
    "custom/new": "ours",
    "ui/page": "ours",
    "package.json": '{"dependencies":{"lib":"2"}}',
  });
  f.git(f.fork, "rm", "bun.lock");
  f.git(f.fork, "commit", "-m", "remove lock");
  f.write(f.fork, "scratch", "untracked");
  const before = f.git(f.fork, "show-ref");
  const current = f.run("--audit");
  expect(current.status, current.output).toBe(0);
  expect(current.output).toContain("Deleted upstream files (1)\n  bun.lock");
  expect(current.output).toContain("custom/new");
  expect(current.output).not.toContain("scratch");
  expect(
    current.output.split("Outside fork-owned paths")[1].split("Dependency manifests")[0],
  ).not.toContain("custom/new");
  expect(current.output).toContain("Dependency manifests and locks (2)");
  expect(current.output).toContain("package.json dependencies lib (changed)");
  expect(current.output).toContain("Watched fork changes (1)");
  f.commit(f.upstream, { code: "incoming", "ui/other": "new" });
  const result = f.run("--audit");
  expect(result.status, result.output).toBe(0);
  expect(result.output).toContain("Changed on both sides (1)\n  code");
  expect(result.output).toContain("ui/other -> UI");
  expect(f.git(f.fork, "show-ref")).toBe(before);
  expect(f.ref()).toBe(f.head);
  expect(f.run("--audit", "--check").status).toBe(1);
});
