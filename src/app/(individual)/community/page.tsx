import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadCommunityOverview } from "@/services/community";

export const dynamic = "force-dynamic";

export default async function CommunityPage() {
  const access = await requireAccess("individual");
  if (!access.ok || !access.snapshot.userId) return null;

  const supabase = await createServerSupabaseClient();
  const data = await loadCommunityOverview(supabase, access.snapshot.userId);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Community &amp; collaboration</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Manage your connections, teams, communities, and per-category discovery opt-ins (all
          default off).
        </p>
      </header>

      <section
        aria-labelledby="comm-privacy-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="comm-privacy-heading" className="text-base font-semibold text-foreground">
          Discovery opt-in status
        </h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-3 text-sm">
          <li className="rounded-md border border-border-subtle bg-surface p-3">
            <p className="font-medium text-foreground">Collaborator discovery</p>
            <p className="mt-1 text-xs text-foreground-muted">
              {data.privacy.discoverableCollaborator ? "Opted in" : "Opted out (default)"}
            </p>
          </li>
          <li className="rounded-md border border-border-subtle bg-surface p-3">
            <p className="font-medium text-foreground">Mentor discovery</p>
            <p className="mt-1 text-xs text-foreground-muted">
              {data.privacy.discoverableMentor ? "Opted in" : "Opted out (default)"}
            </p>
          </li>
          <li className="rounded-md border border-border-subtle bg-surface p-3">
            <p className="font-medium text-foreground">Co-founder discovery</p>
            <p className="mt-1 text-xs text-foreground-muted">
              {data.privacy.discoverableCofounder ? "Opted in" : "Opted out (default)"}
            </p>
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="comm-teams-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="comm-teams-heading" className="text-base font-semibold text-foreground">
          Your teams ({data.teams.length})
        </h2>
        {data.teams.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">
            You are not part of any teams yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.teams.map((t) => (
              <li key={t.id} className="rounded-md border border-border-subtle bg-surface p-3">
                <p className="text-sm font-semibold text-foreground">{t.name}</p>
                <p className="text-xs text-foreground-muted">Visibility: {t.visibility}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="comm-list-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="comm-list-heading" className="text-base font-semibold text-foreground">
          Communities ({data.communities.length})
        </h2>
        {data.communities.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">No communities available yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.communities.map((c) => (
              <li key={c.id} className="rounded-md border border-border-subtle bg-surface p-3">
                <p className="text-sm font-semibold text-foreground">{c.name}</p>
                {c.description && <p className="text-xs text-foreground-muted">{c.description}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
