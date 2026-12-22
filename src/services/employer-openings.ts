import "server-only";
import { z } from "zod";
import {
  OPPORTUNITIES_PAGE_SIZE,
  type OpportunityKind,
  type OpportunityWorkMode,
} from "@/lib/validations/opportunities";
import type { OpportunityFilters } from "@/services/opportunities";

// Only add boards confirmed through the employer's own careers page.
const ashby = [
  { slug: "sarvam", name: "Sarvam" },
  { slug: "sardine", name: "Sardine" },
  { slug: "certifyos", name: "CertifyOS" },
  { slug: "firstwork", name: "Firstwork" },
  { slug: "supabase", name: "Supabase" },
  { slug: "ElevenLabs", name: "ElevenLabs" },
];

const greenhouse = [
  { slug: "gitlab", name: "GitLab" },
  { slug: "twilio", name: "Twilio" },
  { slug: "zscaler", name: "Zscaler" },
  { slug: "newrelic", name: "New Relic" },
  {
    slug: "okta", name: "Okta",
    url: (id: number) => `https://www.okta.com/company/careers/job-listing/?gh_jid=${id}`,
  },
  {
    slug: "rubrik", name: "Rubrik",
    url: (id: number) => `https://www.rubrik.com/company/careers/departments/job.${id}?gh_jid=${id}`,
  },
  {
    slug: "cloudflare", name: "Cloudflare",
    url: (id: number) => `https://boards.greenhouse.io/cloudflare/jobs/${id}?gh_jid=${id}`,
  },
];

interface Board {
  slug: string;
  name: string;
  url?: (id: number) => string;
}

export interface Opening {
  url: string;
  employer: string;
  title: string;
  department?: string | null;
  locations: string[];
  kind: OpportunityKind | null;
  workMode: OpportunityWorkMode | null;
  published: number;
  dateLabel: "First published" | "Last published";
  deadline?: number;
}

const kinds = { FullTime: "full_time", PartTime: "part_time", Intern: "internship" } as const;
const modes = { Remote: "remote", Hybrid: "hybrid", OnSite: "on_site" } as const;
const posting = z.object({
  id: z.uuid(),
  isListed: z.literal(true),
  title: z.string().trim().min(1),
  location: z.string().trim().min(1),
  address: z.object({
    postalAddress: z.object({
      addressCountry: z.string().trim().nullish(),
      addressLocality: z.string().trim().nullish(),
    }).nullish(),
  }).nullish(),
  secondaryLocations: z.array(z.object({ location: z.string().trim().min(1) })).default([]),
  department: z.string().trim().nullish(),
  employmentType: z.enum(["FullTime", "PartTime", "Intern"]),
  workplaceType: z.enum(["Remote", "Hybrid", "OnSite"]).nullish(),
  publishedAt: z.iso.datetime({ offset: true }),
  jobUrl: z.string(),
});

async function fetchJobs(url: string) {
  const response = await fetch(url, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error("Employer job board unavailable");
  return z.object({ jobs: z.array(z.unknown()) }).parse(await response.json()).jobs;
}

async function readAshby(board: Board): Promise<Opening[]> {
  const jobs = await fetchJobs(`https://api.ashbyhq.com/posting-api/job-board/${board.slug}`);
  return jobs.flatMap((raw) => {
    const parsed = posting.safeParse(raw);
    if (!parsed.success) return [];
    const job = parsed.data;
    if (job.jobUrl !== `https://jobs.ashbyhq.com/${board.slug}/${job.id}`) return [];
    const { addressCountry: country, addressLocality: city } = job.address?.postalAddress ?? {};
    const location = country && city === job.location && country !== city
      ? `${job.location}, ${country}`
      : job.location;

    return [{
      url: job.jobUrl,
      employer: board.name,
      title: job.title,
      department: job.department,
      locations: [...new Set([location, ...job.secondaryLocations.map((s) => s.location)])],
      kind: kinds[job.employmentType],
      workMode: job.workplaceType ? modes[job.workplaceType] : null,
      published: Date.parse(job.publishedAt),
      dateLabel: "Last published",
    }];
  });
}

const greenhousePosting = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1),
  location: z.object({ name: z.string().trim().min(1) }),
  absolute_url: z.string(),
  first_published: z.iso.datetime({ offset: true }),
  application_deadline: z.iso.datetime({ offset: true }).nullish(),
  metadata: z.array(z.object({ name: z.string(), value: z.unknown() })).nullish(),
});

async function readGreenhouse(board: Board): Promise<Opening[]> {
  const jobs = await fetchJobs(`https://boards-api.greenhouse.io/v1/boards/${board.slug}/jobs`);
  return jobs.flatMap((raw) => {
    const parsed = greenhousePosting.safeParse(raw);
    if (!parsed.success) return [];
    const job = parsed.data;
    const expected = board.url?.(job.id) ??
      `https://job-boards.greenhouse.io/${board.slug}/jobs/${job.id}`;
    if (job.absolute_url !== expected) return [];

    const field = (name: string) => job.metadata?.find((m) => m.name === name)?.value;
    const employment = field("Employment Type");
    const arrangement = field("Work Arrangement") ?? job.location.name;
    const cities = field("Job Posting Location");
    const department = field("Division") ?? field("Area of interest");
    // Greenhouse does not require employment type or work mode. Leave unknowns blank.
    return [{
      url: job.absolute_url,
      employer: board.name,
      title: job.title,
      department: typeof department === "string" ? department : null,
      locations: Array.isArray(cities) && cities.length && cities.every((c) => typeof c === "string")
        ? cities : [job.location.name],
      kind: /\bintern(ship)?\b/i.test(job.title) ? "internship"
        : employment === "Fulltime Employee" || employment === "Full-time" ? "full_time" : null,
      workMode: arrangement === "Hybrid" ? "hybrid" : arrangement === "On-site" ? "on_site"
        : typeof arrangement === "string" && /^remote\b/i.test(arrangement) ? "remote" : null,
      published: Date.parse(job.first_published),
      dateLabel: "First published",
      deadline: job.application_deadline ? Date.parse(job.application_deadline) : undefined,
    }];
  });
}

// Share only public postings across requests. A failed refresh never extends stale listings.
const cache = new Map<string, { expires: number; request: Promise<Opening[]> }>();

function loadBoard(board: Board, readBoard: (board: Board) => Promise<Opening[]>) {
  const now = Date.now();
  const cached = cache.get(board.slug);
  if (cached && cached.expires > now) return cached.request;
  const request = readBoard(board).catch((error) => {
    cache.delete(board.slug);
    throw error;
  });
  cache.set(board.slug, { expires: now + 60_000, request });
  return request;
}

const DAY = 86_400_000;
const developerTitle = /\b(?:(?:software(?: development)?|back[ -]?end|front[ -]?end|full[ -]?stack|mobile|android|ios|web|platform|product|application|embedded|developer experience) engineer(?:ing intern)?|developer(?! (?:platform|tools|experience|community))|sde|swe)\b/i;
const otherTitle = /\b(?:manager|director|head of|recruiter|sales|marketing|advocate|relations|evangelist|writer|account executive|solutions architect)\b/i;

function isDeveloperRole(title: string) {
  return developerTitle.test(title) && !otherTitle.test(title);
}

function locationMatches(value: string, query: string) {
  const location = value.toLowerCase();
  if (query === "india") {
    return /\bindia\b|,\s*ind$|^(?:bengaluru|bangalore|mumbai|gurugram|gurgaon|pune|chennai|new delhi|delhi|noida|hyderabad)$/.test(location);
  }
  if (query === "bangalore" || query === "bengaluru") return /\b(bangalore|bengaluru)\b/.test(location);
  return location.includes(query);
}

// Rotate employers within each recency band. A large batch from one company
// should not push every other employer off the first page.
function mixEmployers(jobs: Opening[], now: number) {
  const counts = new Map<string, number>();
  return jobs.map((job) => {
    const age = now - job.published;
    const band = age < DAY ? 0 : age < 7 * DAY ? 1 : 2;
    const key = `${band}:${job.employer}`;
    const rank = counts.get(key) ?? 0;
    counts.set(key, rank + 1);
    return { job, band, rank };
  }).sort((a, b) => a.band - b.band || a.rank - b.rank).map(({ job }) => job);
}

interface EmployerFilters extends OpportunityFilters {
  days?: 1 | 7 | 30;
  allRoles?: boolean;
}

export async function loadEmployerOpenings(filters: EmployerFilters) {
  const results = await Promise.allSettled([
    ...ashby.map((board) => loadBoard(board, readAshby)),
    ...greenhouse.map((board) => loadBoard(board, readGreenhouse)),
  ]);
  const now = Date.now();
  const cutoff = now - (filters.days ?? 30) * DAY;
  const terms = filters.q?.toLowerCase().split(/\s+/) ?? [];
  const location = filters.location?.toLowerCase();
  const recent = results
    .flatMap((result) => result.status === "fulfilled" ? result.value : [])
    .filter((job) => {
      if (!(job.published >= cutoff && job.published <= now)) return false;
      if (job.deadline !== undefined && job.deadline <= now) return false;
      const developer = isDeveloperRole(job.title);
      if (!filters.allRoles && !developer) return false;
      if (filters.kind && job.kind !== filters.kind) return false;
      if (filters.workMode && job.workMode !== filters.workMode) return false;
      if (location && !job.locations.some((l) => locationMatches(l, location))) return false;
      const text = [job.employer, job.title, job.department, ...job.locations,
        developer ? "software developer" : ""].join(" ").toLowerCase();
      return terms.every((term) => text.includes(term));
    })
    .sort((a, b) => b.published - a.published || a.url.localeCompare(b.url));
  const matches = mixEmployers(recent, now);
  const totalPages = Math.max(1, Math.ceil(matches.length / OPPORTUNITIES_PAGE_SIZE));
  const page = Math.min(totalPages, Math.max(1, filters.page ?? 1));
  const start = (page - 1) * OPPORTUNITIES_PAGE_SIZE;
  return {
    items: matches.slice(start, start + OPPORTUNITIES_PAGE_SIZE),
    total: matches.length,
    companyCount: new Set(matches.map((job) => job.employer)).size,
    page,
    totalPages,
    unavailable: results.some((r) => r.status === "rejected"),
  };
}
