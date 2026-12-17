import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { EvidenceSection } from "@/components/evidence/evidence-section";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadEvidenceList } from "@/services/evidence";
import { loadSkillCatalog } from "@/services/skills-projects";

export const dynamic = "force-dynamic";

export default async function EvidencePage() {
  const access = await requireAccess("individual");
  if (!access.ok) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your Proof-of-Work Passport could not be loaded"
        description="Try again in a moment."
      />
    );
  }

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const [evidence, catalog] = await Promise.all([
    loadEvidenceList(supabase, userId),
    loadSkillCatalog(supabase),
  ]);

  if (!evidence || !catalog) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your Proof-of-Work Passport could not be loaded"
        description="Reload the page in a moment. Your saved entries are safe."
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Proof-of-Work Passport</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Record links to your projects, repositories, demos, certificates, and work samples. All
          self-submitted entries are labelled &ldquo;Your claim, unverified&rdquo;.
        </p>
      </header>

      <EvidenceSection initialEvidence={evidence} catalog={catalog} />
    </div>
  );
}
