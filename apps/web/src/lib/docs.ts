import { sectionGroup } from "./search";
import { getCollection } from "astro:content";
import { toFumadocsSource } from "@fumadocs/astro/source";
import type { MarkdownInstance } from "astro";
import { structure } from "fumadocs-core/mdx-plugins/remark-structure";
import { loader } from "fumadocs-core/source";

const ui = await getCollection("ui");
const pages = toFumadocsSource(
  [...(await getCollection("docs")), ...ui],
  await getCollection("meta"),
);
for (const file of pages.files) {
  if (file.path.endsWith("/_registry.mdx"))
    file.path = "ui/" + file.path.split("/").at(-2) + "/index.mdx";
}

const guides = import.meta.glob<MarkdownInstance<{ slug: string; description: string }>>(
  ["../../../../packages/*/README.md", "!../../../../packages/ui/README.md"],
  { eager: true },
);
for (const [path, guide] of Object.entries(guides)) {
  const { slug, description } = guide.frontmatter;
  const headings = guide.getHeadings();
  const raw = guide.rawContent();
  const title = /^\s*# ([^\n]+)\n/.exec(raw);
  if (
    !slug ||
    slug !== path.split("/").at(-2) ||
    slug === "index" ||
    !description?.trim() ||
    !title
  )
    throw new Error("Expected a matching slug, description and H1 in " + path);
  const markdown = raw.slice(title[0].length);
  const structuredData = structure(markdown);
  pages.files.push({
    type: "page",
    path: "tools/" + slug + ".md",
    data: {
      title: title[1].trim(),
      description,
      structuredData: async () => structuredData,
      getText: async () => markdown,
      load: async () => ({
        body: guide.Content,
        toc: headings.map(({ depth, slug, text }) => ({ depth, url: "#" + slug, title: text })),
        structuredData,
      }),
    },
  });
}
export const source = loader(pages, { baseUrl: "/" });

export function searchEntries() {
  return source
    .getPages()
    .map(({ url, data }) => ({
      url,
      title: data.title,
      description: data.description ?? "",
      group: (url.split("/").length > 2 ? sectionGroup(url) : undefined) ?? "Documentation",
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}
