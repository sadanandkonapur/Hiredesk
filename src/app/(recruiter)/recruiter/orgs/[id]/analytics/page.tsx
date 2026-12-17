import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { entryIdSchema } from "@/lib/validations/profile";
import { loadMyOrganizations } from "@/services/organizations";
import { loadOrgAnalytics } from "@/services/recruiter-analytics";

export const dynamic = "force-dynamic";

export default async function OrgAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ days?: string }>;
}) {
  const access = await requireAccess("recruiter");
  if (!access.ok || !access.snapshot.userId) return null;

  const { id: orgId } = await params;
  if (!entryIdSchema.safeParse({ id: orgId }).success) notFound();

  const supabase = await createServerSupabaseClient();
  const orgs = await loadMyOrganizations(supabase, access.snapshot.userId);
  const current = orgs?.find((m) => m.organization_id === orgId);
  if (!current) notFound();

  const { days: daysParam } = await searchParams;
  const days =
    daysParam === "7" ? 7 : daysParam === "30" ? 30 : daysParam === "90" ? 90 : undefined;

  const analytics = await loadOrgAnalytics(supabase, orgId, days);

  const cards = [
    { label: "Active jobs", value: analytics.overview.activeJobs },
    { label: "Applicants", value: analytics.overview.applicants },
    { label: "Shortlisted", value: analytics.overview.shortlisted },
    { label: "Interviews", value: analytics.overview.interviews },
    { label: "Offers", value: analytics.overview.offers },
    { label: "Hires", value: analytics.overview.hires },
  ];

  return (
    <div className="space-y-6">
      <Link
        href={`/recruiter/orgs/${orgId}`}
        className="text-sm font-medium text-accent underline underline-offset-2"
      >
        Back to {current.organization.name}
      </Link>

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            {current.organization.name} — Analytics
          </h1>
          <p className="mt-1 text-sm text-foreground-muted">
            All metrics are computed directly from live organization records. No placeholder counts
            are shown.
          </p>
        </div>

        <nav aria-label="Date range filter" className="flex gap-2 text-xs">
          {[
            { label: "7d", value: "7" },
            { label: "30d", value: "30" },
            { label: "90d", value: "90" },
            { label: "All time", value: "" },
          ].map((opt) => (
            <Link
              key={opt.label}
              href={
                opt.value
                  ? `/recruiter/orgs/${orgId}/analytics?days=${opt.value}`
                  : `/recruiter/orgs/${orgId}/analytics`
              }
              className={`rounded-md border px-3 py-1.5 font-medium ${
                (daysParam ?? "") === opt.value
                  ? "border-accent bg-accent text-accent-foreground"
                  : "border-border-control bg-surface-raised text-foreground"
              }`}
            >
              {opt.label}
            </Link>
          ))}
        </nav>
      </header>

      <section aria-label="Overview metrics" className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((c) => (
          <div
            key={c.label}
            className="rounded-lg border border-border-subtle bg-surface-raised p-4"
          >
            <p className="text-xs text-foreground-muted">{c.label}</p>
            <p className="mt-1 text-2xl font-semibold text-foreground">{c.value}</p>
          </div>
        ))}
      </section>

      <section
        aria-labelledby="job-perf-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="job-perf-heading" className="text-base font-semibold text-foreground">
          Job performance
        </h2>
        {analytics.jobPerformance.length === 0 ? (
          <p className="mt-3 text-sm text-foreground-muted">
            No jobs in this organization yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle text-xs text-foreground-muted">
                  <th className="py-2 pr-4">Job</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Applications</th>
                  <th className="py-2 pr-4">Shortlisted</th>
                  <th className="py-2">Hired</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {analytics.jobPerformance.map((row) => (
                  <tr key={row.jobId}>
                    <td className="py-2 pr-4 font-medium text-foreground">{row.title}</td>
                    <td className="py-2 pr-4 text-foreground-muted">{row.status}</td>
                    <td className="py-2 pr-4 text-foreground">{row.applications}</td>
                    <td className="py-2 pr-4 text-foreground">{row.shortlisted}</td>
                    <td className="py-2 text-foreground">{row.hired}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section
        aria-labelledby="workload-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="workload-heading" className="text-base font-semibold text-foreground">
          Recruiter workload (from application events)
        </h2>
        {analytics.recruiterWorkload.length === 0 ? (
          <p className="mt-3 text-sm text-foreground-muted">
            No application review events recorded in this period.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle">
            {analytics.recruiterWorkload.map((w) => (
              <li key={w.actorId} className="flex items-center justify-between py-2 text-sm">
                <span className="font-mono text-xs text-foreground-muted">
                  Member {w.actorId.slice(0, 8)}…
                </span>
                <span className="font-medium text-foreground">
                  {w.eventsCount} review event{w.eventsCount === 1 ? "" : "s"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
