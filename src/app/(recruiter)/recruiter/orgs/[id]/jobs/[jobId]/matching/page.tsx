import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { evidenceStatusLabel } from "@/lib/validations/evidence";
import { entryIdSchema } from "@/lib/validations/profile";
import { loadMyOrganizations } from "@/services/organizations";
import { loadJobTalentComparison } from "@/services/talent-discovery";

export const dynamic = "force-dynamic";

export default async function JobTalentMatchingPage({
  params,
}: {
  params: Promise<{ id: string; jobId: string }>;
}) {
  const access = await requireAccess("recruiter");
  if (!access.ok || !access.snapshot.userId) return null;

  const { id: orgId, jobId } = await params;
  if (!entryIdSchema.safeParse({ id: orgId }).success || !entryIdSchema.safeParse({ id: jobId }).success) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const orgs = await loadMyOrganizations(supabase, access.snapshot.userId);
  const current = orgs?.find((m) => m.organization_id === orgId);
  if (!current) notFound();

  const data = await loadJobTalentComparison(supabase, orgId, jobId);
  if (!data) notFound();

  return (
    <div className="space-y-6">
      <Link
        href={`/recruiter/orgs/${orgId}`}
        className="text-sm font-medium text-accent underline underline-offset-2"
      >
        Back to {current.organization.name}
      </Link>

      <header>
        <h1 className="text-2xl font-semibold text-foreground">
          {data.job.title} — Evidence-based matching &amp; comparison
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Deterministic breakdown against confirmed job requirements only. Absent data is shown as
          &ldquo;unknown&rdquo;, never as negative evidence. No automatic hiring or rejection
          decisions are made.
        </p>
      </header>

      {!data.explanationConfigured && (
        <p className="rounded-md border border-border-subtle bg-surface-raised px-4 py-3 text-xs text-foreground-muted">
          AI plain-language explanations are not configured (`LLM_API_KEY` is unset). Deterministic
          requirement breakdowns and evidence labels are shown below.
        </p>
      )}

      {data.candidates.length === 0 ? (
        <p className="rounded-lg border border-border-subtle bg-surface-raised p-6 text-sm text-foreground-muted">
          No active applications to compare for this job yet.
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.candidates.map((c) => (
            <section
              key={c.applicationId}
              className="rounded-lg border border-border-subtle bg-surface-raised p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">{c.candidateName}</h2>
                <span className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs text-foreground-muted">
                  Confirmed must-haves met: {c.match.confirmedMustHavesMet}/
                  {c.match.confirmedMustHavesTotal}
                </span>
              </div>

              {c.match.breakdown.length === 0 ? (
                <p className="mt-3 text-xs text-foreground-muted">
                  No confirmed job requirements yet. Confirm requirements to view a breakdown.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {c.match.breakdown.map((item) => (
                    <li
                      key={item.requirementId}
                      className="rounded-md border border-border-subtle bg-surface p-2.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-foreground">
                          {item.label} ({item.importance === "must_have" ? "Must-have" : "Nice-to-have"})
                        </span>
                        <span className="text-foreground-muted">{item.status}</span>
                      </div>
                      {item.evidence.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-foreground-muted">
                          {item.evidence.map((ev) => (
                            <li key={ev.id}>
                              {ev.title} — {evidenceStatusLabel(ev.verification_status)}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {c.suggestedQuestions.length > 0 && (
                <div className="mt-4 border-t border-border-subtle pt-3">
                  <p className="text-xs font-semibold text-foreground">
                    Suggested interview questions (not conclusions)
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-foreground-muted">
                    {c.suggestedQuestions.map((q) => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
