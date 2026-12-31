import { BookOpen, Box, House } from "lucide-react";
import { LogoMenu } from "@/components/ui/logo-menu";

export default function Preview() {
  return (
    <div className="my-6 flex min-h-44 items-center justify-center rounded-xl border bg-card text-card-foreground">
      <LogoMenu
        name="Acme"
        logo={<Box size={24} />}
        links={[
          { label: "Home", href: "/", icon: <House /> },
          { label: "Usage", href: "#usage", icon: <BookOpen /> },
          { label: "GitHub", href: "https://github.com/ChrisLally/christopherlally.com/tree/main/packages/ui", external: true },
        ]}
      />
    </div>
  );
}
