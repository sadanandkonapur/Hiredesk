import Link from "next/link";
import type { Metadata } from "next";
import { SectionCard } from "@/components/layout/section-card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Companies",
};

export default function CompaniesPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Companies"
        description="Create a hiring workspace for your team, publish openings and review applications together."
        action={<Link href="/register?role=recruiter" className={buttonVariants()}>Create recruiter account</Link>}
      />
      <div className="grid gap-6 md:grid-cols-2">
        <SectionCard heading="Register your organization">
          <p className="mb-5 text-foreground-muted">
            Sign in as a recruiter and add your organization. You can prepare drafts while your
            organization awaits verification. Verified organizations can publish openings.
          </p>
          <Link href="/recruiter" className="font-medium text-accent underline underline-offset-2">Open recruiter workspace</Link>
        </SectionCard>
        <SectionCard heading="Join an existing team">
          <p className="mb-5 text-foreground-muted">
            Ask a team administrator for an invitation token. Paste it into your recruiter workspace
            to join the organization and access its hiring tools.
          </p>
          <Link href="/login?next=/recruiter" className="font-medium text-accent underline underline-offset-2">Log in to join your team</Link>
        </SectionCard>
      </div>
    </div>
  );
}
