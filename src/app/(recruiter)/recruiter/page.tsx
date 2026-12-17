import type { Metadata } from "next";
import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { OrganizationsSection } from "@/components/recruiter/organizations-section";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadMyOrganizations } from "@/services/organizations";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Recruiter workspace",
};

export default async function RecruiterPage() {
  const access = await requireAccess("recruiter");
  if (!access.ok) return null;

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const memberships = await loadMyOrganizations(supabase, userId);

  if (!memberships) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your organizations could not be loaded"
        description="Reload the page in a moment."
      />
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Recruiter workspace"
        description="Register your organization, manage team invitations, and access organization-scoped recruiting tools."
      />
      <OrganizationsSection memberships={memberships} />
    </div>
  );
}
