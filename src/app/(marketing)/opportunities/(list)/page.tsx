import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { ArrowUpRight, Compass } from "lucide-react";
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
import { loadEmployerOpenings, type Opening } from "@/services/employer-openings";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Opportunities",
};

function pageNumber(value: string | string[] | undefined) {
  const page = typeof value === "string" ? Number(value) : 1;
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

function openingDetails(job: Opening) {
  const locations = job.locations.join("; ");
  const mode = job.workMode && WORK_MODE_LABELS[job.workMode];
  return [
    job.kind && OPPORTUNITY_KIND_LABELS[job.kind],
    mode && !locations.toLowerCase().startsWith(mode.toLowerCase()) && mode,
    locations,
  ].filter(Boolean).join(" · ");
}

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
  const page = pageNumber(sp.page);
  const boardPage = pageNumber(sp.boardPage);
  const days = sp.days === "1" ? 1 : sp.days === "7" ? 7 : 30;
  const allRoles = sp.roles === "all";
  const filters = { q, kind, workMode, location } as const;
  const hasFilters = Boolean(q || kind || workMode || location || allRoles || days !== 30);

  const [result, boards] = await Promise.all([
    createServerSupabaseClient()
      .then((supabase) => loadPublishedOpportunities(supabase, { ...filters, page }))
      .catch(() => null),
    loadEmployerOpenings({ ...filters, page: boardPage, days, allRoles }),
  ]);
  const unavailable = !result || boards.unavailable;
  const empty = !result?.items.length && !boards.items.length;
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    if (value) params.set(name, value);
  }
  if (page > 1) params.set("page", String(page));
  if (allRoles) params.set("roles", "all");
  if (days !== 30) params.set("days", String(days));

  function boardOption(key: "days" | "roles", value: string, label: string) {
    const updated = new URLSearchParams(params);
    const active = (params.get(key) ?? (key === "days" ? "30" : "software")) === value;
    updated.set(key, value);
    return (
      <Link
        href={`/opportunities?${updated}#employers`}
        prefetch={false}
        aria-current={active ? "true" : undefined}
        className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm md:min-h-9 font-medium ${active
          ? "bg-accent text-accent-foreground"
          : "text-foreground-muted hover:underline"}`}
      >
        {label}
      </Link>
    );
  }

  function pagination(key: "page" | "boardPage", current: number, total: number) {
    if (total <= 1) return null;
    const anchor = key === "page" ? "hiredesk" : "employers";
    function href(next: number) {
      const updated = new URLSearchParams(params);
      if (boards.page > 1) updated.set("boardPage", String(boards.page));
      updated.set(key, String(next));
      return `/opportunities?${updated}#${anchor}`;
    }
    return (
      <nav aria-label={key === "page" ? "HireDesk pages" : "Employer pages"} className="flex items-center gap-3 text-sm">
        {current > 1 && <Link className="inline-flex min-h-11 items-center px-2 text-accent underline" href={href(current - 1)}>Previous</Link>}
        <span>Page {current} of {total}</span>
        {current < total && <Link className="inline-flex min-h-11 items-center px-2 text-accent underline" href={href(current + 1)}>Next</Link>}
      </nav>
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Opportunity Radar"
        description="Find recent software development jobs and other openings from employers."
      />

      <Form
        key={params.toString()}
        action="/opportunities"
        className="grid grid-cols-2 gap-4 rounded-lg border border-border-subtle bg-surface-raised p-4 lg:grid-cols-[1.3fr_1fr_1fr_1fr_auto]"
      >
        {allRoles && <input type="hidden" name="roles" value="all" />}
        {days !== 30 && <input type="hidden" name="days" value={days} />}
        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="opp-q" className="block text-xs font-medium text-foreground">
            Search
          </label>
          <input
            id="opp-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Role or company"
            className="mt-1 block min-h-11 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm md:min-h-9 text-foreground"
          />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <label htmlFor="opp-location" className="block text-xs font-medium text-foreground">
            Location
          </label>
          <input
            id="opp-location"
            name="location"
            type="search"
            defaultValue={location}
            placeholder="City or country"
            className="mt-1 block min-h-11 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm md:min-h-9 text-foreground"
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
            className="mt-1 block min-h-11 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm md:min-h-9 text-foreground"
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
            className="mt-1 block min-h-11 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm md:min-h-9 text-foreground"
          >
            <option value="">Any mode</option>
            {OPPORTUNITY_WORK_MODES.map((m) => (
              <option key={m} value={m}>
                {WORK_MODE_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-2 flex items-end gap-2 lg:col-span-1">
          <button
            type="submit"
            className="min-h-11 grow cursor-pointer rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent-hover md:min-h-9 lg:grow-0"
          >
            Filter
          </button>
          {hasFilters && (
            <Link
              href="/opportunities"
              className="inline-flex min-h-11 items-center rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground md:min-h-9"
            >
              Clear
            </Link>
          )}
        </div>
      </Form>

      {boards.items.length > 0 && unavailable && (
        <p role="status" className="text-sm text-foreground-muted">
          Some listings couldn’t be loaded. Please try again shortly.
        </p>
      )}

      {result && result.items.length > 0 && (
        <section id="hiredesk" className="scroll-mt-24 space-y-4">
          <h2 className="text-lg font-semibold">Posted on HireDesk ({result.total})</h2>
          <ul className="grid gap-4 md:grid-cols-2">
            {result.items.map((opp) => (
              <li
                key={opp.id}
                className="flex flex-col justify-between rounded-lg border border-border-subtle bg-surface-raised p-5"
              >
                <div>
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="text-base font-semibold text-foreground underline-offset-2 hover:underline"
                  >
                    {opp.title}
                  </Link>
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
                    className="inline-flex min-h-11 items-center text-sm font-medium text-accent underline underline-offset-2 md:min-h-0"
                  >
                    View details
                  </Link>
                </div>
              </li>
            ))}
          </ul>

          {pagination("page", result.page, result.totalPages)}
        </section>
      )}

      <section id="employers" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav aria-label="Employer roles" className="flex flex-wrap gap-1">
            {boardOption("roles", "software", "Software development")}
            {boardOption("roles", "all", "All roles")}
          </nav>
          <nav aria-label="Publication date" className="flex flex-wrap gap-1">
            {boardOption("days", "1", "24 hours")}
            {boardOption("days", "7", "7 days")}
            {boardOption("days", "30", "30 days")}
          </nav>
        </div>
        {boards.items.length === 0 ? (
          <EmptyState
            icon={Compass}
            title={unavailable && empty ? "Opportunities are not available right now" :
              boards.unavailable ? "Some employer listings are unavailable" : "No matching opportunities"}
            description={unavailable ? "We couldn’t load all listings. Please try again shortly." :
              "Try a longer date range, choose All roles, or clear your filters."}
          />
        ) : (
          <>
            <div>
              <h2 className="text-lg font-semibold">
                {boards.total} {boards.total === 1 ? "opening" : "openings"} across{" "}
                {boards.companyCount} {boards.companyCount === 1 ? "company" : "companies"}
              </h2>
              <p className="mt-1 text-sm text-foreground-muted">
                Grouped by recency with a mix of employers. Apply directly on each company’s job board.
              </p>
            </div>
            <ul className="grid gap-4 md:grid-cols-2">
              {boards.items.map((job) => (
                <li key={job.url} className="flex flex-col rounded-lg border border-border-subtle bg-surface-raised p-5">
                  <p className="text-sm font-medium text-accent">
                    {job.employer}{job.department && ` · ${job.department}`}
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-foreground">{job.title}</h3>
                  <p className="mt-1 grow text-sm text-foreground-muted">
                    {openingDetails(job)}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                    <time dateTime={new Date(job.published).toISOString()} className="text-xs text-foreground-muted">
                      {job.dateLabel} {new Date(job.published).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "UTC" })}
                    </time>
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 text-sm md:min-h-0 font-medium text-accent underline underline-offset-2"
                    >
                      View at {job.employer}
                      <span className="sr-only"> for {job.title} (opens in a new tab)</span>
                      <ArrowUpRight aria-hidden="true" className="size-4" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
            {pagination("boardPage", boards.page, boards.totalPages)}
          </>
        )}
      </section>
    </div>
  );
}
