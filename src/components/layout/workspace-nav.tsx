"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type WorkspaceNavItem = { label: string; href: string };

function isActivePath(pathname: string, href: string): boolean {
  if (pathname === href) return true;
  if (href === "/dashboard") return false;
  return pathname.startsWith(`${href}/`);
}

function NavLinks({
  nav,
  pathname,
  onNavigate,
  className,
}: {
  nav: readonly WorkspaceNavItem[];
  pathname: string;
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-col gap-1", className)}>
      {nav.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={onNavigate}
              className={cn(
                "block rounded-md px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-accent-subtle text-accent"
                  : "text-foreground-muted hover:bg-surface-muted hover:text-foreground",
              )}
            >
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Active-aware workspace navigation: sidebar on large screens, sheet menu below `lg`. */
export function WorkspaceNav({ nav }: { nav: readonly WorkspaceNavItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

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

      <div className="border-b border-border bg-surface-raised px-4 py-2 lg:hidden">
        <Button
          type="button"
          variant="secondary"
          aria-expanded={open}
          aria-controls={titleId}
          onClick={() => setOpen(true)}
        >
          Menu
        </Button>
      </div>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="presentation">
          <button
            type="button"
            className="absolute inset-0 bg-brand-navy/40"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <div
            id={titleId}
            role="dialog"
            aria-modal="true"
            aria-label="Workspace navigation"
            className="absolute inset-y-0 left-0 flex w-[min(18rem,88vw)] flex-col bg-surface-raised shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-brand-navy">Navigate</p>
              <Button type="button" variant="ghost" aria-label="Close menu" onClick={() => setOpen(false)}>
                Close
              </Button>
            </div>
            <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-3 py-4">
              <NavLinks nav={nav} pathname={pathname} onNavigate={() => setOpen(false)} />
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}
