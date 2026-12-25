"use client";

import { ArrowRight, BadgeCheck, Building2, Radar, Search, UserRound } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { cn } from "@/lib/utils";

/**
 * Fixed questions and answers about the product. They are written copy, not model output, and the
 * card says so. Keep each answer to what the linked page can do today.
 */
const topics = [
  {
    id: "profile",
    label: "Profile",
    icon: UserRound,
    question: "Will AI rewrite my profile?",
    answer:
      "Only if you agree. AI tools can suggest wording and skills, but each suggestion waits for your approval before it is saved.",
    action: { label: "Create your profile", href: "/register" },
  },
  {
    id: "evidence",
    label: "Evidence",
    icon: BadgeCheck,
    question: "How do I show that I can do the work?",
    answer:
      "Add projects, repositories and certificates. Each one is labeled as your claim, a checked link or a verified record, so people know what they are looking at.",
    action: { label: "Read our principles", href: "/about" },
  },
  {
    id: "openings",
    label: "Openings",
    icon: Radar,
    question: "Where do the openings come from?",
    answer:
      "From HireDesk recruiters and from employers’ own job boards. Every employer listing shows its date and links to the original.",
    action: { label: "Browse opportunities", href: "/opportunities" },
  },
  {
    id: "hiring",
    label: "Hiring",
    icon: Building2,
    question: "I’m hiring. Who can I find here?",
    answer:
      "Candidates who have chosen to share their profiles with recruiters. Search by skill, location and work mode, then review their work.",
    action: { label: "See how talent search works", href: "/talent" },
  },
] as const;

export function ProductTour({ className }: { className?: string }) {
  const [active, setActive] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const baseId = useId();

  function handleKeyDown(event: KeyboardEvent) {
    const last = topics.length - 1;
    const next = {
      ArrowRight: active === last ? 0 : active + 1,
      ArrowLeft: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="rounded-lg border border-border bg-surface-raised shadow-xl shadow-brand-navy/10">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <BrandLogo className="size-8 sm:size-8" />
            Quick tour
          </p>
          <span className="rounded-full bg-accent-subtle px-3 py-1 text-xs font-medium text-foreground-muted">
            Common questions
          </span>
        </div>

        {/* Panels share one grid cell, so the card keeps its height when the topic changes. */}
        <div className="grid px-4 py-5 sm:px-5 sm:py-6">
          {topics.map((topic, index) => {
            const selected = index === active;
            return (
              <div
                key={topic.id}
                id={`${baseId}-${topic.id}-panel`}
                role="tabpanel"
                aria-labelledby={`${baseId}-${topic.id}-tab`}
                aria-hidden={!selected}
                inert={!selected}
                className={cn("col-start-1 row-start-1 flex flex-col gap-4", !selected && "invisible")}
              >
                <p
                  className={cn(
                    "max-w-[85%] self-end rounded-lg rounded-br-sm bg-brand-navy px-4 py-3 text-brand-navy-foreground",
                    selected && "animate-bubble-in",
                  )}
                >
                  {topic.question}
                </p>
                <div
                  className={cn(
                    "max-w-[92%] self-start rounded-lg rounded-bl-sm bg-surface-muted px-4 py-3 text-foreground",
                    selected && "animate-bubble-in [animation-delay:80ms]",
                  )}
                >
                  <p>{topic.answer}</p>
                  <Link
                    href={topic.action.href}
                    className="group mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-sm font-semibold text-accent underline-offset-4 hover:underline md:min-h-9"
                  >
                    {topic.action.label}
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* A real search. next/form keeps the page in place while results load, and still works without JavaScript. */}
        <Form action="/opportunities" role="search" className="border-t border-border p-4 sm:p-5">
          <input type="hidden" name="roles" value="all" />
          <label htmlFor={`${baseId}-q`} className="text-sm font-medium text-foreground">
            Search open roles
          </label>
          <div className="mt-2 flex gap-2">
            <input
              id={`${baseId}-q`}
              name="q"
              type="search"
              placeholder="Role or company"
              className="min-h-11 w-full min-w-0 rounded-full border border-border-control bg-surface-raised px-4 text-base text-foreground placeholder:text-foreground-muted"
            />
            <button
              type="submit"
              className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent text-accent-foreground transition-colors hover:bg-accent-hover"
            >
              <Search className="size-5" aria-hidden="true" />
              <span className="sr-only">Search</span>
            </button>
          </div>
        </Form>
      </div>

      <div
        role="tablist"
        aria-label="Tour topics"
        onKeyDown={handleKeyDown}
        className="grid grid-cols-4 gap-1 rounded-lg border border-border bg-surface-raised p-1.5 shadow-lg shadow-brand-navy/10"
      >
        {topics.map((topic, index) => {
          const Icon = topic.icon;
          const selected = index === active;
          return (
            <button
              key={topic.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={`${baseId}-${topic.id}-tab`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${baseId}-${topic.id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(index)}
              className={cn(
                "flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-1 text-sm sm:min-h-12 sm:flex-row sm:gap-2 font-medium transition-colors",
                selected ? "bg-accent text-accent-foreground" : "text-foreground-muted hover:bg-surface-muted",
              )}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {topic.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
