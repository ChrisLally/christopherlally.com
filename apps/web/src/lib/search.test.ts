import { expect, it } from "vite-plus/test";
import { groupSearchResults, matchesItem } from "./search";

const matches = (query: string, category = "") =>
  matchesItem("logo-menu Project links", ["Navigation"], query, category);

it("matches words from the name, description and categories in any order", () => {
  expect(matches("")).toBe(true);
  expect(matches("  LINKS  logo   nav ", "Navigation")).toBe(true);
  expect(matches("Logo Menu")).toBe(true);
  expect(matches("logo-menu", "Forms")).toBe(false);
  expect(matches("logo dialog")).toBe(false);
});

it("prioritizes the current section while preserving all matches and their order within groups", () => {
  const hits = [
    { group: "Documentation", title: "UI" },
    { group: "Tools", title: "fork-sync" },
    { group: "Components", title: "Navbar" },
    { group: "Tools", title: "date-version" },
  ];
  const titles = (path: string) =>
    groupSearchResults(hits, path).flatMap((group) => group.items.map((item) => item.title));
  expect(titles("/")).toEqual(["UI", "fork-sync", "date-version", "Navbar"]);
  for (const path of ["/ui", "/ui/navbar"]) {
    expect(titles(path)).toEqual(["Navbar", "UI", "fork-sync", "date-version"]);
  }
  for (const path of ["/tools", "/tools/fork-sync"]) {
    expect(titles(path)).toEqual(["fork-sync", "date-version", "UI", "Navbar"]);
  }
  expect(groupSearchResults(hits.slice(0, 1), "/tools")).toEqual([
    { label: "Documentation", items: [hits[0]] },
  ]);
});
