import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { OrgApprovalQueue } from "@/components/admin/org-approval-queue";
import { requireAccess } from "@/lib/auth/guards";
import { loadPendingOrganizationsAdmin } from "@/services/recruiter-jobs";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Platform administration",
};

export default async function AdminPage() {
  const access = await requireAccess("admin");
  if (!access.ok) return null;

  const pendingOrgs = (await loadPendingOrganizationsAdmin()) ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform administration"
        description="Approve organizations for job publishing and review platform governance queues."
      />
      <OrgApprovalQueue orgs={pendingOrgs} />
    </div>
  );
}
