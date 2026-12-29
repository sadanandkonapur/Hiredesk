import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { OrgApplicationsSection } from "@/components/recruiter/org-applications-section";
import { OrgJobsSection } from "@/components/recruiter/org-jobs-section";
import { OrgTeamSection } from "@/components/recruiter/org-team-section";
import { buttonVariants } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { entryIdSchema } from "@/lib/validations/profile";
import { canRevokeInvitation } from "@/lib/validations/organizations";
import {
  loadMyOrganizations,
  loadOrganizationInvitations,
  loadOrganizationMembers,
} from "@/services/organizations";
import { loadOrgApplications } from "@/services/recruiter-applications";
import { loadOrgJobs } from "@/services/recruiter-jobs";

export const dynamic = "force-dynamic";

export default async function OrganizationTeamPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requireAccess("recruiter");
  if (!access.ok) return null;

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const { id } = await params;
  const parsed = entryIdSchema.safeParse({ id });
  if (!parsed.success) notFound();

  const supabase = await createServerSupabaseClient();
  const memberships = await loadMyOrganizations(supabase, userId);
  const current = memberships?.find((m) => m.organization_id === parsed.data.id);
  if (!current) notFound();

  const [members, invitations, jobs, applications] = await Promise.all([
    loadOrganizationMembers(supabase, current.organization_id),
    canRevokeInvitation(current.role)
      ? loadOrganizationInvitations(supabase, current.organization_id)
      : Promise.resolve([]),
    loadOrgJobs(supabase, current.organization_id),
    loadOrgApplications(supabase, current.organization_id),
  ]);

  return (
    <div className="space-y-6">
      <Link
        href="/recruiter"
        className="text-sm font-medium text-accent underline underline-offset-2"
      >
        Back to recruiter workspace
      </Link>
      <PageHeader
        title={current.organization.name}
        description="Manage company profile details, team member roles, invitations, jobs, and applications."
        action={
          <Link
            href={`/recruiter/orgs/${current.organization_id}/analytics`}
            className={buttonVariants({ variant: "secondary" })}
          >
            View analytics
          </Link>
        }
      />
      <OrgApplicationsSection
        organizationId={current.organization_id}
        actorRole={current.role}
        applications={applications ?? []}
      />
      <OrgJobsSection
        organizationId={current.organization_id}
        isVerifiedOrg={current.organization.verification_status === "verified"}
        actorRole={current.role}
        jobs={jobs ?? []}
      />
      <OrgTeamSection
        organization={current.organization}
        actorRole={current.role}
        members={members ?? []}
        invitations={invitations ?? []}
      />
    </div>
  );
}
