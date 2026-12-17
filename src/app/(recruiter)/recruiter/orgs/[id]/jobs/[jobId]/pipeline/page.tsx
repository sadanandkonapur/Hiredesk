import Link from "next/link";
import { notFound } from "next/navigation";
import { JobPipelineBoard } from "@/components/recruiter/job-pipeline-board";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { entryIdSchema } from "@/lib/validations/profile";
import { loadMyOrganizations } from "@/services/organizations";
import { loadJobPipeline } from "@/services/recruiter-pipeline";

export const dynamic = "force-dynamic";

export default async function JobPipelinePage({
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

  const pipeline = await loadJobPipeline(supabase, orgId, jobId);
  if (!pipeline) notFound();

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
          {pipeline.job.title} — Pipeline
        </h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Shortlist candidates, move applications across stages with keyboard-accessible controls,
          or apply bulk status updates with confirmation.
        </p>
      </header>
      <JobPipelineBoard
        organizationId={orgId}
        actorRole={current.role}
        applications={pipeline.applications}
      />
    </div>
  );
}
