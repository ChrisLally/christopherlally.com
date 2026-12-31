import { List } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "~/components/ui/dropdown-menu";

export default function ContentsMenu({
  headings,
}: {
  headings: { title: string; url: string; depth: number }[];
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" className="mt-6 xl:hidden" />}>
        <List /> On this page
      </DropdownMenuTrigger>
      <DropdownMenuContent className="max-h-[70svh]">
        {headings.map((item) => (
          <DropdownMenuItem
            key={item.url}
            render={<a href={item.url} />}
            nativeButton={false}
            data-depth={item.depth}
            className="data-[depth=3]:pl-6 data-[depth=4]:pl-8"
          >
            {item.title}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
