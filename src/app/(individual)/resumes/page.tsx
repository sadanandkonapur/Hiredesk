import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { ResumesSection } from "@/components/resumes/resumes-section";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadResumes } from "@/services/resumes";

export const dynamic = "force-dynamic";

export default async function ResumesPage() {
  const access = await requireAccess("individual");
  if (!access.ok) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your resumes could not be loaded"
        description="Try again in a moment."
      />
    );
  }

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const resumes = await loadResumes(supabase, userId);

  if (!resumes) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your resumes could not be loaded"
        description="Reload the page in a moment. Your stored files are safe."
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Resumes</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Store and manage your PDF or DOCX resumes privately. Resumes are never shown on your
          public portfolio.
        </p>
      </header>

      <ResumesSection initialResumes={resumes} />
    </div>
  );
}
