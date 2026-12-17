import { EVIDENCE_TYPE_LABELS, evidenceStatusLabel } from "@/lib/validations/evidence";
import { formatDateRange } from "@/lib/profile/format";
import type { PublicPortfolioData } from "@/services/portfolio";

/**
 * Pure public portfolio view. Renders ONLY fields returned by the restricted
 * public read path. Email, phone, resumes, and private items are never passed here.
 */
export function PublicPortfolioView({ data }: { data: PublicPortfolioData }) {
  const { profile, skills, projects, evidence } = data;

  return (
    <div className="space-y-8">
      <header className="rounded-lg border border-border-subtle bg-surface-raised p-6">
        <h1 className="text-2xl font-semibold text-foreground">
          {profile.full_name || `@${data.handle}`}
        </h1>
        {profile.headline && (
          <p className="mt-1 text-base text-foreground">{profile.headline}</p>
        )}
        <p className="mt-1 text-sm text-foreground-muted">
          {[profile.location, `@${data.handle}`].filter(Boolean).join(" · ")}
        </p>

        {(profile.github_url || profile.portfolio_url) && (
          <div className="mt-3 flex flex-wrap gap-4">
            {profile.github_url && (
              <a
                href={profile.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-accent underline underline-offset-2"
              >
                GitHub
              </a>
            )}
            {profile.portfolio_url && (
              <a
                href={profile.portfolio_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-medium text-accent underline underline-offset-2"
              >
                Website
              </a>
            )}
          </div>
        )}

        {profile.about && (
          <p className="mt-4 whitespace-pre-line text-sm text-foreground">{profile.about}</p>
        )}
      </header>

      {skills.length > 0 && (
        <section
          aria-labelledby="public-skills-heading"
          className="rounded-lg border border-border-subtle bg-surface-raised p-6"
        >
          <h2 id="public-skills-heading" className="text-lg font-semibold text-foreground">
            Skills
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">Self-reported by the candidate.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {skills.map((s, idx) => (
              <li
                key={`${s.name}-${idx}`}
                className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs text-foreground"
              >
                {s.name}
                {s.proficiency ? ` · ${s.proficiency}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      {projects.length > 0 && (
        <section
          aria-labelledby="public-projects-heading"
          className="rounded-lg border border-border-subtle bg-surface-raised p-6"
        >
          <h2 id="public-projects-heading" className="text-lg font-semibold text-foreground">
            Projects
          </h2>
          <ul className="mt-4 space-y-4">
            {projects.map((project) => (
              <li key={project.id} className="rounded-md border border-border-subtle p-4">
                <h3 className="text-base font-semibold text-foreground">{project.title}</h3>
                <p className="text-xs text-foreground-muted">
                  {[
                    project.role,
                    project.start_date
                      ? formatDateRange(project.start_date, project.end_date, false)
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {project.description && (
                  <p className="mt-2 whitespace-pre-line text-sm text-foreground">
                    {project.description}
                  </p>
                )}
                {project.technologies.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {project.technologies.map((tech) => (
                      <li
                        key={tech}
                        className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs text-foreground"
                      >
                        {tech}
                      </li>
                    ))}
                  </ul>
                )}
                {project.links.length > 0 && (
                  <ul className="mt-3 flex flex-wrap gap-3">
                    {project.links.map((link, idx) => (
                      <li key={`${link.url}-${idx}`}>
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-medium text-accent underline underline-offset-2"
                        >
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {evidence.length > 0 && (
        <section
          aria-labelledby="public-evidence-heading"
          className="rounded-lg border border-border-subtle bg-surface-raised p-6"
        >
          <h2 id="public-evidence-heading" className="text-lg font-semibold text-foreground">
            Proof of work
          </h2>
          <ul className="mt-4 space-y-4">
            {evidence.map((item) => (
              <li key={item.id} className="rounded-md border border-border-subtle p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                  <span className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
                    {evidenceStatusLabel(item.verification_status)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-foreground-muted">
                  {EVIDENCE_TYPE_LABELS[item.evidence_type]}
                  {item.occurred_on ? ` · ${item.occurred_on}` : ""}
                </p>
                {item.description && (
                  <p className="mt-2 whitespace-pre-line text-sm text-foreground">
                    {item.description}
                  </p>
                )}
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block break-all text-sm font-medium text-accent underline underline-offset-2"
                  >
                    {item.url}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
