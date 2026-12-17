import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  /** Next action. Omit only when no next step exists yet. */
  action?: { label: string; href: string };
  children?: ReactNode;
};

/**
 * Shown where data will appear but does not exist yet.
 * Never fill an empty state with sample or placeholder content.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  children,
}: EmptyStateProps) {
  return (
    <section
      aria-labelledby="empty-state-title"
      className="flex flex-col items-center rounded-lg border border-dashed border-border bg-surface-muted px-6 py-12 text-center"
    >
      <span
        aria-hidden="true"
        className="flex size-12 items-center justify-center rounded-full bg-surface-raised text-accent"
      >
        <Icon className="size-6" />
      </span>
      <h2
        id="empty-state-title"
        className="mt-4 text-lg leading-7 font-semibold text-foreground"
      >
        {title}
      </h2>
      <p className="mt-2 max-w-md text-foreground-muted">{description}</p>
      {children ? <div className="mt-4">{children}</div> : null}
      {action ? (
        <Link
          href={action.href}
          className={buttonVariants({ variant: "primary", className: "mt-6" })}
        >
          {action.label}
        </Link>
      ) : null}
    </section>
  );
}
