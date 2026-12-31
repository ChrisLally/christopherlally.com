import { Moon, Sun } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "~/components/ui/tooltip";

export default function ThemeToggle() {
  return (
    <TooltipProvider delay={400}>
      <Tooltip>
        <TooltipTrigger
          id="site-theme-trigger"
          render={
            <Button
              variant="ghost"
              size="icon-lg"
              className="rounded-full"
              aria-label="Toggle color theme"
            />
          }
          onClick={() => {
            const dark = document.documentElement.classList.toggle("dark");
            localStorage.setItem("docs-theme", dark ? "dark" : "light");
          }}
        >
          <Moon className="dark:hidden" />
          <Sun className="hidden dark:block" />
        </TooltipTrigger>
        <TooltipContent>Toggle color theme</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
