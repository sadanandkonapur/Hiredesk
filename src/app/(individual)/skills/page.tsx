import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { ProjectsSection } from "@/components/skills-projects/projects-section";
import { SkillsSection } from "@/components/skills-projects/skills-section";
import { SoftSkillsSection } from "@/components/skills-projects/soft-skills-section";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  loadCandidateSkills,
  loadProjects,
  loadSkillCatalog,
  loadSoftSkills,
} from "@/services/skills-projects";

export const dynamic = "force-dynamic";

export default async function SkillsAndProjectsPage() {
  const access = await requireAccess("individual");
  if (!access.ok) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your skills and projects could not be loaded"
        description="Try again in a moment."
      />
    );
  }

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const [catalog, candidateSkills, softSkills, projects] = await Promise.all([
    loadSkillCatalog(supabase),
    loadCandidateSkills(supabase, userId),
    loadSoftSkills(supabase, userId),
    loadProjects(supabase, userId),
  ]);

  if (!catalog || !candidateSkills || !softSkills || !projects) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Some sections could not be loaded"
        description="Reload the page in a moment. Your saved data is safe."
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Skills and projects</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Manage your technical skills, soft skills and projects. Skills are stored as
          self-reported until linked to evidence.
        </p>
      </header>

      <SkillsSection catalog={catalog} initialSkills={candidateSkills} />
      <SoftSkillsSection initialSoftSkills={softSkills} />
      <ProjectsSection initialProjects={projects} />
    </div>
  );
}
