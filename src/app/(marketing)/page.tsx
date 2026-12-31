import { Search, BadgeCheck, Radar, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeroIllustration } from "@/components/marketing/hero-illustration";
import { HeroScene } from "@/components/marketing/hero-scene";
import { ProductTour } from "@/components/marketing/product-tour";
import { RollingLabel } from "@/components/marketing/rolling-label";
import { buttonVariants } from "@/components/ui/button";
import Form from "next/form";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Discover opportunities. Prove your skills.",
};

const pillars = [
  {
    icon: BadgeCheck,
    title: "Build your profile",
    text: "Build a profile from your education, experience and skills. Anything an AI tool suggests waits for your approval before it is saved.",
  },
  {
    icon: ShieldCheck,
    title: "Show your work",
    text: "Link your projects and certificates. Employers can see which links have been checked and which records have been verified.",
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
        className={cn("relative isolate -mt-8 sm:-mt-12", fullBleed)}
      >
        <div className={cn(container, "py-10 sm:py-14 lg:py-24")}>
          <div className="max-w-xl lg:w-1/2">
            <h1 id="hero-heading" className="text-[clamp(2.25rem,9vw,4.6rem)] leading-[1.01] font-semibold tracking-[-0.055em] lg:text-[clamp(3.7rem,5.6vw,4.6rem)]">
              Discover opportunities.{" "}
              <em className="block font-serif font-normal tracking-[-0.045em]">Prove your skills.</em>
            </h1>
            <p className="mt-6 max-w-md text-base leading-relaxed text-foreground-muted sm:text-lg">
              Find jobs and internships, then show employers what you can do with projects, code and certificates.
            </p>
            <Form action="/opportunities" role="search" className="mt-7 flex max-w-lg items-center gap-2 rounded-full border border-border bg-surface-raised p-1.5 pl-4 shadow-lg shadow-brand-navy/5 focus-within:ring-2 focus-within:ring-accent">
              <input type="hidden" name="roles" value="all" />
              <Search className="size-5 shrink-0 text-foreground-muted" aria-hidden="true" />
              <input name="q" type="search" aria-label="Search open roles" placeholder="Role or company" className="min-w-0 flex-1 text-base" />
              <button type="submit" className={cn(buttonVariants(), "min-h-11 px-4 md:min-h-12 sm:px-7")}>Search</button>
            </Form>
            <nav aria-label="Opportunity shortcuts" className="mt-3 flex flex-wrap gap-x-3 text-xs font-medium sm:gap-x-6 sm:text-sm">
              {shortcuts.map(({ href, label }) => (
                <Link key={href} href={href} className="inline-flex min-h-11 items-center underline decoration-accent/30 underline-offset-4 hover:decoration-accent">
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
        <HeroScene />
      </section>

      <section aria-labelledby="pillars-heading" className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
        <div>
          <h2 id="pillars-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">How HireDesk works</h2>
          {pillars.map(({ icon: Icon, title, text }) => (
            <article key={title} className="mt-7 flex gap-4">
              <Icon className="size-11 shrink-0 rounded-md bg-surface-muted p-2.5" aria-hidden="true" />
              <div>
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-1 leading-relaxed text-foreground-muted">{text}</p>
              </div>
            </article>
          ))}
        </div>
        <ProductTour />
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
