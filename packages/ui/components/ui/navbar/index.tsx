import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface NavbarLink {
  label: string;
  href: string;
  current?: "page" | boolean;
  newTab?: boolean;
}

export interface NavbarProps {
  name: string;
  logo?: ReactNode;
  homeHref: string;
  homeCurrent?: boolean;
  links: readonly NavbarLink[];
  leading?: ReactNode;
  children?: ReactNode;
  className?: string;
}

const linkStyle =
  "inline-flex h-8 shrink-0 items-center justify-center rounded-full font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&[aria-current]]:bg-foreground/12 [&[aria-current]]:text-foreground [&[aria-current]]:shadow-[inset_0_0_0_1px_currentColor] [&[aria-current]]:shadow-foreground/10";

export function Navbar({
  name,
  logo,
  homeHref,
  homeCurrent,
  links,
  leading,
  children,
  className,
}: NavbarProps) {
  return (
    <div
      data-slot="navbar"
      className={cn(
        "@container/navbar mx-auto flex h-12 w-full max-w-[46rem] items-center gap-1 rounded-full border border-border bg-background/90 px-1 text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.25)] backdrop-blur-md sm:gap-2 sm:pr-2 sm:pl-3",
        className,
      )}
    >
      <a
        href={homeHref}
        aria-current={homeCurrent ? "page" : undefined}
        className={cn(
          linkStyle,
          "gap-2.5 px-2 text-sm font-semibold text-foreground @xl/navbar:px-3",
        )}
      >
        {logo && (
          <span aria-hidden="true" className="flex shrink-0">
            {logo}
          </span>
        )}
        <span className={logo ? "@max-xl/navbar:sr-only" : "whitespace-nowrap"}>{name}</span>
      </a>
      <nav aria-label="Main" className="flex min-w-0 items-center overflow-x-auto @xl/navbar:gap-1">
        {leading}
        {leading && links.length > 0 && (
          <span
            aria-hidden="true"
            className="mx-1 h-4 w-px shrink-0 bg-foreground/20 @xl/navbar:mx-2"
          />
        )}
        {links.map(({ label, href, current, newTab }) => (
          <a
            key={href}
            href={href}
            target={newTab ? "_blank" : undefined}
            rel={newTab ? "noopener noreferrer" : undefined}
            aria-current={current || undefined}
            className={cn(linkStyle, "min-w-8 px-1 text-[0.8rem] @xl/navbar:px-2")}
          >
            {label}
          </a>
        ))}
      </nav>
      {children && (
        <div className="ml-auto flex shrink-0 items-center @xl/navbar:gap-1">{children}</div>
      )}
    </div>
  );
}
