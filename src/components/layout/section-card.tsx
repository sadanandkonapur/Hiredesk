import type { ReactNode } from "react";

type SectionCardProps = {
  heading: string;
  description?: string;
  children: ReactNode;
};

/** Titled content block used for grouping on public pages. */
export function SectionCard({ heading, description, children }: SectionCardProps) {
  return (
    <section className="rounded-lg border border-border bg-surface-raised p-6">
      <h2 className="text-lg leading-7 font-semibold text-foreground">{heading}</h2>
      {description ? (
        <p className="mt-1 text-foreground-muted">{description}</p>
      ) : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
