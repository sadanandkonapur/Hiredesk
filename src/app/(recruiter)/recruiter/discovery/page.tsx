import Link from "next/link";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { WORK_MODE_LABELS, type OpportunityWorkMode } from "@/lib/validations/opportunities";
import {
  candidateDiscoveryQuerySchema,
  DISCOVERY_VERIFICATION_STATUSES,
  DISCOVERY_WORK_MODES,
} from "@/lib/validations/recruiter-discovery";
import { searchDiscoverableCandidates } from "@/services/recruiter-discovery";

export const dynamic = "force-dynamic";

export default async function CandidateDiscoveryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const access = await requireAccess("recruiter");
  if (!access.ok || !access.snapshot.userId) return null;

  const raw = await searchParams;
  const pick = (k: string) => (typeof raw[k] === "string" ? raw[k] : undefined);

  const parsed = candidateDiscoveryQuerySchema.safeParse({
    skill: pick("skill") || undefined,
    location: pick("location") || undefined,
    workMode: pick("workMode") || undefined,
    verificationStatus: pick("verificationStatus") || undefined,
    hasPortfolio: pick("hasPortfolio") === "true" ? true : undefined,
    page: pick("page") ? Number(pick("page")) : 1,
    pageSize: 12,
  });

  const query = parsed.success ? parsed.data : { page: 1, pageSize: 12 };
  const supabase = await createServerSupabaseClient();
  const search = await searchDiscoverableCandidates(supabase, access.snapshot.userId, query);

  return (
    <div className="space-y-6">
      <Link
        href="/recruiter"
        className="text-sm font-medium text-accent underline underline-offset-2"
      >
        Back to recruiter workspace
      </Link>

      <header>
        <h1 className="text-2xl font-semibold text-foreground">Candidate discovery</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Only candidates who explicitly opted in to recruiter discovery appear here. Results show
          summaries only; no protected attributes are used in filtering.
        </p>
      </header>

      <form
        method="get"
        className="grid gap-3 rounded-lg border border-border-subtle bg-surface-raised p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <input
          name="skill"
          defaultValue={query.skill ?? ""}
          placeholder="Skill (e.g. PostgreSQL)"
          aria-label="Filter by skill"
          className="rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
        />
        <input
          name="location"
          defaultValue={query.location ?? ""}
          placeholder="Location"
          aria-label="Filter by location"
          className="rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
        />
        <select
          name="workMode"
          defaultValue={query.workMode ?? ""}
          aria-label="Filter by work mode"
          className="rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
        >
          <option value="">Any work mode</option>
          {DISCOVERY_WORK_MODES.map((m) => (
            <option key={m} value={m}>
              {WORK_MODE_LABELS[m]}
            </option>
          ))}
        </select>
        <select
          name="verificationStatus"
          defaultValue={query.verificationStatus ?? ""}
          aria-label="Filter by evidence verification"
          className="rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
        >
          <option value="">Any evidence status</option>
          {DISCOVERY_VERIFICATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
        >
          Search candidates
        </button>
      </form>

      {!search.ok ? (
        <p role="alert" className="rounded-md border border-danger bg-surface p-4 text-sm text-danger">
          {search.message}
        </p>
      ) : search.results.length === 0 ? (
        <p className="rounded-lg border border-border-subtle bg-surface-raised p-6 text-sm text-foreground-muted">
          No opted-in candidates matched these filters.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {search.results.map((c) => (
            <li
              key={c.candidate_id}
              className="rounded-lg border border-border-subtle bg-surface-raised p-4"
            >
              <p className="text-base font-semibold text-foreground">
                {c.full_name ?? "Candidate"}
              </p>
              {c.headline && <p className="mt-1 text-sm text-foreground-muted">{c.headline}</p>}
              <p className="mt-2 text-xs text-foreground-muted">
                {[
                  c.location,
                  c.work_mode
                    ?.split(",")
                    .map((m) => WORK_MODE_LABELS[m as OpportunityWorkMode] ?? m)
                    .join(", "),
                ].filter(Boolean).join(" · ") || "Location not specified"} ·{" "}
                {c.verified_evidence_count} checked/verified evidence item
                {c.verified_evidence_count === 1 ? "" : "s"}
              </p>
              {c.matched_skills.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {c.matched_skills.slice(0, 6).map((s) => (
                    <span
                      key={s}
                      className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-xs text-foreground"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              )}
              {c.has_public_portfolio && c.public_handle && (
                <Link
                  href={`/p/${c.public_handle}`}
                  className="mt-3 inline-block text-xs font-medium text-accent underline underline-offset-2"
                >
                  View public portfolio
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
