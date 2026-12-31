"use client";

import { Menu } from "@base-ui/react/menu";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { useState, type ReactNode } from "react";

export interface LogoMenuLink {
  label: string;
  href: string;
  icon?: ReactNode;
  external?: boolean;
}

export interface LogoMenuProps {
  name: string;
  logo: ReactNode;
  links: readonly LogoMenuLink[];
}

export function LogoMenu({ name, logo, links }: LogoMenuProps) {
  // Keep the trigger above the blur until the exit transition finishes.
  const [raised, setRaised] = useState(false);
  return (
    <Menu.Root
      onOpenChange={(open) => {
        if (open) setRaised(true);
      }}
      onOpenChangeComplete={(open) => {
        if (!open) setRaised(false);
      }}
    >
      <Menu.Trigger
        data-logo-active={raised ? "" : undefined}
        aria-label={`${name} navigation`}
        className="group relative inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-lg font-semibold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background data-logo-active:z-50 pointer-coarse:min-h-11"
      >
        <span aria-hidden="true" className="flex shrink-0 items-center">
          {logo}
        </span>
        {name}
        <ChevronDown
          aria-hidden="true"
          size={14}
          className="text-muted-foreground opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 group-data-popup-open:rotate-180 group-data-popup-open:opacity-100 motion-safe:transition-[opacity,rotate] motion-safe:duration-200 motion-safe:ease-out pointer-coarse:opacity-100"
        />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Backdrop className="fixed inset-0 z-40 bg-background/50 backdrop-blur-sm motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-out motion-safe:data-starting-style:opacity-0 motion-safe:data-ending-style:opacity-0 motion-safe:data-ending-style:duration-150" />
        <Menu.Positioner align="start" sideOffset={10} className="z-50">
          <Menu.Popup
            aria-label={`${name} links`}
            className="max-h-[var(--available-height)] w-52 max-w-[var(--available-width)] overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg outline-none origin-[var(--transform-origin)] motion-safe:transition-[opacity,scale] motion-safe:duration-200 motion-safe:ease-out motion-safe:data-starting-style:scale-95 motion-safe:data-starting-style:opacity-0 motion-safe:data-ending-style:scale-95 motion-safe:data-ending-style:opacity-0 motion-safe:data-ending-style:duration-150 motion-safe:data-ending-style:ease-in"
          >
            {links.map(({ label, href, icon, external }) => (
              <Menu.LinkItem
                key={href}
                href={href}
                label={label}
                closeOnClick
                className="flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-inherit no-underline outline-none motion-safe:transition-colors motion-safe:duration-100 data-highlighted:bg-accent data-highlighted:text-accent-foreground pointer-coarse:min-h-11"
              >
                {icon && (
                  <span aria-hidden="true" className="shrink-0 [&_svg]:size-4">
                    {icon}
                  </span>
                )}
                {label}
                {external && (
                  <ArrowUpRight
                    aria-hidden="true"
                    size={14}
                    className="ml-auto text-muted-foreground"
                  />
                )}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
