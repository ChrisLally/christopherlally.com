# [christopherlally.com](https://christopherlally.com)

Personal website, shadcn registry and developer tools.

Built with Astro, TypeScript, WebGL, and Vite+. Hosted on Cloudflare Workers.

## Development

Use Node.js 22.23.4 or newer and the pnpm version pinned in [package.json](package.json).

```sh
pnpm install
pnpm dev
```

Run `pnpm preview:generate` with Google Chrome installed to refresh the social sharing image in `apps/web/public/preview.png`.

## Packages and documentation

Run commands from the workspace root. The site reads the workspace directly during development and builds.

- [UI](packages/ui/README.md) contains the components, hooks and preview examples for [the catalog](https://christopherlally.com/ui). Keep each item's metadata and guide in its `_registry.mdx`. The website builds the shadcn index at `/r/registry.json` and installable items at `/r/{name}.json`.
- [Tools](https://christopherlally.com/tools) are independent npm packages in `packages/`. Each tool's README supplies its guide. Set the frontmatter `slug` to the package directory name, include a short `description` and start the body with the tool name as an H1.
- Edit section introductions in `apps/web/content/docs/{ui,tools}/index.mdx`. Publish the site independently of npm releases.

Run `pnpm --filter @chrislally/fork-sync dev -C /path/to/fork --check` to preview a configured fork from source.

Use `pnpm check:changed --dry-run` to see which checks apply and `pnpm check:changed` to run them. Pass a base ref to include committed changes. The [workspace rules](check-changed.config.ts) run the local [check-changed](packages/check-changed) source without a package build.

## Reference repositories

Run `pnpm sync:repos` to fetch or refresh the repositories in [repo-refs.json](repo-refs.json). Use `pnpm sync:repos --dry-run` to preview destinations or `pnpm sync:repos --repo shadcn` to refresh one reference.

The command runs [repo-refs](packages/repo-refs) directly from source. Treat the git-ignored snapshots in `.repos/<owner>/<repo>` as read-only. Keep project code independent of these local checkouts.

## Releases

See the [release skill](skills/release/SKILL.md) for choosing between npm, Cloudflare and GitHub Releases.

From the workspace root, choose the package to release. Add `--dry-run` to check the build and preview the npm tarball without publishing.

```sh
pnpm release date-version --dry-run
pnpm release date-version
pnpm release fork-sync
```

The release command uses your npm registry and credentials. It runs lint, type checks and tests, looks up the package's published versions, then builds a temporary copy and verifies the CLI version. A live release publishes that copy with public access and the `latest` tag.

### Why release versions stay out of Git

Leave workspace manifests at `0.0.0` with `"private": true` to prevent accidentally publishing the placeholder. The shared release script calls `date-version` directly, so individual tools need neither a bump script nor a dependency on it.

The CLIs embed their version at build time. The script sets the real version in a temporary `.release-*` directory before compiling. Git ignores these generated copies so even an interrupted release leaves no version changes to commit.

The first release uses `0.0.0-YYYYMMDD.1`. Each package has its own counter, which increases across UTC dates. A dry run reserves no number. If another release wins a race, rerun the command to calculate the next version.

## License

The documentation layout adapts [Dithercn](https://github.com/polishedsh/dithercn) under its [MIT license](apps/web/public/dithercn-license.txt).

[MIT](LICENSE)
