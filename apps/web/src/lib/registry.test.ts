import { expect, it } from "vite-plus/test";
import { buildRegistry, parseMetadata } from "./registry";
const site = "https://example.com";

const title = "Status";
const meta = { title, description: "Service status" };
const docs = {
  "ui/status/_registry.mdx": {
    ...meta,
    registryDependencies: ["button", "@chrislally/use-status"],
  },
  "ui/use-status/_registry.mdx": { ...meta, title: "Use status" },
};
const sources = {
  "ui/status/index.tsx": "export function Status() { return null }",
  "ui/status/_preview.tsx": "preview only",
  "ui/use-status/index.ts": "export function useStatus() { return true }",
};

it("publishes only entry files and keeps the directory index free of source", () => {
  const { index, items } = buildRegistry(site, docs, sources);
  expect(index.items.map((item) => item.name)).toEqual(["status", "use-status"]);
  expect(index.items[0].files).toEqual([{ type: "registry:ui", path: "ui/status.tsx" }]);
  expect(items[0].item.files).toEqual([
    {
      type: "registry:ui",
      path: "ui/status.tsx",
      content: sources["ui/status/index.tsx"],
    },
  ]);
  expect(items[0].item.registryDependencies).toEqual(["button", site + "/r/use-status.json"]);
  expect(items[1].item.files?.[0].path).toBe("hooks/use-status.ts");
});

it("rejects incomplete items and dangling dependencies", () => {
  expect(() => buildRegistry(site, {}, sources)).toThrow(/Missing _registry/);
  expect(() => buildRegistry(site, docs, {})).toThrow(/Missing source/);
  expect(() =>
    buildRegistry(
      site,
      {
        ...docs,
        "ui/status/_registry.mdx": {
          ...meta,
          registryDependencies: ["@chrislally/absent"],
        },
      },
      sources,
    ),
  ).toThrow(/Invalid dependency/);
});

it("protects the shared URL space across item types and the index", () => {
  expect(() =>
    buildRegistry(site, docs, { ...sources, "ui/status/index.ts": "duplicate" }),
  ).toThrow(/Duplicate/);
  expect(() => buildRegistry(site, { "ui/registry/_registry.mdx": meta }, sources)).toThrow(
    /reserved/,
  );
});

it("rejects metadata that could substitute the published files or inject a theme", () => {
  for (const key of ["files", "cssVars", "css"]) {
    expect(() => parseMetadata("ui/status/_registry.mdx", { ...meta, [key]: {} })).toThrow(
      /Invalid registry metadata/,
    );
  }
});
