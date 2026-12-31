import { z } from "astro/zod";
import { pageSchema } from "fumadocs-core/source/schema";
import { defineCollection } from "astro:content";
import { metaLoader, pageLoader } from "@fumadocs/astro/loaders";

const schema = pageSchema.extend({
  title: z.string().min(1),
  categories: z.array(z.string()).optional(),
});
export const collections = {
  docs: defineCollection({ loader: pageLoader(), schema }),
  ui: defineCollection({
    loader: pageLoader("ui"),
    schema,
  }),
  meta: defineCollection({ loader: metaLoader() }),
};
