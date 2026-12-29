"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type WorkspaceNavItem = { label: string; href: string };

function isActivePath(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === "/dashboard") return false;
  // Candidate search has its own link, so Overview covers only the organization pages.
  if (href === "/recruiter") return pathname.startsWith("/recruiter/orgs/");
  return pathname.startsWith(`${href}/`);
}

function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={cn(
        "ml-2 inline-block size-1.5 shrink-0 rounded-full bg-current",
        pending ? "animate-pulse opacity-100" : "opacity-0",
      )}
    />
  );
}

function NavLinks({
  nav,
  pathname,
  horizontal,
}: {
  nav: readonly WorkspaceNavItem[];
  pathname: string;
  horizontal?: boolean;
}) {
  return (
    <ul className={cn(horizontal ? "flex flex-wrap gap-2" : "flex flex-col gap-1")}>
      {nav.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <li key={item.href} className={horizontal ? "max-w-full" : undefined}>
            <Link
              href={item.href}
              prefetch
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-medium transition-colors lg:min-h-9",
                active
                  ? "bg-brand-navy text-brand-navy-foreground"
                  : "text-foreground-muted hover:bg-surface-muted hover:text-foreground",
                horizontal && !active && "border border-border bg-surface-raised",
              )}
            >
              <span className="truncate">{item.label}</span>
              <LinkPending />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Active-aware workspace navigation: sidebar on large screens, wrapped links above the page below `lg`. */
export function WorkspaceNav({ nav }: { nav: readonly WorkspaceNavItem[] }) {
  const pathname = usePathname();

  if (nav.length === 0) return null;

  return (
    <>
      <nav
        aria-label="Workspace"
        className="hidden w-56 shrink-0 border-r border-border bg-surface-raised lg:block"
      >
        <div className="sticky top-0 px-3 py-6">
          <NavLinks nav={nav} pathname={pathname} />
        </div>
      </nav>

      <nav
        aria-label="Workspace"
        className="w-full min-w-0 border-b border-border bg-surface-raised px-4 py-3 lg:hidden"
      >
        <NavLinks nav={nav} pathname={pathname} horizontal />
      </nav>
    </>
  );
}
