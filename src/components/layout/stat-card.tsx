import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type StatTone = "forest" | "gold" | "clay" | "sand";

type StatCardProps = {
  label: string;
  value: ReactNode;
  description?: string;
  href?: string;
  actionLabel?: string;
  tone?: StatTone;
};

const tones: Record<StatTone, { card: string; muted: string; link: string }> = {
  forest: {
    card: "bg-brand-navy text-brand-navy-foreground",
    muted: "text-brand-navy-foreground/85",
    link: "text-gold",
  },
  gold: {
    card: "bg-gold text-gold-foreground",
    muted: "text-gold-foreground/80",
    link: "text-gold-foreground",
  },
  clay: {
    card: "bg-terracotta text-terracotta-foreground",
    muted: "text-terracotta-foreground/80",
    link: "text-terracotta-foreground",
  },
  sand: {
    card: "border border-border bg-surface-raised text-foreground",
    muted: "text-foreground-muted",
    link: "text-accent",
  },
};

/**
 * Metric tile for workspace overviews. Value must come from real stored data,
 * or the caller must show an honest empty label such as "No data yet".
 */
export function StatCard({
  label,
  value,
  description,
  href,
  actionLabel,
  tone = "sand",
}: StatCardProps) {
  const style = tones[tone];
  return (
    <div className={cn("flex h-full flex-col rounded-lg p-5 shadow-sm", style.card)}>
      <p className={cn("text-xs font-medium tracking-wide uppercase", style.muted)}>{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
      {description ? <p className={cn("mt-1 text-xs", style.muted)}>{description}</p> : null}
      {href && actionLabel ? (
        <Link
          href={href}
          className={cn("mt-auto pt-3 text-sm font-medium underline-offset-2 hover:underline", style.link)}
        >
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
