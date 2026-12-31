---
slug: check-changed
description: "Run only the checks selected by changed Git paths, including local edits and optional branch changes."
---

# check-changed

Map groups of files to the commands that check them. Each matching rule runs once, in configuration order. Requires Git and Node.js 22.18 or newer.

## Install

```sh
pnpm add -D -E @chrislally/check-changed
```

## Select checks

Create `check-changed.config.ts` at the Git root. Use repository-relative glob patterns and separate executable arguments. Commands run directly without shell expansion. The optional `cwd` resolves from the project root.

```ts
import type { Check } from "@chrislally/check-changed";

export default [
  {
    name: "Web unit tests",
    paths: ["apps/web/src/**", "packages/shared/**", "pnpm-lock.yaml"],
    cwd: "apps/web",
    command: ["pnpm", "test"],
  },
  {
    name: "Docs",
    paths: ["docs/**", "apps/docs/**"],
    command: ["pnpm", "--dir", "apps/docs", "check"],
  },
] satisfies Check[];
```

Run from the root of a trusted checkout. Even a preview executes the TypeScript configuration.

```sh
pnpm exec check-changed --dry-run
pnpm exec check-changed
pnpm exec check-changed origin/main
```

The default includes staged, unstaged and non-ignored untracked files. Deletions count and renames include both paths. Pass a local base ref to also include commits since its merge base with HEAD. The command never fetches. A missing base fails.

All selected commands run sequentially. Any failure produces a nonzero exit after the final check. An empty selection succeeds and reports zero checks.

## TypeScript

Use `changedFiles(root, base?)` for the sorted paths, `selectChecks(files, checks)` for matching rules and `runChecks(root, checks, dryRun?)` for the list of failed check names.
