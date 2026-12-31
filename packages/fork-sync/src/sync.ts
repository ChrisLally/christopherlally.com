import { audit } from "./audit.ts";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { matchesGlob, resolve } from "node:path";
import { covers, loadConfig } from "./config.ts";

type Flags = {
  audit?: boolean;
  check?: boolean;
  abort?: boolean;
  finish?: boolean;
  "skip-checks"?: boolean;
};
const split = (s: string) => s.split("\0").filter(Boolean);

export async function sync(root: string, file: string, flags: Flags, pin?: string) {
  function run(args: string[], allowed = [0]) {
    const result = spawnSync("git", ["--no-optional-locks", "--literal-pathspecs", ...args], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 128 * 1024 * 1024,
    });
    if (result.error) throw result.error;
    if (result.status === null || !allowed.includes(result.status))
      throw Error(result.stderr.trim() || result.stdout.trim() || `git ${args[0]} failed`);
    return result;
  }
  const git = (...args: string[]) => run(args).stdout.trimEnd();
  const names = (...args: string[]) => split(run(args).stdout);
  const ancestor = (a: string, b: string) =>
    run(["merge-base", "--is-ancestor", a, b], [0, 1]).status === 0;
  const tree = (ref: string, path: string) =>
    names("ls-tree", "-rz", "--name-only", ref, "--", path);
  const changed = (a: string, b: string) =>
    names("diff", "--name-only", "--no-renames", "-z", a, b);
  if (!existsSync(resolve(root, ".git")) || git("rev-parse", "--show-prefix"))
    throw Error(`Expected a checkout root at ${root}`);
  const marker = resolve(root, git("rev-parse", "--git-path", "fork-sync.json"));
  const merging = existsSync(resolve(root, git("rev-parse", "--git-path", "MERGE_HEAD")));
  const head = git("rev-parse", "HEAD");
  const branch = git("branch", "--show-current");
  let taken: string[] = [];
  if (flags.abort || flags.finish) {
    if (!merging || !existsSync(marker)) throw Error("No fork-sync merge in progress.");
    const state = JSON.parse(readFileSync(marker, "utf8"));
    if (
      state.head !== head ||
      state.branch !== branch ||
      state.target !== git("rev-parse", "MERGE_HEAD")
    )
      throw Error("The active merge does not match the pending sync.");
    if (flags.abort) {
      git("merge", "--abort");
      unlinkSync(marker);
      console.log("Merge aborted.");
      return;
    }
    taken = state.taken;
    if (state.file !== file) throw Error("Resume with the original --config file.");
  } else {
    if (merging) throw Error("Merge in progress. Resolve it before starting a sync.");
    if (!flags.audit && git("status", "--porcelain", "--untracked-files=all"))
      throw Error("Working tree is not clean.");
  }
  if (!existsSync(file)) throw Error(`Missing ${file}. Provide a trusted config with --config.`);
  const config = await loadConfig(file, root);
  const { remote, destination, mirror } = config;
  if (branch !== destination) throw Error(`Check out ${destination} first.`);
  for (const ref of [config.branch, destination, ...(mirror ? [mirror] : [])])
    git("check-ref-format", "--branch", ref);
  const url = git("remote", "get-url", remote);
  if (
    config.upstream.includes("/") &&
    !["https://github.com/", "git@github.com:", "ssh://git@github.com/"].some(
      (prefix) =>
        url.replace(/\.git$/, "").toLowerCase() === (prefix + config.upstream).toLowerCase(),
    )
  )
    throw Error("The upstream remote does not match the configured GitHub repository.");
  if (!flags.audit) {
    const originHead = git("ls-remote", "--exit-code", "origin", "refs/heads/" + destination).split(
      "\t",
    )[0];
    if (originHead !== head)
      throw Error(`Local ${destination} differs from origin/${destination}. Reconcile them first.`);
  }
  const upstream = remote + "/" + config.branch;
  const source = "refs/heads/" + config.branch;
  // Preview fetches objects without updating tracking branches or FETCH_HEAD.
  let tip: string;
  if (flags.check || flags.audit) {
    tip = git("ls-remote", "--exit-code", remote, source).split("\t")[0]!;
    git("fetch", "--no-tags", "--no-write-fetch-head", "--refmap=", remote, source);
  } else {
    git("fetch", "--no-tags", remote, source + ":refs/remotes/" + upstream);
    tip = git("rev-parse", "refs/remotes/" + upstream);
  }
  const target = flags.finish
    ? git("rev-parse", "MERGE_HEAD")
    : pin
      ? git("rev-parse", "--verify", "--end-of-options", pin + "^{commit}")
      : tip;
  if (!ancestor(target, tip)) throw Error(`Target is not on ${upstream}.`);
  const short = git("rev-parse", "--short", target);
  const publish = (commit: string) => {
    const refs = [commit + ":refs/heads/" + destination];
    if (mirror) refs.push(tip + ":refs/heads/" + mirror);
    git("push", "--atomic", "--no-follow-tags", "origin", ...refs);
    console.log(
      `Published ${destination} at ${commit.slice(0, 10)}` +
        (mirror ? ` and ${mirror} at ${tip.slice(0, 10)}` : ""),
    );
  };
  const base = git("merge-base", head, target);
  const incoming = changed(base, target);
  const warnings: string[] = [];
  const watched: string[] = [];
  for (const name of incoming) {
    const reference = config.references.find(([from]) => name === from);
    const match = config.watch.find(([pattern]) => matchesGlob(name, pattern));
    if (reference || match) {
      watched.push(name);
      const label = reference?.[1] || match?.[1];
      warnings.push(name + (label ? " -> " + label : ""));
    }
  }
  const quote = (name: string) => "'" + name.replaceAll("'", "'\\''") + "'";
  const report = () => {
    if (warnings.length)
      console.warn(
        `WARNING: Review upstream changes:\n  ${warnings.join("\n  ")}\ngit -C ${quote(root)} diff ${base.slice(0, 10)}..${short} -- ${watched.map(quote).join(" ")}`,
      );
  };
  if (flags.audit) {
    const changes = names("diff", "--name-status", "--no-renames", "-z", base, head);
    audit({ changes, incoming, config, upstream, head, short, base, git });
    report();
    return;
  }
  for (const path of config.forbid)
    if (tree(target, path).length) throw Error(`Forbidden upstream path: ${path}`);
  for (const path of config.rejectCollisions) {
    const incomingFiles = new Set(tree(target, path));
    for (const name of tree(head, path))
      if (incomingFiles.has(name))
        throw Error(`Upstream also owns ${name}. Rename the fork file first.`);
  }
  if (ancestor(target, head)) {
    console.log(`Already up to date with ${upstream} at ${short}.`);
    if (!flags.check && mirror) publish(head);
    return;
  }
  const log = git("log", "--format=%s", head + ".." + target).split("\n");
  const counts = new Map<string, number>();
  for (const subject of log) {
    const category = subject.match(/^([a-z]+)(?:\(.+?\))?!?: /)?.[1] ?? "other";
    counts.set(category, (counts.get(category) ?? 0) + 1);
  }
  console.log(
    `${upstream} at ${short}: ${log.length} incoming commits (${Array.from(counts, ([k, v]) => v + " " + k).join(", ")}), ${incoming.length} changed files.`,
  );
  const references = config.references.map(([from, to]) => {
    if (!tree(head, to).length && existsSync(resolve(root, to)) && !flags.finish)
      throw Error(`Untracked reference destination already exists: ${to}`);
    if (tree(target, to).length) throw Error(`Upstream also owns reference path ${to}`);
    const entry = git("ls-tree", target, "--", from);
    if (!/^100(644|755) blob /.test(entry)) throw Error(`Missing upstream file ${from}`);
    if (
      tree(head, to).length &&
      git("rev-parse", head + ":" + to) !== git("rev-parse", base + ":" + from)
    )
      throw Error(`Reference ${to} was edited. Restore it from ${base}:${from} before syncing.`);
    return { to, blob: entry.split(" ")[2]!.split("\t")[0]! };
  });
  const preserved = (name: string) => config.preserve.some((p) => covers(p, name));
  if (flags.check) {
    const preview = run(
      ["merge-tree", "--write-tree", "--name-only", "--no-messages", "-z", head, target],
      [0, 1],
    );
    const conflicts = split(preview.stdout).slice(1);
    for (const name of incoming.filter(preserved)) console.log("Preserve:", name);
    for (const name of conflicts)
      if (!preserved(name))
        console.log(config.takeUpstream.includes(name) ? "Take upstream:" : "Conflict:", name);
    if (!preview.status) console.log("No Git conflicts.");
    report();
    return;
  }
  const conflicts = () => names("diff", "--name-only", "--diff-filter=U", "-z");
  if (!flags.finish) {
    const result = run(
      [
        "merge",
        "--no-ff",
        "--no-commit",
        "--no-edit",
        "-m",
        `Merge ${upstream} (${short})`,
        target,
      ],
      [0, 1],
    );
    if (!existsSync(resolve(root, git("rev-parse", "--git-path", "MERGE_HEAD"))))
      throw Error(result.stderr || "Merge failed to start.");
    taken = conflicts().filter((name) => config.takeUpstream.includes(name));
    writeFileSync(marker, JSON.stringify({ file, head, branch, target, taken }));
  }
  try {
    // Git restore cannot discard a modify/delete conflict absent from its source.
    for (const name of conflicts().filter(preserved)) {
      if (!tree(head, name).length) git("rm", "-f", "--", name);
    }
    for (const path of config.preserve) {
      if (tree(head, path).length || git("ls-files", "-z", "--", path))
        git("restore", "--source=" + head, "--staged", "--worktree", "--", path);
    }
    for (const { to, blob } of references) {
      git("update-index", "--add", "--cacheinfo", "100644", blob, to);
      git("checkout-index", "-f", "--", to);
    }
    for (const name of conflicts().filter((name) => taken.includes(name)))
      git("restore", "--source=" + target, "--staged", "--worktree", "--", name);
    const left = conflicts();
    if (left.length) throw Error("Resolve and stage conflicts:\n" + left.join("\n"));
    const step = (command: string) => {
      const result = spawnSync(command, {
        cwd: root,
        shell: true,
        stdio: "inherit",
        env: {
          ...process.env,
          FORK_SYNC_TAKEN: JSON.stringify(taken),
          FORK_SYNC_TARGET: target,
          FORK_SYNC_BASE: base,
          FORK_SYNC_SKIP_CHECKS: flags["skip-checks"] ? "1" : "0",
        },
      });
      if (result.error) throw result.error;
      if (result.status !== 0) throw Error(`Command failed: ${command}`);
    };
    if (config.install) step(config.install);
    if (config.check && !flags["skip-checks"]) step(config.check);
    if (git("diff", "--name-only") || git("ls-files", "--others", "--exclude-standard"))
      throw Error("Unstaged or untracked changes. Review and stage the intended changes.");
    if (
      git("rev-parse", "HEAD") !== head ||
      git("rev-parse", "MERGE_HEAD") !== target ||
      git("branch", "--show-current") !== destination
    )
      throw Error("Merge changed during sync.");
    const staged = names("diff", "--cached", "--no-renames", "--name-only", "-z", head);
    const overwritten = staged.filter(preserved);
    if (overwritten.length)
      throw Error("A hook changed preserved paths: " + overwritten.join(", "));
    for (const { to, blob } of references)
      if (git("rev-parse", ":" + to) !== blob) throw Error("A hook modified " + to);
    git("commit", "--no-edit", "--cleanup=strip");
  } catch (error) {
    report();
    console.error("Sync stopped. Fix and stage changes, then rerun with --finish, or use --abort.");
    throw error;
  }
  unlinkSync(marker);
  const commit = git("rev-parse", "HEAD");
  console.log("Committed", git("log", "-1", "--oneline"));
  report();
  try {
    publish(commit);
  } catch (error) {
    console.error(
      "Merge committed locally. Check origin before retrying: git push --atomic origin " +
        destination +
        (mirror ? " " + tip + ":refs/heads/" + mirror : ""),
    );
    throw error;
  }
}
