import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { ApplicationsAndSavedSection } from "@/components/opportunities/applications-list";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadMyApplications } from "@/services/applications";
import { loadSavedOpportunities } from "@/services/opportunities";

export const dynamic = "force-dynamic";

export default async function ApplicationsPage() {
  const access = await requireAccess("individual");
  if (!access.ok) return null;

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const [applications, saved] = await Promise.all([
    loadMyApplications(supabase, userId),
    loadSavedOpportunities(supabase, userId),
  ]);

  if (!applications || !saved) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your applications could not be loaded"
        description="Reload the page in a moment."
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Applications and saved</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Track your submitted applications, view status events, and manage saved opportunities.
        </p>
      </header>

      <ApplicationsAndSavedSection applications={applications} saved={saved} />
    </div>
  );
}
