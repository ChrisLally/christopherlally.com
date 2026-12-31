# Working on the UI registry

Use pnpm and Vite+. Read [the authoring guide](README.md#add-an-item) before adding an item. Keep the UI package private. Chris handles Git writes and deployment unless explicitly requested.

- Keep reusable React components and hooks in `packages/ui`. The catalog, registry endpoints and their tests live in `apps/web`. Use Base UI, the shadcn base-mira conventions, Tailwind CSS 4 and Lucide.
- Add each item in one folder. Keep its metadata in `_registry.mdx` and preview the actual installable source. The catalog and static JSON are derived from those files. Never hand-edit build output or keep a second list.
- Use semantic theme tokens and preserve the consuming project's styles. Keep application state, routing, credentials and business logic out of installable source. Make interactive controls keyboard accessible and give icon-only buttons accessible names.
- From the workspace root, run `pnpm --filter @chrislally/ui check`. For registry changes, run `pnpm exec vp test run apps/web/src/lib/registry.test.ts` and `pnpm --dir apps/web build`. Verify installation in a disposable project and check that the host theme stays intact.
- Treat `.repos/` as read-only reference material. Never import from it. Preserve license notices and attribution for any reused work.
