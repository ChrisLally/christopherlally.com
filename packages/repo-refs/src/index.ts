import { execFile } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";

export type Reference = {
  repository: string;
  sparse?: readonly string[];
} & ({ branch: string; tag?: never } | { tag: string; branch?: never });

export type References = Record<string, Reference>;

const run = promisify(execFile);

async function git(cwd: string, ...args: string[]) {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  // A caller running in a Git hook can otherwise redirect operations into its own checkout.
  for (const key of [
    "GIT_DIR",
    "GIT_WORK_TREE",
    "GIT_INDEX_FILE",
    "GIT_COMMON_DIR",
    "GIT_OBJECT_DIRECTORY",
    "GIT_PREFIX",
  ] as const) {
    delete env[key];
  }
  const { stdout } = await run("git", ["-c", "core.hooksPath=/dev/null", ...args], { cwd, env });
  return stdout.trim();
}

function plan(id: string, entry: Reference) {
  if (
    !/^[\w-][\w.-]*$/.test(id) ||
    !entry ||
    typeof entry !== "object" ||
    Object.keys(entry).some((key) => !["repository", "branch", "tag", "sparse"].includes(key))
  )
    throw Error(`Invalid entry or unknown option for "${id}"`);
  const { repository, branch, tag, sparse } = entry;
  const gist =
    typeof repository === "string" &&
    /^https:\/\/gist\.github\.com\/([\w-]+)\/([a-f0-9]{32})$/.exec(repository);
  if (
    typeof repository !== "string" ||
    (!gist && !/^[\w-]+\/[\w.-]+$/.test(repository)) ||
    /\.$|\.git$/i.test(repository)
  )
    throw Error(`${id}: expected a GitHub owner/repo without .git`);
  const name = branch ?? tag;
  if (
    (branch === undefined) === (tag === undefined) ||
    typeof name !== "string" ||
    !name ||
    name.includes("\0")
  )
    throw Error(`${id}: specify exactly one branch or tag`);
  if (
    sparse !== undefined &&
    (!Array.isArray(sparse) ||
      !sparse.length ||
      sparse.some(
        (path) =>
          typeof path !== "string" ||
          /[\\*?[\]\p{Cc}]/u.test(path) ||
          path.split("/").some((part: string) => !part.trim() || /^(\.{1,2}|\.git)$/i.test(part)),
      ))
  )
    throw Error(`${id}: sparse must list repository-relative directories`);
  return {
    id,
    path: ".repos/" + (gist ? gist[1] + "/" + gist[2] : repository),
    url: gist
      ? "https://gist.github.com/" + gist[2] + ".git"
      : "https://github.com/" + repository + ".git",
    ref: (branch === undefined ? "refs/tags/" : "refs/heads/") + name,
    sparse,
  };
}

type Plan = ReturnType<typeof plan>;

function directory(path: string) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory())
    throw Error(`Expected a directory, not a file or symlink: ${path}`);
  return !!stat;
}

async function checkout(root: string, item: Plan) {
  const target = join(root, item.path);
  const parent = dirname(target);
  for (const path of [join(root, ".repos"), parent])
    if (!directory(path)) mkdirSync(path, { recursive: true });
  const existing = directory(target);
  const cwd = existing ? target : mkdtempSync(join(parent, ".repo-refs-"));
  try {
    let before: string | undefined;
    if (existing) {
      if (
        !directory(join(cwd, ".git")) ||
        realpathSync(await git(cwd, "rev-parse", "--show-toplevel")) !== realpathSync(cwd)
      )
        throw Error("Destination is not a standalone checkout");
      if ((await git(cwd, "config", "--get", "remote.origin.url")) !== item.url)
        throw Error("Unexpected origin. Inspect the checkout before syncing.");
      if (await git(cwd, "status", "--porcelain", "--untracked-files=normal"))
        throw Error("Local changes found. Move them out of the reference before syncing.");
      before = await git(cwd, "rev-parse", "HEAD");
    } else {
      await git(cwd, "init", "--quiet");
      await git(cwd, "remote", "add", "origin", item.url);
    }

    // Fetch fully qualified refs so a same-named tag and branch cannot be confused.
    await git(
      cwd,
      "fetch",
      "--quiet",
      "--depth=1",
      "--no-tags",
      ...(item.sparse ? ["--filter=blob:none"] : []),
      "origin",
      item.ref,
    );
    const commit = await git(cwd, "rev-parse", "FETCH_HEAD^{commit}");
    if (item.sparse) await git(cwd, "sparse-checkout", "set", "--cone", "--", ...item.sparse);
    else if (existing) await git(cwd, "sparse-checkout", "disable");
    await git(cwd, "checkout", "--quiet", "--detach", "--no-overwrite-ignore", commit);
    if (!existing) renameSync(cwd, target);
    return {
      before,
      commit,
      status: !existing ? "cloned" : before === commit ? "unchanged" : "updated",
    } as const;
  } finally {
    if (!existing) rmSync(cwd, { recursive: true, force: true });
  }
}

export type SyncResult = { id: string; path: string; ref: string } & (
  | { status: "planned" }
  | { status: "failed"; error: string }
  | Awaited<ReturnType<typeof checkout>>
);

export async function syncRefs(
  root: string,
  refs: References,
  options: { repo?: string; dryRun?: boolean } = {},
): Promise<SyncResult[]> {
  if (!refs || typeof refs !== "object" || Array.isArray(refs) || !Object.keys(refs).length)
    throw Error("Expected a nonempty object of reference repositories");
  const plans = Object.entries(refs).map(([id, entry]) => plan(id, entry));
  if (new Set(plans.map((item) => item.path.toLowerCase())).size !== plans.length)
    throw Error("Multiple references target the same checkout");
  const selected = plans.filter((item) => options.repo === undefined || item.id === options.repo);
  if (!selected.length) throw Error(`Unknown repository: ${options.repo}`);
  const results: SyncResult[] = [];
  const queue = selected.entries();
  async function worker() {
    for (const [index, item] of queue) {
      const { id, path, ref } = item;
      try {
        await git(resolve(root), "check-ref-format", ref);
        const result = options.dryRun
          ? { status: "planned" as const }
          : await checkout(resolve(root), item);
        results[index] = { id, path, ref, ...result };
      } catch (error) {
        results[index] = {
          id,
          path,
          ref,
          status: "failed",
          error: error instanceof Error ? error.message : String(error),
        };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(8, selected.length) }, worker));
  return results;
}
