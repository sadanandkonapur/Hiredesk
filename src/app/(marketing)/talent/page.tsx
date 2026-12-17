import { Users } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Talent",
};

export default function TalentPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Talent"
        description="For recruiters and hiring teams. Search candidates by confirmed skills and evidence, review applications, and manage your hiring pipeline in one place."
      />
      <EmptyState
        icon={Users}
        title="The recruiter workspace opens in a later phase"
        description="Organization onboarding, job posting and candidate review are built after individual accounts work. No candidates are shown here yet."
        action={{ label: "See company onboarding", href: "/companies" }}
      />
    </div>
  );
}
