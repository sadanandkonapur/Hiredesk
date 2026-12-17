import { Building2 } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Companies",
};

export default function CompaniesPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Companies"
        description="Register your organization to post opportunities and review candidates. Company accounts become available once the recruiter workspace is built."
      />
      <EmptyState
        icon={Building2}
        title="No companies are listed yet"
        description="A public company directory is not part of the early release. Company registration will appear here when it is available."
        action={{ label: "Get started", href: "/register" }}
      />
    </div>
  );
}
