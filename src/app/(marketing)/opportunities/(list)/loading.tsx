import { PageHeader } from "@/components/layout/page-header";

/**
 * Shown at once on click while job boards load. It sits in the (list) group so that it does not
 * wrap opportunities/[id], where streaming would turn a missing opportunity into a 200 response.
 */
export default function Loading() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Opportunity Radar"
        description="Find recent software development jobs and other openings from employers."
      />
      <p role="status" className="sr-only">
        Loading opportunities…
      </p>
      <div aria-hidden="true" className="animate-pulse space-y-8">
        <div className="h-72 rounded-lg bg-surface-muted lg:h-24" />
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-40 rounded-lg bg-surface-muted" />
          ))}
        </div>
      </div>
    </div>
  );
}
