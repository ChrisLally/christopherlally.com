import { Autocomplete } from "@base-ui/react/autocomplete";
import { useStaticSearch } from "fumadocs-core/search/client";
import { BookOpen, CornerDownLeft, Layers, Search, Terminal } from "lucide-react";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { Dialog, DialogTrigger, DialogContent, DialogTitle } from "~/components/ui/dialog";
import { Button } from "~/components/ui/button";
import type { searchEntries } from "~/lib/docs";
import { groupSearchResults } from "~/lib/search";
import { cn } from "@chrislally/ui/lib/utils";

type Entry = Awaited<ReturnType<typeof searchEntries>>[number];
const previews = new Map(
  Object.entries(
    import.meta.glob<{ default: ComponentType }>(
      "../../../../../packages/ui/{components/ui,hooks}/*/_preview.tsx",
    ),
  ).map(([path, load]) => ["/ui/" + path.split("/").at(-2), lazy(load)] as const),
);

// Adapted from Dithercn's command menu (public/dithercn-license.txt).
const caption = "text-muted-foreground font-mono text-[0.7rem] tracking-wide uppercase";
const keyStyle =
  "inline-flex h-5 min-w-5 items-center justify-center rounded border px-1 font-mono text-[0.7rem] text-foreground/70";

function Plate({ entry, small = false }: { entry: Entry; small?: boolean }) {
  const path = entry.url.split("#")[0]!;
  const Preview = previews.get(path);
  const Icon = path === "/tools" ? Terminal : path.startsWith("/ui") ? Layers : BookOpen;
  const icon = <Icon size={small ? 16 : 32} className="relative text-foreground/80" />;
  return (
    <div
      inert
      aria-hidden="true"
      className={cn(
        "relative flex shrink-0 items-center justify-center overflow-hidden bg-accent/50 ring-1 ring-border/70",
        small ? "h-8 w-11 rounded-md" : "aspect-[4/3] w-full rounded-xl",
      )}
    >
      <span className="absolute inset-0 bg-[radial-gradient(currentColor_0.6px,transparent_0.8px)] bg-size-[4px_4px] opacity-15" />
      {Preview ? (
        <Suspense fallback={icon}>
          <div
            className={cn(
              "relative shrink-0 [&>div]:m-0 [&>div]:min-h-0 [&>div]:border-0 [&>div]:bg-transparent",
              small ? "scale-[0.35] text-base" : "text-lg",
              path === "/ui/navbar" && (small ? "w-[22rem] scale-[0.12]" : "w-full"),
            )}
          >
            <Preview />
          </div>
        </Suspense>
      ) : (
        icon
      )}
    </div>
  );
}

export default function DocsSearch({ entries, path }: { entries: Entry[]; path: string }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { search, onSearchChange, data, isLoading, error } = useStaticSearch({
    from: "/search.json",
  });
  const groups = useMemo(() => {
    if (!open) return [];
    const query = search.trim().toLowerCase();
    const matches = new Map<string, Entry>();
    for (const entry of entries) {
      if (
        [entry.title, entry.group, entry.url, entry.url.replaceAll("-", " ")].some((text) =>
          text.toLowerCase().includes(query),
        )
      )
        matches.set(entry.url, entry);
    }
    if (query && data?.query === search) {
      for (const result of data.items.flatMap((item) =>
        item.type === "table" ? item.rows : [item],
      )) {
        if (matches.has(result.url)) continue;
        const entry =
          entries.find((item) => item.url === result.url) ??
          entries.find((item) => item.url === result.url.split("#")[0]);
        if (!entry) continue;
        const heading = data.items.find(
          (item) => item.type === "heading" && item.url === result.url,
        );
        matches.set(result.url, {
          ...entry,
          url: result.url,
          title:
            heading?.type === "heading" && result.url !== entry.url
              ? entry.title + " · " + heading.content
              : entry.title,
          description: result.type === "text" ? result.content : entry.description,
        });
      }
    }
    return groupSearchResults(matches.values(), path);
  }, [open, entries, search, data, path]);
  const active =
    groups.flatMap((group) => group.items).find((item) => item.url === selected) ??
    groups[0]?.items[0];

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.repeat) return;
      const mod = event.metaKey || event.ctrlKey;
      if (!(mod && event.key.toLowerCase() === "k") && !(event.key === "/" && !mod)) return;
      if (
        event.target instanceof HTMLElement &&
        (event.target.isContentEditable ||
          event.target.closest("input,textarea,select,[role=combobox]"))
      )
        return;
      event.preventDefault();
      document.querySelector<HTMLElement>(":popover-open")?.hidePopover();
      setOpen((value) => !value);
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
  }, []);

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      onOpenChangeComplete={(visible) => {
        if (!visible) {
          onSearchChange("");
          setSelected("");
        }
      }}
    >
      <DialogTrigger
        id="site-search-trigger"
        aria-label="Search components and docs"
        aria-keyshortcuts="Meta+K Control+K /"
        render={
          <Button
            variant="ghost"
            size="lg"
            className="gap-2 rounded-full text-sm text-muted-foreground max-md:size-8 max-md:p-0 md:bg-foreground/[0.06] md:px-3"
          />
        }
      >
        <Search />
        <span className="max-md:sr-only">Search</span>
        <kbd className={cn(keyStyle, "max-md:hidden")}>/</kbd>
      </DialogTrigger>
      <DialogContent
        initialFocus={input}
        showCloseButton={false}
        className="top-[min(14vh,6rem)] translate-y-0 gap-0 overflow-hidden rounded-[20px] p-0 shadow-[0_24px_64px_-16px_rgb(0_0_0/0.5)] duration-0 sm:max-w-3xl"
      >
        <DialogTitle className="sr-only">Search components and docs</DialogTitle>
        <Autocomplete.Root
          inline
          open
          autoHighlight="always"
          keepHighlight
          items={groups}
          filter={null}
          itemToStringValue={(entry) => entry.title}
          onItemHighlighted={(entry) => setSelected(entry?.url ?? "")}
          value={search}
          onValueChange={(value) => {
            onSearchChange(value);
            setSelected("");
          }}
        >
          <div className="flex h-14 items-center gap-3 border-b px-5">
            <Search size={18} className="shrink-0 text-muted-foreground" />
            <Autocomplete.Input
              ref={input}
              aria-label="Search components and docs"
              placeholder="Search components and docs"
              className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div className="flex h-[min(26rem,58dvh)] min-h-0">
            <Autocomplete.List className="min-w-0 flex-1 scroll-pt-10 scroll-pb-2 overflow-y-auto overscroll-contain px-2 pb-2">
              {groups.map((group) => (
                <Autocomplete.Group key={group.label} items={group.items}>
                  <Autocomplete.GroupLabel className={cn(caption, "px-3 pt-4 pb-1.5")}>
                    {group.label}
                  </Autocomplete.GroupLabel>
                  <Autocomplete.Collection>
                    {(entry: Entry) => (
                      <Autocomplete.Item
                        key={entry.url}
                        value={entry}
                        onClick={() => {
                          setOpen(false);
                          window.location.assign(entry.url);
                        }}
                        className="group/item flex h-12 cursor-pointer items-center gap-3 rounded-lg px-2 text-[0.9rem] text-foreground/80 outline-none data-highlighted:bg-foreground/[0.07] data-highlighted:text-foreground"
                      >
                        <Plate entry={entry} small />
                        <span className="truncate">{entry.title}</span>
                        <kbd
                          className={cn(
                            keyStyle,
                            "ml-auto hidden md:group-data-highlighted/item:inline-flex",
                          )}
                        >
                          <CornerDownLeft size={12} />
                        </kbd>
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              ))}
              {error && (
                <p role="alert" className="p-4 text-sm">
                  Full-text search failed. Reload to try again.
                </p>
              )}
              {!active && !error && (
                <p role="status" className="py-14 text-center text-sm text-muted-foreground">
                  {isLoading ? "Searching…" : "No matches. Try a component or tool name."}
                </p>
              )}
            </Autocomplete.List>
            {active && (
              <aside
                aria-hidden="true"
                className="hidden w-[42%] shrink-0 flex-col gap-4 overflow-y-auto border-l p-4 md:flex"
              >
                <Plate entry={active} />
                <div className="flex flex-col gap-1.5 px-1">
                  <span className={caption}>{active.group}</span>
                  <span className="text-base font-medium tracking-tight">{active.title}</span>
                  <p className="line-clamp-4 text-sm text-pretty text-muted-foreground">
                    {active.description}
                  </p>
                </div>
              </aside>
            )}
          </div>
        </Autocomplete.Root>
        <div className="hidden h-11 items-center gap-4 border-t px-5 font-mono text-[0.7rem] text-muted-foreground md:flex">
          <span className="flex items-center gap-1.5">
            <kbd className={keyStyle}>↑</kbd>
            <kbd className={keyStyle}>↓</kbd> Navigate
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className={keyStyle}>
              <CornerDownLeft size={12} />
            </kbd>{" "}
            Open
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className={keyStyle}>esc</kbd> Close
          </span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
