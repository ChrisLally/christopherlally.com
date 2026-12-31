---
slug: date-version
description: "Generate UTC date versions with an increasing release number, an optional channel and a SemVer base."
---

# date-version

Generate SemVer prereleases like `0.0.0-20261231.17` or `0.1.18-nightly.20261231.6774`. Requires Node.js 22.18 or newer and has no runtime dependencies.

## Install

Install `@chrislally/date-version` from npm as a development dependency in your project.

```sh
pnpm add -D -E @chrislally/date-version
pnpm exec date-version --help
```

With npm, run `npm install --save-dev --save-exact @chrislally/date-version` and use `npx date-version` in place of `pnpm exec date-version` in the examples.

## CLI

```sh
pnpm exec date-version next
pnpm exec date-version next 0.0.0-20261230.16
pnpm exec date-version next --base 0.1.18 --channel nightly --number 6774
```

`next` prints a version without changing files. Use it when a release script prepares a temporary package for publication.

### Update a manifest

To save a version in a project file, choose the command for your manifest.

```sh
pnpm exec date-version bump package.json
pnpm exec date-version bump plugin.json
```

`bump` reads the previous version from a JSON object, writes the updated manifest and prints the new version. A missing version or the unpublished placeholder `0.0.0` starts a new series at 1. Each subsequent bump uses today's UTC date and increments the counter even across days and years.

The base and optional channel carry over. A channel is a single SemVer identifier. Supply `--number` to use a CI run number. With a previous version, the counter and SemVer precedence must both increase and the date cannot go backwards.

Each package or channel should supply its own previous version. The caller handles release history, concurrent publishers and any Git tag prefix such as `v`.

## JavaScript and TypeScript

```ts
import { compareVersions, nextVersion, parseVersion } from "@chrislally/date-version";

const previous = "0.0.0-20261230.16";
const next = nextVersion(previous, { now: new Date("2026-12-31T12:00:00Z") });
// 0.0.0-20261231.17
parseVersion(next); // { base: "0.0.0", channel: undefined, day: "20261231", number: 17 }
compareVersions(previous, next); // -1
```

`nextVersion` also accepts `base`, `channel` and `number` in the options object. Parsing and comparison accept only date versions.
