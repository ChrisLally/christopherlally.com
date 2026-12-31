# UI

Reusable React components and hooks for the [UI catalog](https://christopherlally.com/ui). The [web app](../../apps/web) builds the catalog and shadcn registry directly from this private package.

From the workspace root, run `pnpm dev` to preview edits and `pnpm --filter @chrislally/ui check` to check types.

## Install from the registry

In a shadcn project, add the following entry to the existing `registries` object in `components.json`.

```json
{
  "registries": {
    "@chrislally": "https://christopherlally.com/r/{name}.json"
  }
}
```

Choose a published name from [the catalog](https://christopherlally.com/ui) and run `pnpm dlx shadcn@latest add @chrislally/<name>`.

## Add an item

Use a unique lowercase kebab-case directory name. The name determines the catalog route, registry URL and installed filename. Each directory has one installable entry point.

| Kind      | Directory under `packages/ui` | Entry       | Default install location   |
| --------- | ----------------------------- | ----------- | -------------------------- |
| Component | `components/ui/<name>/`       | `index.tsx` | `components/ui/<name>.tsx` |
| Hook      | `hooks/<name>/`               | `index.ts`  | `hooks/<name>.ts`          |

Place `_registry.mdx` beside the entry. Provide a title, description and any dependencies. Optional `categories` supply catalog filters. The catalog uses `_preview.tsx` as a static thumbnail when present. For example, a component that uses a shadcn button and Lucide could start with this file.

```mdx
---
title: Example action
categories: [Actions]
description: Run an action from an icon button.
dependencies:
  - lucide-react
registryDependencies:
  - button
---

import Preview from "./_preview.tsx";

<Preview client:visible />
```

Use `dependencies` for npm packages and `registryDependencies` for shadcn items. Reference another local item as `@chrislally/<name>`. The build resolves that reference to its hosted URL. Install any dependencies needed to compile the examples in the UI workspace as well.

Use the same imports as the consuming project, such as `@/components/ui/example-action`, `@/hooks/use-example` and `@/lib/utils`. The directory entry resolves locally, and shadcn adapts the import to the consumer's aliases. Keep helpers in the entry or declare a separate registry dependency. Only the entry file ships. A preview can import the real component and supply its own fixtures.

The build discovers each MDX file automatically, generates its catalog page and emits `/r/<name>.json` plus the shared `/r/registry.json`. Changes become public when the site is deployed. No npm release is needed.
