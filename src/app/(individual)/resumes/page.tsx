import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { LatexEditor } from "@/components/latex/latex-editor";
import { ResumesSection } from "@/components/resumes/resumes-section";
import { requireAccess } from "@/lib/auth/guards";
import { buildResumeLatex } from "@/lib/latex/document";
import { formatDateRange } from "@/lib/profile/format";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadLatexDocument } from "@/services/latex-documents";
import {
  loadEducations,
  loadProfileDetails,
  loadWorkExperiences,
} from "@/services/profile";
import { loadResumes } from "@/services/resumes";
import { loadCandidateSkills, loadProjects } from "@/services/skills-projects";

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
  const user = { email: access.snapshot.email };

  const [resumes, latex, profile, educations, experiences, skills, projects] = await Promise.all([
    loadResumes(supabase, userId),
    loadLatexDocument(supabase, userId, "resume"),
    loadProfileDetails(supabase, userId).catch(() => null),
    loadEducations(supabase, userId).catch(() => []),
    loadWorkExperiences(supabase, userId).catch(() => []),
    loadCandidateSkills(supabase, userId),
    loadProjects(supabase, userId),
  ]);

  if (!resumes) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your resumes could not be loaded"
        description="Reload the page in a moment. Your stored files are safe."
      />
    );
  }

  const generatedSource = buildResumeLatex({
    fullName: profile?.fullName ?? null,
    headline: profile?.headline ?? null,
    email: user?.email ?? null,
    location: profile?.location ?? null,
    about: profile?.about ?? null,
    githubUrl: profile?.githubUrl ?? null,
    portfolioUrl: profile?.portfolioUrl ?? null,
    skills: (skills ?? []).map((skill) => skill.skill_name),
    experience: experiences.map((job) => ({
      jobTitle: job.jobTitle,
      company: job.company,
      location: job.location,
      dates: formatDateRange(job.startDate, job.endDate, job.isCurrent),
      description: job.description,
    })),
    education: educations.map((entry) => ({
      institution: entry.institution,
      qualification: [entry.degree, entry.fieldOfStudy].filter(Boolean).join(", "),
      dates: formatDateRange(entry.startDate, entry.endDate),
      description: entry.description,
    })),
    projects: (projects ?? []).map((project) => ({
      title: project.title,
      role: project.role,
      description: project.description,
      technologies: project.technologies,
      links: project.links,
    })),
  });

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Resumes</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Store PDF or DOCX resumes privately, or keep LaTeX code and prepare a professional resume.
          Resumes are never shown on your public portfolio.
        </p>
      </header>

      <ResumesSection initialResumes={resumes} />

      <LatexEditor
        kind="resume"
        initialSource={latex.ok ? latex.source : null}
        generatedSource={generatedSource}
        loadFailed={!latex.ok}
        userId={userId}
      />
    </div>
  );
}
