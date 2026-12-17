import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ApplicationStatus } from "@/lib/validations/opportunities";

export interface RecruiterOverviewMetrics {
  activeJobs: number;
  applicants: number;
  shortlisted: number;
  interviews: number;
  offers: number;
  hires: number;
}

export interface JobPerformanceRow {
  jobId: string;
  title: string;
  status: string;
  applications: number;
  shortlisted: number;
  hired: number;
}

export interface RecruiterWorkloadRow {
  actorId: string;
  eventsCount: number;
}

export interface OrgAnalyticsSnapshot {
  overview: RecruiterOverviewMetrics;
  jobPerformance: JobPerformanceRow[];
  recruiterWorkload: RecruiterWorkloadRow[];
}

export function computeRecruiterAnalytics(input: {
  jobs: Array<{ id: string; title: string; status: string }>;
  applications: Array<{ id: string; opportunity_id: string; status: ApplicationStatus }>;
  interviewsCount: number;
  applicationEvents: Array<{ actor_id: string | null }>;
}): OrgAnalyticsSnapshot {
  const activeJobs = input.jobs.filter((j) => j.status === "published").length;
  const applicants = input.applications.length;
  const shortlisted = input.applications.filter((a) => a.status === "shortlisted").length;
  const offers = input.applications.filter((a) => a.status === "offer").length;
  const hires = input.applications.filter((a) => a.status === "hired").length;

  const jobPerformance: JobPerformanceRow[] = input.jobs.map((job) => {
    const jobApps = input.applications.filter((a) => a.opportunity_id === job.id);
    return {
      jobId: job.id,
      title: job.title,
      status: job.status,
      applications: jobApps.length,
      shortlisted: jobApps.filter((a) => a.status === "shortlisted").length,
      hired: jobApps.filter((a) => a.status === "hired").length,
    };
  });

  const workloadMap = new Map<string, number>();
  for (const ev of input.applicationEvents) {
    if (!ev.actor_id) continue;
    workloadMap.set(ev.actor_id, (workloadMap.get(ev.actor_id) ?? 0) + 1);
  }

  const recruiterWorkload: RecruiterWorkloadRow[] = Array.from(workloadMap.entries())
    .map(([actorId, eventsCount]) => ({ actorId, eventsCount }))
    .sort((a, b) => b.eventsCount - a.eventsCount);

  return {
    overview: {
      activeJobs,
      applicants,
      shortlisted,
      interviews: input.interviewsCount,
      offers,
      hires,
    },
    jobPerformance,
    recruiterWorkload,
  };
}

export async function loadOrgAnalytics(
  supabase: SupabaseClient,
  organizationId: string,
  days?: number,
): Promise<OrgAnalyticsSnapshot> {
  const sinceIso =
    days && days > 0 ? new Date(Date.now() - days * 86_400_000).toISOString() : null;

  const { data: jobsData } = await supabase
    .from("opportunities")
    .select("id, title, status")
    .eq("organization_id", organizationId);

  const jobs = (jobsData ?? []) as Array<{ id: string; title: string; status: string }>;
  const jobIds = jobs.map((j) => j.id);

  if (jobIds.length === 0) {
    return computeRecruiterAnalytics({
      jobs: [],
      applications: [],
      interviewsCount: 0,
      applicationEvents: [],
    });
  }

  let appsQuery = supabase
    .from("applications")
    .select("id, opportunity_id, status")
    .in("opportunity_id", jobIds);
  if (sinceIso) appsQuery = appsQuery.gte("submitted_at", sinceIso);

  let interviewsQuery = supabase
    .from("interviews")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", organizationId);
  if (sinceIso) interviewsQuery = interviewsQuery.gte("scheduled_at", sinceIso);

  const [{ data: appsData }, { count: interviewsCount }] = await Promise.all([
    appsQuery,
    interviewsQuery,
  ]);

  const applications = (appsData ?? []) as Array<{
    id: string;
    opportunity_id: string;
    status: ApplicationStatus;
  }>;
  const appIds = applications.map((a) => a.id);

  let eventsData: Array<{ actor_id: string | null }> = [];
  if (appIds.length > 0) {
    let evQuery = supabase
      .from("application_events")
      .select("actor_id")
      .in("application_id", appIds);
    if (sinceIso) evQuery = evQuery.gte("created_at", sinceIso);
    const { data } = await evQuery;
    eventsData = (data ?? []) as Array<{ actor_id: string | null }>;
  }

  return computeRecruiterAnalytics({
    jobs,
    applications,
    interviewsCount: interviewsCount ?? 0,
    applicationEvents: eventsData,
  });
}
