---
name: release
description: Choose a release channel, prepare a dry run, or publish a requested Chris Lally tool, site, or downloadable artifact using the project's existing npm, Cloudflare, or GitHub release workflow.
---

# Release a project

Identify what the user wants to ship and how people obtain it. Read the target checkout's instructions, release scripts and deployment configuration. Prefer the project's established release path. Check the branch, revision and local changes that would ship.

## Choose the destination

- For a hosted site, docs, a shadcn registry or a web API, prefer Cloudflare. Serve generated files as static assets. Add Worker code only when requests need runtime behavior. Check the Wrangler config for the account, environment, domain, output folder and any bindings. If Workers Builds already deploys the branch, use that configured path and avoid triggering a second deployment.
- For a CLI or library installed by a package manager, publish to the configured npm registry. Verify the package name, visibility and dist-tag. A documentation site for the package is a separate release.
- For versioned downloads such as frontend ZIPs, use GitHub Releases when the installer or updater expects release assets. Preserve its expected tag, filenames, channel, checksums and signatures. Cloudflare can still run the build.

If the request leaves multiple plausible production destinations, clarify which one before publishing. A request for advice, setup or a preview authorizes no live release. Honor existing authorization for the requested target. Do not implicitly publish sibling packages, push changes or alter DNS.

## Prepare and verify

Run the project's scoped checks and preview the exact artifact. In ChrisLally/christopherlally.com, follow the root README. Use `pnpm release <package> --dry-run` for an npm preview. Check the tarball file list and version. Leave the tracked placeholder version alone. The tools guides and UI registry ship from the christopherlally.com repository.

For an authorized release, run the repository's publisher once. In ChrisLally/christopherlally.com the live npm command is `pnpm release <package>`. If a publish times out or fails, inspect the registry, deployment or GitHub draft before retrying. Never overwrite a published artifact to recover a partial release.

Verify the result through the consumer's path. Check npm's resolved version and run the installed CLI, check the deployed URL and an asset, or verify the downloaded release checksum. Report the version or deployment revision, destination and any verification gaps. Distinguish a successful preview from a live release.
