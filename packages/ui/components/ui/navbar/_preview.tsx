import { Button } from "@base-ui/react/button";
import { Moon, Search, Sun } from "lucide-react";
import { Navbar } from "@/components/ui/navbar";

const links = [
  {
    label: "X",
    href: "https://x.com/ChrisLally",
    path: "M3 3h5.6L21 21h-5.6L3 3Zm0 18 7.65-8.75M21 3l-7.6 8.7",
  },
  {
    label: "GitHub",
    href: "https://github.com/ChrisLally",
    path: "M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.23.75-.53v-2.05c-3.06.67-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.61-1.22-1.61-1-.69.08-.68.08-.68 1.1.08 1.69 1.14 1.69 1.14.98 1.68 2.58 1.19 3.21.91.1-.71.39-1.19.7-1.46-2.44-.28-5.01-1.22-5.01-5.44 0-1.2.43-2.18 1.13-2.95-.12-.28-.49-1.4.11-2.91 0 0 .92-.3 3.02 1.13a10.5 10.5 0 0 1 5.5 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.51.23 2.63.11 2.91.7.77 1.13 1.75 1.13 2.95 0 4.23-2.57 5.15-5.02 5.43.4.35.75 1.02.75 2.06v3c0 .3.2.64.76.53A11 11 0 0 0 12 1Z",
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/clally",
    path: "M4 2h16a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm1.1 7.3h3V19h-3Zm1.5-4.8a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Zm3.6 4.8h2.9v1.33C14.53 8 19 8.3 19 12.95V19h-3v-5.3c0-2.6-2.8-2.5-2.8 0V19h-3Z",
  },
];

const control =
  "inline-flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full text-[0.8rem] font-medium text-muted-foreground hover:bg-accent hover:text-foreground";

export default function Preview() {
  return (
    <div className="@container/preview my-6 flex min-h-44 w-full items-center justify-center overflow-hidden rounded-xl border bg-card px-3">
      <div className="w-full shrink-0 inert:@max-[23rem]/preview:w-[250%] inert:@max-[23rem]/preview:scale-40">
        <Navbar
          name="Chris Lally"
          logo={
            <svg viewBox="-4 -4 64 64" fill="currentColor" className="size-6">
              <circle cx="44.89" cy="42.39" r="6.55" />
              <circle cx="30.77" cy="48.00" r="6.55" />
              <circle cx="16.78" cy="42.06" r="6.55" />
              <circle cx="11.00" cy="28.00" r="6.55" />
              <circle cx="16.78" cy="13.94" r="6.55" />
              <circle cx="30.77" cy="8.00" r="6.55" />
              <circle cx="44.89" cy="13.61" r="6.55" />
            </svg>
          }
          homeHref="/"
          leading={
            <Button popoverTarget="menu" className={control + " px-1 @xl/navbar:px-2"}>
              About
            </Button>
          }
          links={[
            { label: "UI", href: "/ui", current: true },
            { label: "Tools", href: "/tools" },
          ]}
          className="[&_a]:no-underline"
        >
          <Button
            aria-label="Search components and docs"
            className={control + " gap-2 @xl/navbar:bg-foreground/[0.06] @xl/navbar:px-3"}
            onClick={() => document.getElementById("site-search-trigger")?.click()}
          >
            <Search size={15} />
            <span className="hidden @xl/navbar:inline">Search</span>
            <kbd className="hidden rounded border px-1 font-mono text-xs @xl/navbar:inline">/</kbd>
          </Button>
          {links.map(({ label, href, path }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={label}
              className={control + " @max-[28rem]/navbar:hidden"}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 fill-current">
                {label === "X" ? (
                  <path d={path} fill="none" stroke="currentColor" strokeWidth="1.8" />
                ) : (
                  <path d={path} fillRule="evenodd" />
                )}
              </svg>
            </a>
          ))}
          <Button
            aria-label="Toggle color theme"
            className={control}
            onClick={() => document.getElementById("site-theme-trigger")?.click()}
          >
            <Sun size={16} className="hidden dark:block" />
            <Moon size={16} className="dark:hidden" />
          </Button>
        </Navbar>
      </div>
    </div>
  );
}
