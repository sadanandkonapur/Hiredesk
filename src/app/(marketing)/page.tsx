import { BadgeCheck, Radar, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { HeroIllustration } from "@/components/marketing/hero-illustration";
import { buttonVariants } from "@/components/ui/button";
import { authNav } from "@/config/site";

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

export default function HomePage() {
  return (
    <div className="flex flex-col gap-16">
      <section
        aria-labelledby="hero-heading"
        className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]"
      >
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-accent">Build your profile, show your proof of work, and find opportunities.</p>
          <h1
            id="hero-heading"
            className="mt-3 text-4xl leading-tight font-semibold tracking-tight text-foreground sm:text-5xl"
          >
            Discover opportunities. Prove your skills.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-7 text-foreground-muted">
            HireDesk connects what you have actually built with the people who are hiring. Build your career
            with a profile that you control, and connect with recruiters and mentors who can see the proof.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href={authNav.getStarted.href} className={buttonVariants({ variant: "primary" })}>
              {authNav.getStarted.label}
            </Link>
            <Link href="/opportunities" className={buttonVariants({ variant: "secondary" })}>
              Browse opportunities
            </Link>
          </div>
        </div>
        {/* Decorative. Shown beside the text from lg, where there is room for it. */}
        <HeroIllustration className="mx-auto hidden max-w-md lg:block" />
      </section>

      <section aria-labelledby="pillars-heading">
        <h2 id="pillars-heading" className="text-2xl leading-8 font-semibold text-foreground">
          What HireDesk is built around
        </h2>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <article key={pillar.title} className="rounded-lg border border-border bg-surface-raised p-6">
                <span className="flex size-10 items-center justify-center rounded-md bg-accent-subtle text-accent">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg leading-7 font-semibold text-foreground">{pillar.title}</h3>
                <p className="mt-2 text-foreground-muted">{pillar.text}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
