import Link from "next/link";
import type { ReactNode } from "react";

type StatCardProps = {
  label: string;
  value: ReactNode;
  description?: string;
  href?: string;
  actionLabel?: string;
};

/**
 * Metric tile for workspace overviews. Value must come from real stored data,
 * or the caller must show an honest empty label such as "No data yet".
 */
export function StatCard({ label, value, description, href, actionLabel }: StatCardProps) {
  return (
    <div className="flex h-full flex-col rounded-lg border border-border bg-surface-raised p-5">
      <p className="text-xs font-medium tracking-wide text-foreground-muted uppercase">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
      {description ? <p className="mt-1 text-xs text-foreground-muted">{description}</p> : null}
      {href && actionLabel ? (
        <Link
          href={href}
          className="mt-auto pt-3 text-sm font-medium text-accent underline-offset-2 hover:underline"
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
