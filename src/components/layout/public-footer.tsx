import Link from "next/link";
import { BrandLogo } from "@/components/layout/brand-logo";
import { publicNav, siteConfig } from "@/config/site";

export function PublicFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface-muted">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row md:justify-between lg:px-8">
        <div className="max-w-sm">
          <p className="flex items-center gap-2 text-lg font-semibold tracking-tight text-brand-navy">
            <BrandLogo loading="lazy" />
            {siteConfig.name}
          </p>
          <p className="mt-2 text-sm text-foreground-muted">{siteConfig.tagline}</p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {publicNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-sm text-foreground-muted hover:text-foreground"
            >
              {item.label}
            </Link>
          ))}
          <Link href="/privacy" className="rounded-sm text-foreground-muted hover:text-foreground">
            Privacy notice
          </Link>
        </nav>
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-foreground-muted sm:px-6 lg:px-8">
          © {year} {siteConfig.name}. Launch legal pages are added before public launch.
        </p>
      </div>
    </footer>
  );
}
