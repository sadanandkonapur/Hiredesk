"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm-button";
import {
  toggleSaveOpportunityAction,
  withdrawApplicationAction,
} from "@/features/opportunities/actions";
import {
  APPLICATION_STATUS_LABELS,
  OPPORTUNITY_KIND_LABELS,
  WORK_MODE_LABELS,
} from "@/lib/validations/opportunities";
import type { ApplicationRow } from "@/services/applications";
import type { OpportunityRow } from "@/services/opportunities";

export function ApplicationsAndSavedSection({
  applications,
  saved,
}: {
  applications: ApplicationRow[];
  saved: OpportunityRow[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleWithdraw(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await withdrawApplicationAction(id);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleUnsave(opportunityId: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await toggleSaveOpportunityAction(opportunityId);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  return (
    <div className="space-y-8">
      {status && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`rounded-md border px-3 py-2 text-sm ${
            status.kind === "error"
              ? "border-danger bg-surface text-danger"
              : "border-border-subtle bg-surface text-success"
          }`}
        >
          {status.text}
        </p>
      )}

      <section
        aria-labelledby="applications-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="applications-heading" className="text-lg font-semibold text-foreground">
          Your applications ({applications.length})
        </h2>
        {applications.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">
            You have not submitted any applications yet.{" "}
            <Link href="/opportunities" className="text-accent underline underline-offset-2">
              Browse opportunities
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-4 space-y-4">
            {applications.map((app) => (
              <li key={app.id} className="rounded-md border border-border-subtle p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Link
                      href={`/opportunities/${app.opportunity_id}`}
                      className="text-base font-semibold text-foreground underline-offset-2 hover:underline"
                    >
                      {app.opportunity_title}
                    </Link>
                    <p className="mt-1 text-xs text-foreground-muted">
                      Status: {APPLICATION_STATUS_LABELS[app.status]} · Submitted{" "}
                      {new Date(app.submitted_at).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  {app.status !== "withdrawn" && (
                    <ConfirmButton
                      label="Withdraw"
                      confirmText={`Withdraw your application for ${app.opportunity_title}?`}
                      onConfirm={() => handleWithdraw(app.id)}
                      pending={pending}
                    />
                  )}
                </div>

                {app.events.length > 0 && (
                  <ol className="mt-3 space-y-1 border-l-2 border-border-subtle pl-3 text-xs text-foreground-muted">
                    {app.events.map((ev) => (
                      <li key={ev.id}>
                        <span className="font-medium text-foreground">{ev.to_status}</span>
                        {ev.note ? ` — ${ev.note}` : ""} ·{" "}
                        {new Date(ev.created_at).toLocaleDateString("en-IN")}
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="saved-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="saved-heading" className="text-lg font-semibold text-foreground">
          Saved opportunities ({saved.length})
        </h2>
        {saved.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">No saved opportunities yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-border-subtle rounded-md border border-border-subtle">
            {saved.map((opp) => (
              <li
                key={opp.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="text-sm font-semibold text-foreground underline-offset-2 hover:underline"
                  >
                    {opp.title}
                  </Link>
                  <p className="text-xs text-foreground-muted">
                    {OPPORTUNITY_KIND_LABELS[opp.kind]} · {WORK_MODE_LABELS[opp.work_mode]}
                    {opp.is_sample ? " · Sample" : ""}
                  </p>
                </div>
                <ConfirmButton
                  label="Remove"
                  confirmText={`Remove ${opp.title} from saved?`}
                  onConfirm={() => handleUnsave(opp.id)}
                  pending={pending}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
