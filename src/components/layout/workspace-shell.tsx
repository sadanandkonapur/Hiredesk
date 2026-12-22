import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { WorkspaceNav, type WorkspaceNavItem } from "@/components/layout/workspace-nav";
import { BrandLogo } from "@/components/layout/brand-logo";

export type { WorkspaceNavItem };

/**
 * Shell for signed-in areas. Brand header, sidebar navigation at `lg`, sheet menu below,
 * and a sign-out form that POSTs to /logout. Presentation only: access is decided by the layout guard.
 */
export function WorkspaceShell({
  areaLabel,
  nav = [],
  children,
}: {
  areaLabel: string;
  nav?: readonly WorkspaceNavItem[];
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-surface-muted">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface-raised focus:px-4 focus:py-2 focus:text-foreground focus:shadow"
      >
        Skip to main content
      </a>

      <header className="border-b border-border bg-brand-navy text-brand-navy-foreground">
        <div className="mx-auto flex w-full max-w-[80rem] items-center justify-between gap-4 px-4 py-3 md:px-6">
          <div className="min-w-0">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 text-base font-semibold tracking-tight text-brand-navy-foreground"
            >
              <BrandLogo className="size-8 sm:size-9" />
              HireDesk
            </Link>
            <p className="truncate text-xs text-brand-navy-foreground/75">{areaLabel}</p>
          </div>
          <form action="/logout" method="post">
            <Button
              type="submit"
              variant="secondary"
              className="border-brand-navy-foreground/30 bg-transparent text-brand-navy-foreground hover:bg-brand-navy-foreground/10"
            >
              Log out
            </Button>
          </form>
        </div>
      </header>

      <div className="mx-auto flex w-full min-w-0 max-w-[80rem] flex-1 flex-col lg:flex-row">
        <WorkspaceNav nav={nav} />
        <div className="flex min-w-0 flex-1 flex-col">
          <main
            id="main-content"
            tabIndex={-1}
            className="min-w-0 flex-1 px-4 py-5 sm:py-6 md:px-6 md:py-8 lg:px-8"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
