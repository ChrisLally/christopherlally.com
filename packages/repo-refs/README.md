---
slug: repo-refs
description: "Keep shallow GitHub checkouts in .repos for local reference, with branch, tag and sparse directory selection."
---

# repo-refs

Keep source code you consult alongside your project. Commit the list of references and let each contributor or coding agent fetch local copies on demand.

## Install

Requires Node.js 22.18 or newer and Git 2.38 or newer.

```sh
pnpm add -D -E @chrislally/repo-refs
```

With npm, run `npm install --save-dev --save-exact @chrislally/repo-refs` and use `npx repo-refs` in place of `pnpm exec repo-refs`.

## Choose references

Add `/.repos/` to your project's `.gitignore`. Create `repo-refs.json` at the project root.

```json
{
  "ui": {
    "repository": "shadcn-ui/ui",
    "branch": "main"
  },
  "react": {
    "repository": "facebook/react",
    "tag": "v19.0.0",
    "sparse": ["packages/react"]
  }
}
```

Each key is an ID for `--repo`. Use a GitHub `owner/name` and exactly one branch or tag. A tag follows the commit currently named by that tag. Each repository can appear once. For a public gist, set `repository` to its full `https://gist.github.com/owner/id` URL.

Use `sparse` to fetch selected directories. Git cone mode also includes files at the root and along the path to each directory. Omit the field to restore the full tree.

## Sync

```sh
pnpm exec repo-refs --dry-run
pnpm exec repo-refs --repo ui
pnpm exec repo-refs
```

The preview validates the configuration and prints the requested refs and destinations without contacting GitHub. The second command fetches just `.repos/shadcn-ui/ui`. The last syncs every entry, up to eight at once. Use `-C path/to/project` to select another project.

For a shorter command, add `"sync:repos": "repo-refs"` to your project's `scripts` in `package.json`. Then run `pnpm sync:repos --repo ui`.

## Refresh and troubleshoot

Each checkout has a detached HEAD and depth-one history. Treat it as read-only. Sync fetches the configured ref again and reports whether the commit changed. It doesn't install dependencies, push commits or remove checkouts when you delete entries.

If a reference has tracked edits, non-ignored untracked files or a different origin, inspect the directory and move any work you need elsewhere before retrying. A failed checkout leaves other entries free to sync. The command exits nonzero if any entry failed.

## TypeScript

Projects that already track repositories in a catalog can pass the same configuration directly.

```ts
import { syncRefs } from "@chrislally/repo-refs";

const results = await syncRefs(process.cwd(), {
  ui: { repository: "shadcn-ui/ui", branch: "main" },
});

for (const result of results) {
  if (result.status === "failed") throw new Error(result.error);
  console.log(result.id, result.status, result.path);
}
```

The optional third argument accepts `repo` and `dryRun`. Configuration errors reject the call. Individual Git failures appear in the results.
