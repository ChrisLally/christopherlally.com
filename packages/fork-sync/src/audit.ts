import { matchesGlob } from "node:path";
import { covers, type loadConfig } from "./config.ts";

function manifest(text: string, path: string): Record<string, Record<string, string>> {
  try {
    return JSON.parse(text);
  } catch {
    throw Error("Cannot audit invalid JSON in " + path);
  }
}

export function audit({
  changes,
  incoming,
  config,
  upstream,
  head,
  short,
  base,
  git,
}: {
  changes: string[];
  incoming: string[];
  config: Awaited<ReturnType<typeof loadConfig>>;
  upstream: string;
  head: string;
  short: string;
  base: string;
  git: (...args: string[]) => string;
}) {
  const files = new Map<string, string>();
  for (let i = 0; i < changes.length; i += 2) files.set(changes[i + 1], changes[i]);
  const paths = [...files.keys()];
  const owned = [...config.owned, ...config.preserve, ...config.references.map(([, to]) => to)];
  const upstreamChanges = new Set(incoming);
  const section = (title: string, list: string[]) => {
    console.log(title + " (" + list.length + ")");
    for (const name of list) console.log("  " + name);
  };
  console.log(
    `Fork audit: HEAD ${head.slice(0, 10)} vs ${upstream} ${short}, merge base ${base.slice(0, 10)}. Committed changes only.`,
  );
  console.log(`${paths.length} fork changes, ${incoming.length} incoming paths.`);
  section(
    "Added by fork",
    paths.filter((name) => files.get(name) === "A"),
  );
  section(
    "Modified upstream files",
    paths.filter((name) => files.get(name) !== "A" && files.get(name) !== "D"),
  );
  section(
    "Deleted upstream files",
    paths.filter((name) => files.get(name) === "D"),
  );
  section(
    "Outside fork-owned paths",
    paths.filter((name) => !owned.some((path) => covers(path, name))),
  );
  section(
    "Dependency manifests and locks",
    paths.filter((name) =>
      /(^|\/)(package\.json|pnpm-workspace\.yaml|pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb?)$/.test(
        name,
      ),
    ),
  );
  const dependencies: string[] = [];
  for (const path of paths) {
    if (files.get(path) !== "M" || !/(^|\/)package\.json$/.test(path)) continue;
    const before = manifest(git("show", base + ":" + path), path);
    const after = manifest(git("show", head + ":" + path), path);
    for (const group of [
      "dependencies",
      "devDependencies",
      "optionalDependencies",
      "peerDependencies",
    ]) {
      const left = before[group] ?? {};
      const right = after[group] ?? {};
      for (const name of new Set([...Object.keys(left), ...Object.keys(right)])) {
        if (left[name] === right[name]) continue;
        const action = !Object.hasOwn(left, name)
          ? "added"
          : !Object.hasOwn(right, name)
            ? "removed"
            : "changed";
        dependencies.push(path + " " + group + " " + name + " (" + action + ")");
      }
    }
  }
  section("Direct dependency changes in inherited manifests", dependencies);
  section(
    "Watched fork changes",
    paths.filter((name) => config.watch.some(([pattern]) => matchesGlob(name, pattern))),
  );
  section(
    "Changed on both sides",
    paths.filter((name) => upstreamChanges.has(name)),
  );
}
