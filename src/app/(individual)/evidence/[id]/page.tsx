import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  EVIDENCE_TYPE_LABELS,
  evidenceStatusLabel,
} from "@/lib/validations/evidence";
import { entryIdSchema } from "@/lib/validations/profile";
import { loadEvidenceById } from "@/services/evidence";

export const dynamic = "force-dynamic";

export default async function EvidenceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const access = await requireAccess("individual");
  if (!access.ok) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="This evidence entry could not be loaded"
        description="Try again in a moment."
      />
    );
  }

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const { id } = await params;
  const parsed = entryIdSchema.safeParse({ id });
  if (!parsed.success) notFound();

  const supabase = await createServerSupabaseClient();
  const item = await loadEvidenceById(supabase, userId, parsed.data.id);
  if (!item) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/evidence"
          className="text-sm font-medium text-accent underline underline-offset-2"
        >
          Back to Proof-of-Work Passport
        </Link>
      </div>

      <article className="rounded-lg border border-border-subtle bg-surface-raised p-6">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold text-foreground">{item.title}</h1>
          <span className="rounded-full border border-border-subtle bg-surface px-3 py-0.5 text-xs font-medium text-foreground-muted">
            {evidenceStatusLabel(item.verification_status)}
          </span>
        </div>

        <p className="mt-2 text-sm text-foreground-muted">
          {EVIDENCE_TYPE_LABELS[item.evidence_type]}
          {item.occurred_on ? ` · ${item.occurred_on}` : ""}
          {` · ${item.visibility === "public" ? "Public" : "Private"}`}
        </p>

        {item.description && (
          <p className="mt-4 whitespace-pre-line text-sm text-foreground">{item.description}</p>
        )}

        {item.url && (
          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
              Evidence link (stored as provided, not automatically checked)
            </p>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block break-all text-sm font-medium text-accent underline underline-offset-2"
            >
              {item.url}
            </a>
          </div>
        )}

        {item.skills.length > 0 && (
          <div className="mt-5">
            <p className="text-xs font-medium uppercase tracking-wide text-foreground-muted">
              Linked skills
            </p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {item.skills.map((s) => (
                <li
                  key={s.skill_id}
                  className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs text-foreground"
                >
                  {s.name}
                </li>
              ))}
            </ul>
          </div>
        )}
      </article>
    </div>
  );
}
