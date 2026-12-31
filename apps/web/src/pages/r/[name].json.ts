import type { APIRoute } from "astro";
import { parse } from "yaml";
import { buildRegistry, parseMetadata } from "../../lib/registry";

export function getStaticPaths() {
  const guides = import.meta.glob<string>("../../../../../packages/ui/{components/ui,hooks}/*/_registry.mdx", {
    eager: true,
    query: "?raw",
    import: "default",
  });
  const entries = import.meta.glob<string>("../../../../../packages/ui/{components/ui,hooks}/*/index.{ts,tsx}", {
    eager: true,
    query: "?raw",
    import: "default",
  });
  const docs: Record<string, ReturnType<typeof parseMetadata>> = {};
  for (const [path, guide] of Object.entries(guides)) {
    const metadata = /^---\r?\n([\s\S]+?)\r?\n---\r?\n/.exec(guide);
    if (!metadata) {
      throw new Error("Missing registry frontmatter in " + path);
    }
    docs[path] = parseMetadata(path, parse(metadata[1]));
  }
  const catalog = buildRegistry(new URL(import.meta.env.SITE).origin, docs, entries);
  return [
    {
      params: { name: "registry" },
      props: { data: { $schema: "https://ui.shadcn.com/schema/registry.json", ...catalog.index } },
    },
    ...catalog.items.map(({ item }) => ({
      params: { name: item.name },
      props: { data: { $schema: "https://ui.shadcn.com/schema/registry-item.json", ...item } },
    })),
  ];
}
export const GET: APIRoute = ({ props }) => Response.json(props.data);
