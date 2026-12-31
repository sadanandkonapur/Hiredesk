"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { BrandLogo } from "@/components/layout/brand-logo";
import { authNav, publicNav, siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

/**
 * Public site header with a keyboard-accessible mobile menu.
 *
 * The open state is tied to the pathname it was opened on. Navigating to
 * another page therefore closes the menu without an effect that resets state.
 */
export function PublicHeader() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const isOpen = openPath !== null && openPath === pathname;

  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const firstMobileLinkRef = useRef<HTMLAnchorElement>(null);

  const closeMenu = useCallback(() => setOpenPath(null), []);

  useEffect(() => {
    if (!isOpen) return;

    firstMobileLinkRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeMenu();
        toggleRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeMenu]);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-sm text-xl font-bold tracking-tight text-brand-navy"
        >
          <BrandLogo />
          {siteConfig.name}
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {publicNav.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: "ghost" }),
                  "min-h-9 px-4",
                  active && "bg-surface-muted font-semibold",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link href={authNav.login.href} className={cn(buttonVariants({ variant: "ghost" }), "hidden lg:inline-flex")}>
            {authNav.login.label}
          </Link>
          <Link
            href={authNav.getStarted.href}
            className={buttonVariants({ variant: "primary" })}
          >
            {authNav.getStarted.label}
          </Link>
        </div>

        <button
          ref={toggleRef}
          type="button"
          aria-controls={menuId}
          aria-expanded={isOpen}
          onClick={() => setOpenPath(isOpen ? null : pathname)}
          className="inline-flex size-11 items-center justify-center rounded-md text-foreground hover:bg-surface-muted lg:hidden"
        >
          {isOpen ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          <span className="sr-only">{isOpen ? "Close menu" : "Open menu"}</span>
        </button>
      </div>

      <div
        id={menuId}
        hidden={!isOpen}
        className="border-t border-border bg-background px-4 pt-2 pb-6 sm:px-6 lg:hidden"
      >
        <nav aria-label="Mobile primary" className="flex flex-col gap-1">
          {publicNav.map((item, index) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                ref={index === 0 ? firstMobileLinkRef : undefined}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={closeMenu}
                className={cn(
                  buttonVariants({ variant: "ghost" }),
                  "justify-start",
                  active && "bg-surface-muted",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
          <Link
            href={authNav.login.href}
            onClick={closeMenu}
            className={buttonVariants({ variant: "secondary" })}
          >
            {authNav.login.label}
          </Link>
          <Link
            href={authNav.getStarted.href}
            onClick={closeMenu}
            className={buttonVariants({ variant: "primary" })}
          >
            {authNav.getStarted.label}
          </Link>
        </div>
      </div>
    </header>
  );
}
