import { ArrowRight, BadgeCheck, Radar, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeroIllustration } from "@/components/marketing/hero-illustration";
import { HeroScene } from "@/components/marketing/hero-scene";
import { ProductTour } from "@/components/marketing/product-tour";
import { RollingLabel } from "@/components/marketing/rolling-label";
import { buttonVariants } from "@/components/ui/button";
import { authNav } from "@/config/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Discover opportunities. Prove your skills.",
};

const pillars = [
  {
    icon: BadgeCheck,
    title: "Your profile, in your words",
    text: "Build a profile from your education, experience and skills. Anything an AI tool suggests waits for your approval before it is saved.",
  },
  {
    icon: ShieldCheck,
    title: "Evidence labeled honestly",
    text: "Projects, repositories and certificates are shown as your claim, a checked link, or a verified record. Nothing is marked verified unless it was checked.",
  },
  {
    icon: Radar,
    title: "Find recent openings",
    text: "Filter opportunities by role, location and work mode. Check the publication date and follow the link to the employer’s original listing.",
  },
] as const;

/** Shortcuts to real filters on the opportunities page. */
const shortcuts = [
  { label: "Internships", href: "/opportunities?kind=internship&roles=all" },
  { label: "Remote roles", href: "/opportunities?workMode=remote&roles=all" },
  { label: "Posted this week", href: "/opportunities?days=7&roles=all" },
] as const;

const largeButton = "group min-h-12 px-6 text-base md:min-h-12";

/** Extends a section to the viewport edges from inside the page container of PublicShell. */
const fullBleed = "mx-[calc(50%-50vw)]";
const container = "mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-12 sm:gap-24">
      <section
        aria-labelledby="hero-heading"
        className={cn("relative isolate -mt-8 pt-8 pb-24 sm:-mt-12 sm:pt-16 sm:pb-40", fullBleed)}
      >
        <HeroScene />
        <div
          className={cn(
            container,
            "grid items-center gap-8 lg:gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,29rem)]",
          )}
        >
          <div>
            <h1
              id="hero-heading"
              className="text-4xl leading-[1.05] font-semibold tracking-tight text-foreground sm:text-6xl xl:text-[4.25rem]"
            >
              Discover opportunities. Prove your skills.
            </h1>
            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row">
              <Link
                href={authNav.getStarted.href}
                className={cn(buttonVariants({ variant: "primary" }), largeButton)}
              >
                <RollingLabel>{authNav.getStarted.label}</RollingLabel>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/opportunities" className={cn(buttonVariants({ variant: "secondary" }), largeButton)}>
                <RollingLabel>Browse opportunities</RollingLabel>
              </Link>
            </div>
            <nav aria-label="Opportunity shortcuts" className="mt-4 flex flex-wrap gap-x-5">
              {shortcuts.map((shortcut) => (
                <Link
                  key={shortcut.href}
                  href={shortcut.href}
                  className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground"
                >
                  {shortcut.label}
                </Link>
              ))}
            </nav>
          </div>
          <ProductTour />
        </div>
      </section>

      <section aria-labelledby="pillars-heading">
        <h2
          id="pillars-heading"
          className="max-w-xl text-3xl leading-tight font-semibold tracking-tight text-foreground sm:text-4xl"
        >
          What HireDesk is built around
        </h2>
        <div className="mt-8 grid gap-8 border-t border-border-control pt-8 md:grid-cols-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article key={pillar.title}>
                <Icon className="size-7 text-accent" strokeWidth={1.5} aria-hidden="true" />
                <h3 className="mt-4 text-xl leading-7 font-semibold text-foreground">{pillar.title}</h3>
                <p className="mt-2 text-foreground-muted">{pillar.text}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* content-visibility pauses the illustration while this section is off screen. */}
      <section
        aria-labelledby="hiring-heading"
        className="grid items-center gap-8 rounded-lg bg-surface-raised [contain-intrinsic-size:auto_28rem] [content-visibility:auto] p-6 sm:p-10 lg:grid-cols-2 lg:px-14"
      >
        <div>
          <h2
            id="hiring-heading"
            className="text-3xl leading-tight font-semibold tracking-tight text-foreground sm:text-4xl"
          >
            Hiring? Start with the work.
          </h2>
          <p className="mt-4 max-w-md text-lg leading-7 text-foreground-muted">
            Search candidates who chose to be found, and review their projects and evidence before you
            decide whom to contact.
          </p>
          <Link href="/companies" className={cn(buttonVariants({ variant: "secondary" }), largeButton, "mt-6")}>
            <RollingLabel>Set up your hiring team</RollingLabel>
          </Link>
        </div>
        {/* Decorative. Shown beside the text from lg, where there is room for it. */}
        <HeroIllustration className="mx-auto hidden max-w-sm lg:block" />
      </section>
    </div>
  );
}
