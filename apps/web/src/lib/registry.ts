import { z } from "astro/zod";
import { registryItemSchema, registrySchema } from "shadcn/schema";
const namespace = "@chrislally";

const frontmatter = z.strictObject({
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  categories: z.array(z.string()).optional(),
  dependencies: z.array(z.string()).optional(),
  registryDependencies: z.array(z.string()).optional(),
});

export function parseMetadata(path: string, value: unknown) {
  const result = frontmatter.safeParse(value);
  if (!result.success) {
    throw new Error(`Invalid registry metadata in ${path}: ${result.error.message}`);
  }
  return result.data;
}
const kinds = {
  ui: { type: "registry:ui", extension: "tsx" },
  hooks: { type: "registry:hook", extension: "ts" },
} as const;

export function buildRegistry(
  site: string,
  docs: Record<string, ReturnType<typeof parseMetadata>>,
  sources: Record<string, string>,
) {
  const names = new Set<string>();
  const items = Object.entries(docs)
    .map(([path, meta]) => {
      const [name] = path.split("/").slice(-2);
      if (!/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(name) || name === "registry" || names.has(name)) {
        throw new Error(`Invalid, reserved or duplicate registry name in ${path}`);
      }
      names.add(name);
      const base = path.replace(/_registry\.mdx$/, "index");
      if (base + ".tsx" in sources && base + ".ts" in sources) {
        throw new Error(`Duplicate entries for ${name}`);
      }
      const folder = base + ".tsx" in sources ? "ui" : "hooks";
      const { type, extension } = kinds[folder];
      const filename = `${name}.${extension}`;
      const source = `${base}.${extension}`;
      const content = sources[source];
      if (!content?.trim()) {
        throw new Error(`Missing source for ${path}`);
      }
      const item = registryItemSchema.parse({
        ...meta,
        name,
        type,
        files: [{ type, path: `${folder}/${filename}`, content }],
      });
      return { path, item };
    })
    .sort((a, b) => a.item.name.localeCompare(b.item.name));

  for (const source of Object.keys(sources)) {
    if (/\/index\.tsx?$/.test(source) && !docs[source.replace(/index\.tsx?$/, "_registry.mdx")]) {
      throw new Error(`Missing _registry.mdx for ${source}`);
    }
  }

  for (const { item } of items) {
    item.registryDependencies = item.registryDependencies?.map((dep) => {
      if (!dep.startsWith(namespace + "/")) {
        return dep;
      }
      const name = dep.slice(namespace.length + 1);
      if (!names.has(name) || name === item.name) {
        throw new Error(`Invalid dependency ${dep} in ${item.name}`);
      }
      return `${site}/r/${name}.json`;
    });
  }
  const index = registrySchema.parse({
    name: namespace,
    homepage: site,
    items: items.map(({ item }) => ({
      ...item,
      files: item.files?.map(({ type, path }) => ({ type, path })),
    })),
  });
  return { items, index };
}
