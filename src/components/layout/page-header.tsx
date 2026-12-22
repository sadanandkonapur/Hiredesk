import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string;
  action?: ReactNode;
};

/** Page heading, short explanation, and an optional primary action. */
export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b border-border pb-6 md:pb-8 xl:flex-row xl:items-end xl:justify-between">
      <div className="min-w-0 max-w-2xl">
        <h1 className="text-2xl leading-8 font-semibold tracking-tight text-brand-navy sm:text-[1.875rem] sm:leading-9">
          {title}
        </h1>
        {description ? (
          <p className="mt-2 text-[0.9375rem] leading-6 text-foreground-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
