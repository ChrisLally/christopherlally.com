const normalize = (value: string) => value.toLowerCase().replaceAll(/[-_]+/g, " ");

export function matchesItem(
  text: string,
  categories: Array<string>,
  query: string,
  category: string,
) {
  if (category && !categories.includes(category)) {
    return false;
  }

  const searchable = normalize([text, ...categories].join(" "));
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((word) => searchable.includes(word));
}

export function sectionGroup(path: string) {
  switch (path.split("/")[1]) {
    case "ui":
      return "Components";
    case "tools":
      return "Tools";
    default:
      return undefined;
  }
}

export function groupSearchResults<T extends { group: string }>(
  entries: Iterable<T>,
  path: string,
) {
  const groups = Array.from(
    Map.groupBy(entries, (entry) => entry.group),
    ([label, items]) => ({
      label,
      items,
    }),
  );
  const preferred = sectionGroup(path);
  const index = groups.findIndex((group) => group.label === preferred);
  if (index > 0) groups.unshift(...groups.splice(index, 1));
  return groups;
}
