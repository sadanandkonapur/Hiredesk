import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { PortfolioSettingsSection } from "@/components/portfolio/portfolio-settings-section";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadEvidenceList } from "@/services/evidence";
import { loadPortfolioSettings, type PublicPortfolioData } from "@/services/portfolio";
import { loadProfileDetails } from "@/services/profile";
import { loadCandidateSkills, loadProjects } from "@/services/skills-projects";

export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const access = await requireAccess("individual");
  if (!access.ok) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your portfolio settings could not be loaded"
        description="Try again in a moment."
      />
    );
  }

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const [settings, profile, skills, projects, evidence] = await Promise.all([
    loadPortfolioSettings(supabase, userId),
    loadProfileDetails(supabase, userId),
    loadCandidateSkills(supabase, userId),
    loadProjects(supabase, userId),
    loadEvidenceList(supabase, userId),
  ]);

  if (!settings || !profile || !skills || !projects || !evidence) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your portfolio settings could not be loaded"
        description="Reload the page in a moment."
      />
    );
  }

  const previewData: PublicPortfolioData = {
    handle: settings.handle ?? "your-handle",
    profile: {
      full_name: profile.fullName,
      headline: profile.headline,
      about: profile.about,
      location: profile.location,
      github_url: profile.githubUrl,
      portfolio_url: profile.portfolioUrl,
    },
    skills: skills.map((s) => ({
      name: s.skill_name,
      proficiency: s.proficiency,
      source: s.source,
    })),
    projects: projects
      .filter((p) => p.visibility === "public")
      .map((p) => ({
        id: p.id,
        title: p.title,
        role: p.role,
        description: p.description,
        start_date: p.start_date,
        end_date: p.end_date,
        technologies: p.technologies,
        links: p.links,
      })),
    evidence: evidence
      .filter((e) => e.visibility === "public")
      .map((e) => ({
        id: e.id,
        title: e.title,
        description: e.description,
        evidence_type: e.evidence_type,
        url: e.url,
        occurred_on: e.occurred_on,
        verification_status: e.verification_status,
      })),
  };

  const siteOrigin = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Public portfolio</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Choose a handle, control which sections are visible, and preview what an anonymous visitor
          will see.
        </p>
      </header>

      <PortfolioSettingsSection
        initialSettings={settings}
        previewData={previewData}
        siteOrigin={siteOrigin}
      />
    </div>
  );
}
