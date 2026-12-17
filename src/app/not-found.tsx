import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { PublicShell } from "@/components/layout/public-shell";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <PublicShell>
      <div className="flex flex-col gap-10">
        <PageHeader title="Page not found" description="The page you asked for does not exist or has moved." />
        <EmptyState
          icon={SearchX}
          title="Try another page"
          description="Use the navigation above to find what you were looking for."
          action={{ label: "Go to home", href: "/" }}
        />
      </div>
    </PublicShell>
  );
}
