import Link from "next/link";
import { notFound } from "next/navigation";
import { CandidateInterviewsSection } from "@/components/recruiter/candidate-interviews-section";
import { CandidateNotesSection } from "@/components/recruiter/candidate-notes-section";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  EVIDENCE_TYPE_LABELS,
  evidenceStatusLabel,
} from "@/lib/validations/evidence";
import { APPLICATION_STATUS_LABELS } from "@/lib/validations/opportunities";
import { entryIdSchema } from "@/lib/validations/profile";
import { loadApplicationInterviews } from "@/services/interviews";
import { loadCandidateApplicationReview } from "@/services/recruiter-applications";
import { loadRecruiterNotes } from "@/services/recruiter-pipeline";

export const dynamic = "force-dynamic";

export default async function CandidateReviewPage({
  params,
}: {
  params: Promise<{ id: string; appId: string }>;
}) {
  const access = await requireAccess("recruiter");
  if (!access.ok) return null;

  const actorId = access.snapshot.userId;
  if (!actorId) return null;

  const { id: orgId, appId } = await params;
  if (!entryIdSchema.safeParse({ id: orgId }).success || !entryIdSchema.safeParse({ id: appId }).success) {
    notFound();
  }

  const supabase = await createServerSupabaseClient();
  const [review, notes, interviews] = await Promise.all([
    loadCandidateApplicationReview(supabase, actorId, orgId, appId),
    loadRecruiterNotes(supabase, appId),
    loadApplicationInterviews(supabase, appId),
  ]);
  if (!review) notFound();

  return (
    <div className="space-y-6">
      <Link
        href={`/recruiter/orgs/${orgId}`}
        className="text-sm font-medium text-accent underline underline-offset-2"
      >
        Back to organization workspace
      </Link>

      <header className="rounded-lg border border-border-subtle bg-surface-raised p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {review.candidate?.full_name ?? "Applicant (account deleted)"}
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Applied to {review.application.opportunity_title} · Status:{" "}
          {APPLICATION_STATUS_LABELS[review.application.status]}
        </p>
        {review.candidate?.headline && (
          <p className="mt-2 text-sm text-foreground">{review.candidate.headline}</p>
        )}
        {review.candidate?.about && (
          <p className="mt-2 whitespace-pre-line text-sm text-foreground-muted">
            {review.candidate.about}
          </p>
        )}
        {review.application.resume_signed_url && (
          <a
            href={review.application.resume_signed_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
          >
            Download attached resume (signed URL)
          </a>
        )}
      </header>

      {review.application.cover_note && (
        <section className="rounded-lg border border-border-subtle bg-surface-raised p-6">
          <h2 className="text-base font-semibold text-foreground">Cover note</h2>
          <p className="mt-2 whitespace-pre-line text-sm text-foreground">
            {review.application.cover_note}
          </p>
        </section>
      )}

      {review.skills.length > 0 && (
        <section className="rounded-lg border border-border-subtle bg-surface-raised p-6">
          <h2 className="text-base font-semibold text-foreground">Skills (self-reported)</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {review.skills.map((s, idx) => (
              <li
                key={`${s.name}-${idx}`}
                className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs text-foreground"
              >
                {s.name}
                {s.proficiency ? ` · ${s.proficiency}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      {review.evidence.length > 0 && (
        <section className="rounded-lg border border-border-subtle bg-surface-raised p-6">
          <h2 className="text-base font-semibold text-foreground">Proof-of-Work evidence</h2>
          <ul className="mt-3 space-y-3">
            {review.evidence.map((ev) => (
              <li key={ev.id} className="rounded-md border border-border-subtle p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-foreground">{ev.title}</p>
                  <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-xs text-foreground-muted">
                    {evidenceStatusLabel(ev.verification_status)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-foreground-muted">
                  {EVIDENCE_TYPE_LABELS[ev.evidence_type]}
                </p>
                {ev.url && (
                  <a
                    href={ev.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block break-all text-xs font-medium text-accent underline underline-offset-2"
                  >
                    {ev.url}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <CandidateInterviewsSection
        organizationId={orgId}
        applicationId={appId}
        interviews={interviews}
      />

      <CandidateNotesSection
        organizationId={orgId}
        applicationId={appId}
        notes={notes}
      />
    </div>
  );
}
