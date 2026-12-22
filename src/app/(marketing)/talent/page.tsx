import Link from "next/link";
import type { Metadata } from "next";
import { SectionCard } from "@/components/layout/section-card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Talent",
};

export default function TalentPage() {
  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        title="Talent"
        description="Search for candidates who have chosen to share their profiles with recruiters."
        action={<Link href="/recruiter/discovery" className={buttonVariants()}>Search candidates</Link>}
      />
      <div className="grid gap-6 md:grid-cols-2">
        <SectionCard heading="For hiring teams">
          <p className="mb-5 text-foreground-muted">
            Find candidates by skill, location and work mode. Review their shared work and
            evidence before deciding whom to contact.
          </p>
          <Link href="/companies" className="font-medium text-accent underline underline-offset-2">Set up your hiring team</Link>
        </SectionCard>
        <SectionCard heading="For candidates">
          <p className="mb-5 text-foreground-muted">
            Add projects and skills to your profile, then choose whether recruiters can find you
            in search. You can change this preference at any time.
          </p>
          <Link href="/settings" className="font-medium text-accent underline underline-offset-2">Manage discoverability</Link>
        </SectionCard>
      </div>
    </div>
  );
}
