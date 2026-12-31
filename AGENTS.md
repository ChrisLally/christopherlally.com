# Working on christopherlally.com

This workspace contains Chris Lally's website, shadcn registry and developer tools.
See the [README](README.md) for setup, local development and release commands.

## Engineering principles

- Choose the simplest design that meets the current need. Extract shared code when
  callers need the same behavior.
- Keep one authoritative source for each piece of configuration, content or behavior.
  Derive indexes, previews and published artifacts from that source.
- Report invalid input and missing configuration with actionable errors. Avoid
  silent fallbacks and speculative compatibility layers.
- Finish replacements by updating callers, tests and documentation together.
  Remove superseded code and dependencies within the scope of the change.
- Use TypeScript and prefer inferred types where clear. Validate data at external
  boundaries. Keep CLI wrappers thin so libraries and commands share behavior.

## Workspace boundaries

- `apps/web/` owns the Astro website, navigation, search, catalogs and registry routes.
- `packages/` contains independent tools and the private UI registry source.
  Keep site-specific routing, branding and application state in the website.
- `scripts/` holds workspace automation. Reuse the existing package APIs here.
- `skills/` holds agent workflows. Link each skill from `.agents/skills/` using
  a relative symlink so the instructions have a single source.
- Manage reference checkouts through [repo-refs.json](repo-refs.json) and
  `pnpm sync:repos`. Treat `.repos/` as read-only. Keep builds independent of
  those checkouts and preserve licenses and attribution when reusing work.

## Documentation and UI

- Each tool's README is also its public guide. Follow the
  [documentation conventions](README.md#packages-and-documentation) and write
  for someone installing and using the package.
- Keep UI guides and metadata in the item's `_registry.mdx`. Read the
  [UI instructions](packages/ui/AGENTS.md) before changing registry items.
- Use Base UI, shadcn, Tailwind CSS and Lucide. Reuse existing components and
  semantic theme tokens. Preserve keyboard navigation, visible focus and
  accessible names for controls.
- Check narrow layouts and both color schemes for visual changes. Respect
  reduced motion and avoid rendering animations while they are offscreen.

## Verification

- Use the Node.js and pnpm versions specified in [package.json](package.json).
  Use Vite+ for formatting, linting and tests.
- Run `pnpm check:changed --dry-run` to inspect the selected checks and
  `pnpm check:changed` to run them. See [the selection rules](check-changed.config.ts).
- Add focused tests for changed behavior and bug fixes. If the selection misses
  an affected path, run the relevant package checks directly.
- Report what you verified and any gaps, including visual checks you could not run.

## Git and releases

Chris handles Git writes, publishing and deployment unless he explicitly asks
you to perform them. Preserve unrelated changes and keep credentials out of
source, logs and documentation.

Follow the [release skill](skills/release/SKILL.md) for the requested target.
The npm release script uses `date-version` to assign versions in a temporary
copy. Keep workspace manifests private at `0.0.0` and skip manual version bumps.
Publishing a tool and deploying the website are separate operations.

## Agent instructions

Keep workspace-wide conventions here. Put directory-specific instructions in
a nested `AGENTS.md`. Every `AGENTS.md` must have a sibling `CLAUDE.md` that
is a relative symlink to `AGENTS.md`. Edit the target file directly.
