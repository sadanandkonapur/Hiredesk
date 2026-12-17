import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { StatCard } from "@/components/layout/stat-card";
import { buttonVariants } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth/guards";
import { computeDashboardSummary } from "@/lib/dashboard/summary";
import { computeCompletion } from "@/lib/profile/completion";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { loadMyApplications } from "@/services/applications";
import { loadEvidenceList } from "@/services/evidence";
import { loadSavedOpportunityIds } from "@/services/opportunities";
import { loadPortfolioSettings } from "@/services/portfolio";
import {
  loadEducations,
  loadProfileDetails,
  loadWorkExperiences,
} from "@/services/profile";
import { loadResumes } from "@/services/resumes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const access = await requireAccess("individual");
  if (!access.ok) return null;

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const [profile, educations, experiences, evidence, resumes, portfolio, applications, savedIds] =
    await Promise.all([
      loadProfileDetails(supabase, userId),
      loadEducations(supabase, userId),
      loadWorkExperiences(supabase, userId),
      loadEvidenceList(supabase, userId),
      loadResumes(supabase, userId),
      loadPortfolioSettings(supabase, userId),
      loadMyApplications(supabase, userId),
      loadSavedOpportunityIds(supabase, userId),
    ]);

  if (
    !profile ||
    !educations ||
    !experiences ||
    !evidence ||
    !resumes ||
    !portfolio ||
    !applications ||
    !savedIds
  ) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your dashboard could not be loaded"
        description="Reload the page in a moment. Your saved data is safe."
      />
    );
  }

  const completion = computeCompletion({
    fullName: profile.fullName,
    headline: profile.headline,
    about: profile.about,
    location: profile.location,
    workPreferences: profile.workPreferences,
    careerGoals: profile.careerGoals,
    hasPhoto: Boolean(profile.photoPath),
    educationCount: educations.length,
    experienceCount: experiences.length,
    githubUrl: profile.githubUrl,
    portfolioUrl: profile.portfolioUrl,
  });

  const summary = computeDashboardSummary({
    completion: {
      percent: completion.percent,
      done: completion.completed.length,
      total: completion.completed.length + completion.missing.length,
    },
    evidence,
    resumes,
    portfolio,
  });

  const firstName = access.snapshot.fullName?.split(" ")[0];
  const primaryNext = summary.nextSteps[0] ?? null;
  const submittedCount = applications.filter((a) => a.status === "submitted").length;
  const withdrawnCount = applications.filter((a) => a.status === "withdrawn").length;

  return (
    <div className="space-y-8">
      <PageHeader
        title={firstName ? `Welcome, ${firstName}` : "Welcome"}
        description="Your workspace overview from saved profile, evidence, resumes, and applications."
        action={
          primaryNext ? (
            <Link href={primaryNext.href} className={cn(buttonVariants({ variant: "primary" }))}>
              {primaryNext.label}
            </Link>
          ) : (
            <Link href="/profile" className={cn(buttonVariants({ variant: "secondary" }))}>
              View profile
            </Link>
          )
        }
      />

      <section
        aria-labelledby="completion-heading"
        className="rounded-lg border border-border bg-accent-subtle p-5 md:p-6"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="completion-heading" className="text-base font-semibold text-foreground">
              Profile completion
            </h2>
            <p className="mt-1 text-sm text-foreground-muted">
              {summary.completionDone} of {summary.completionTotal} items filled in
            </p>
          </div>
          <p className="text-3xl font-semibold tracking-tight text-foreground">
            {summary.completionPercent}%
          </p>
        </div>
        <div
          role="progressbar"
          aria-label="Profile completion"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={summary.completionPercent}
          className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-surface-raised"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${summary.completionPercent}%` }}
          />
        </div>
        <Link
          href="/profile"
          className="mt-4 inline-flex text-sm font-medium text-accent underline-offset-2 hover:underline"
        >
          Continue editing profile
        </Link>
      </section>

      <section aria-label="Workspace summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Proof-of-Work Passport"
          value={summary.evidence.total}
          description={`${summary.evidence.verified} verified · ${summary.evidence.link_checked} link checked · ${summary.evidence.unverified} unverified`}
          href="/evidence"
          actionLabel="Manage passport"
        />
        <StatCard
          label="Resumes"
          value={summary.resumes.count}
          description={
            summary.resumes.primaryFilename
              ? `Primary: ${summary.resumes.primaryFilename}`
              : "No resume uploaded"
          }
          href="/resumes"
          actionLabel="Manage resumes"
        />
        <StatCard
          label="Public portfolio"
          value={summary.portfolio.isPublic ? "Public" : "Private"}
          description={summary.portfolio.handle ? `/p/${summary.portfolio.handle}` : "No handle set"}
          href="/portfolio"
          actionLabel="Portfolio settings"
        />
        <StatCard
          label="Applications"
          value={applications.length}
          description={`${submittedCount} submitted · ${withdrawnCount} withdrawn · ${savedIds.length} saved`}
          href="/applications"
          actionLabel="View applications"
        />
      </section>

      {summary.nextSteps.length > 0 ? (
        <section
          aria-labelledby="next-steps-heading"
          className="rounded-lg border border-border bg-surface-raised"
        >
          <div className="border-b border-border px-5 py-4 md:px-6">
            <h2 id="next-steps-heading" className="text-lg font-semibold text-foreground">
              Recommended next steps
            </h2>
            <p className="mt-1 text-sm text-foreground-muted">
              Start with the top item. Each opens a real workspace page.
            </p>
          </div>
          <ol className="divide-y divide-border">
            {summary.nextSteps.map((step, index) => (
              <li
                key={step.href}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 md:px-6"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-semibold text-foreground-muted">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{step.label}</p>
                    <p className="text-xs text-foreground-muted">{step.description}</p>
                  </div>
                </div>
                <Link
                  href={step.href}
                  className={cn(buttonVariants({ variant: index === 0 ? "primary" : "secondary" }), "shrink-0")}
                >
                  Open
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="tools-heading" className="grid gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-border p-5">
          <h2 id="tools-heading" className="text-base font-semibold text-foreground">
            AI Career Twin
          </h2>
          <p className="mt-2 text-sm text-foreground-muted">
            Get suggestions for your profile and career plan. You confirm every change before it is
            saved.
          </p>
          <Link
            href="/career-twin"
            className="mt-4 inline-flex text-sm font-medium text-accent underline-offset-2 hover:underline"
          >
            Open Career Twin
          </Link>
        </div>
        <div className="rounded-lg border border-border p-5">
          <h2 className="text-base font-semibold text-foreground">Skills and projects</h2>
          <p className="mt-2 text-sm text-foreground-muted">
            Keep skills and projects current so evidence and matching stay accurate.
          </p>
          <Link
            href="/skills"
            className="mt-4 inline-flex text-sm font-medium text-accent underline-offset-2 hover:underline"
          >
            Manage skills
          </Link>
        </div>
      </section>
    </div>
  );
}
