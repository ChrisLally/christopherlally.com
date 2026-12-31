import { matchesItem } from "~/lib/search";
import { Search } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

export default function CatalogFilters({
  groups,
  children,
}: {
  groups: string[];
  children: ReactNode;
}) {
  const grid = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [empty, setEmpty] = useState(false);
  const options = [
    { value: "", label: "All categories" },
    ...groups.map((value) => ({ value, label: value })),
  ];

  // Keep preview tiles static so filtering never hydrates the entire catalog.
  function filter(text: string, selected: string) {
    setQuery(text);
    setCategory(selected);
    let total = 0;
    for (const group of grid.current!.querySelectorAll<HTMLElement>("[data-category]")) {
      const name = group.dataset.category!;
      let count = 0;
      for (const tile of group.querySelectorAll<HTMLElement>("[data-tile]")) {
        tile.hidden = !matchesItem(tile.textContent ?? "", [name], text, selected);
        if (!tile.hidden) count++;
      }
      group.hidden = count === 0;
      group.querySelector("[data-count]")!.textContent = String(count);
      total += count;
    }
    setEmpty(total === 0);
  }

  return (
    <>
      <div className="my-8 flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={input}
            type="search"
            aria-label="Find a component"
            placeholder="Find a component…"
            className="h-9 pl-9 md:text-sm"
            value={query}
            onChange={(event) => filter(event.target.value, category)}
          />
        </div>
        <Select
          items={options}
          value={category}
          onValueChange={(value) => filter(query, value ?? "")}
        >
          <SelectTrigger
            aria-label="Filter by category"
            className="min-w-40 px-3 text-sm data-[size=default]:h-9"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent align="end" alignItemWithTrigger={false}>
            <SelectGroup>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <div ref={grid}>{children}</div>
      {empty && (
        <p role="status" className="py-10 text-center text-sm text-muted-foreground">
          No matching components.{" "}
          <Button
            variant="link"
            onClick={() => {
              filter("", "");
              input.current?.focus();
            }}
          >
            Clear filters
          </Button>
        </p>
      )}
    </>
  );
}
