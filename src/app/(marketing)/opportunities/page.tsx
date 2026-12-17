import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  OPPORTUNITY_KIND_LABELS,
  OPPORTUNITY_KINDS,
  OPPORTUNITY_WORK_MODES,
  WORK_MODE_LABELS,
  type OpportunityKind,
  type OpportunityWorkMode,
} from "@/lib/validations/opportunities";
import { loadPublishedOpportunities } from "@/services/opportunities";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Opportunities",
};

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const kind =
    typeof sp.kind === "string" && (OPPORTUNITY_KINDS as readonly string[]).includes(sp.kind)
      ? (sp.kind as OpportunityKind)
      : "";
  const workMode =
    typeof sp.workMode === "string" &&
    (OPPORTUNITY_WORK_MODES as readonly string[]).includes(sp.workMode)
      ? (sp.workMode as OpportunityWorkMode)
      : "";
  const location = typeof sp.location === "string" ? sp.location.trim() : "";
  const page = Math.max(1, Number(typeof sp.page === "string" ? sp.page : "1") || 1);

  const hasFilters = Boolean(q || kind || workMode || location);

  let result: Awaited<ReturnType<typeof loadPublishedOpportunities>> = null;
  let unavailable = false;
  try {
    const supabase = await createServerSupabaseClient();
    result = await loadPublishedOpportunities(supabase, { q, kind, workMode, location, page });
  } catch {
    unavailable = true;
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <PageHeader
        title="Opportunity Radar"
        description="Discover jobs, internships, hackathons, mentorships, and collaborations. Sample listings are clearly badged."
      />

      <form
        method="get"
        action="/opportunities"
        className="grid gap-4 rounded-lg border border-border-subtle bg-surface-raised p-4 md:grid-cols-4"
      >
        <div>
          <label htmlFor="opp-q" className="block text-xs font-medium text-foreground">
            Search
          </label>
          <input
            id="opp-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Next.js, PostgreSQL..."
            className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
          />
        </div>

        <div>
          <label htmlFor="opp-kind" className="block text-xs font-medium text-foreground">
            Category
          </label>
          <select
            id="opp-kind"
            name="kind"
            defaultValue={kind}
            className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
          >
            <option value="">All categories</option>
            {OPPORTUNITY_KINDS.map((k) => (
              <option key={k} value={k}>
                {OPPORTUNITY_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="opp-work-mode" className="block text-xs font-medium text-foreground">
            Work mode
          </label>
          <select
            id="opp-work-mode"
            name="workMode"
            defaultValue={workMode}
            className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
          >
            <option value="">Any work mode</option>
            {OPPORTUNITY_WORK_MODES.map((m) => (
              <option key={m} value={m}>
                {WORK_MODE_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-end gap-2">
          <button
            type="submit"
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
          >
            Filter
          </button>
          {hasFilters && (
            <Link
              href="/opportunities"
              className="rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
            >
              Clear
            </Link>
          )}
        </div>
      </form>

      {unavailable || !result ? (
        <EmptyState
          icon={Compass}
          title="Opportunities are not available right now"
          description="Connect the Supabase database and apply migration 0007 to browse published opportunities."
        />
      ) : result.items.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No matching opportunities"
          description="Try clearing or broadening your filters."
        />
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-foreground-muted">
            Showing {result.items.length} of {result.total} opportunities (page {result.page} of{" "}
            {result.totalPages})
          </p>

          <ul className="grid gap-4 md:grid-cols-2">
            {result.items.map((opp) => (
              <li
                key={opp.id}
                className="flex flex-col justify-between rounded-lg border border-border-subtle bg-surface-raised p-5"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/opportunities/${opp.id}`}
                      className="text-base font-semibold text-foreground underline-offset-2 hover:underline"
                    >
                      {opp.title}
                    </Link>
                    {opp.is_sample && (
                      <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-xs font-medium text-foreground-muted">
                        Sample
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-foreground-muted">
                    {OPPORTUNITY_KIND_LABELS[opp.kind]} · {WORK_MODE_LABELS[opp.work_mode]}
                    {opp.locations.length > 0 ? ` · ${opp.locations.join(", ")}` : ""}
                  </p>
                  <p className="mt-2 text-sm text-foreground">{opp.summary}</p>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-foreground-muted">
                  <span>{opp.compensation_text ?? ""}</span>
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="text-sm font-medium text-accent underline underline-offset-2"
                  >
                    View details
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          {result.totalPages > 1 && (
            <nav aria-label="Pagination" className="flex items-center gap-3 pt-2">
              {result.page > 1 && (
                <Link
                  href={`/opportunities?page=${result.page - 1}`}
                  className="rounded-md border border-border-control px-3 py-1.5 text-sm text-foreground"
                >
                  Previous
                </Link>
              )}
              {result.page < result.totalPages && (
                <Link
                  href={`/opportunities?page=${result.page + 1}`}
                  className="rounded-md border border-border-control px-3 py-1.5 text-sm text-foreground"
                >
                  Next
                </Link>
              )}
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
