import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ApplyOpportunityForm,
  SaveOpportunityButton,
} from "@/components/opportunities/opportunity-actions";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  OPPORTUNITY_KIND_LABELS,
  WORK_MODE_LABELS,
} from "@/lib/validations/opportunities";
import { entryIdSchema } from "@/lib/validations/profile";
import { loadMyApplications } from "@/services/applications";
import { loadOpportunityById, loadSavedOpportunityIds } from "@/services/opportunities";
import { loadResumes } from "@/services/resumes";

export const dynamic = "force-dynamic";

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const parsed = entryIdSchema.safeParse({ id });
  if (!parsed.success) notFound();

  let supabase;
  try {
    supabase = await createServerSupabaseClient();
  } catch {
    notFound();
  }

  const opp = await loadOpportunityById(supabase, parsed.data.id);
  if (!opp) notFound();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isSaved = false;
  let alreadyApplied = false;
  let resumes: Awaited<ReturnType<typeof loadResumes>> = [];

  if (user) {
    const [savedIds, myApps, userResumes] = await Promise.all([
      loadSavedOpportunityIds(supabase, user.id),
      loadMyApplications(supabase, user.id),
      loadResumes(supabase, user.id),
    ]);
    isSaved = Boolean(savedIds?.includes(opp.id));
    alreadyApplied = Boolean(myApps?.some((a) => a.opportunity_id === opp.id));
    resumes = userResumes ?? [];
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <Link
        href="/opportunities"
        className="text-sm font-medium text-accent underline underline-offset-2"
      >
        Back to Opportunity Radar
      </Link>

      <article className="space-y-4 rounded-lg border border-border-subtle bg-surface-raised p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold text-foreground">{opp.title}</h1>
              {opp.is_sample && (
                <span className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
                  Sample
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-foreground-muted">
              {OPPORTUNITY_KIND_LABELS[opp.kind]} · {WORK_MODE_LABELS[opp.work_mode]}
              {opp.locations.length > 0 ? ` · ${opp.locations.join(", ")}` : ""}
            </p>
          </div>
          {user && <SaveOpportunityButton opportunityId={opp.id} initialSaved={isSaved} />}
        </div>

        {opp.compensation_text && (
          <p className="text-sm font-medium text-foreground">{opp.compensation_text}</p>
        )}

        <p className="whitespace-pre-line text-sm text-foreground">{opp.description}</p>

        {opp.deadline && (
          <p className="text-xs text-foreground-muted">Deadline: {opp.deadline}</p>
        )}
      </article>

      {user ? (
        <ApplyOpportunityForm
          opportunityId={opp.id}
          resumes={resumes ?? []}
          alreadyApplied={alreadyApplied}
        />
      ) : (
        <div className="rounded-lg border border-border-subtle bg-surface-raised p-6">
          <p className="text-sm text-foreground">Sign in to save or apply to this opportunity.</p>
          <Link
            href="/login"
            className="mt-3 inline-block rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
          >
            Sign in to apply
          </Link>
        </div>
      )}
    </main>
  );
}
