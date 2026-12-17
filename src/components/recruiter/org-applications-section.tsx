"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateApplicationStatusAction } from "@/features/recruiter/application-actions";
import { APPLICATION_STATUS_LABELS } from "@/lib/validations/opportunities";
import type { OrgRole } from "@/lib/validations/organizations";
import {
  RECRUITER_SETTABLE_STATUSES,
  type RecruiterSettableStatus,
} from "@/lib/validations/recruiter-applications";
import { canManageOrgJobs } from "@/lib/validations/recruiter-jobs";
import type { OrgApplicationListRow } from "@/services/recruiter-applications";

export function OrgApplicationsSection({
  organizationId,
  actorRole,
  applications,
}: {
  organizationId: string;
  actorRole: OrgRole;
  applications: OrgApplicationListRow[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const canUpdate = canManageOrgJobs(actorRole);

  function handleStatusChange(applicationId: string, nextStatus: RecruiterSettableStatus) {
    setStatus(null);
    startTransition(async () => {
      const res = await updateApplicationStatusAction({
        organizationId,
        applicationId,
        status: nextStatus,
      });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="org-apps-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <h2 id="org-apps-heading" className="text-lg font-semibold text-foreground">
        Applications ({applications.length})
      </h2>
      <p className="mt-1 text-xs text-foreground-muted">
        Only applications for jobs in this organization appear here. Opening a candidate review
        records an audit entry.
      </p>

      {status && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`mt-4 rounded-md border px-3 py-2 text-sm ${
            status.kind === "error"
              ? "border-danger bg-surface text-danger"
              : "border-border-subtle bg-surface text-success"
          }`}
        >
          {status.text}
        </p>
      )}

      {applications.length === 0 ? (
        <p className="mt-4 text-sm text-foreground-muted">No applications received yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border-subtle rounded-md border border-border-subtle">
          {applications.map((app) => (
            <li
              key={app.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <Link
                  href={`/recruiter/orgs/${organizationId}/applications/${app.id}`}
                  className="text-sm font-semibold text-foreground underline-offset-2 hover:underline"
                >
                  {app.opportunity_title} — Application {app.id.slice(0, 8)}…
                </Link>
                <p className="text-xs text-foreground-muted">
                  Status: {APPLICATION_STATUS_LABELS[app.status]} · Submitted{" "}
                  {new Date(app.submitted_at).toLocaleDateString("en-IN")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {canUpdate && app.status !== "withdrawn" && (
                  <select
                    aria-label={`Update status for application ${app.id.slice(0, 8)}`}
                    defaultValue=""
                    disabled={pending}
                    onChange={(e) => {
                      if (e.target.value) {
                        handleStatusChange(app.id, e.target.value as RecruiterSettableStatus);
                      }
                    }}
                    className="rounded-md border border-border-control bg-surface px-2 py-1 text-sm text-foreground"
                  >
                    <option value="">Change status…</option>
                    {RECRUITER_SETTABLE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {APPLICATION_STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                )}
                <Link
                  href={`/recruiter/orgs/${organizationId}/applications/${app.id}`}
                  className="text-sm font-medium text-accent underline underline-offset-2"
                >
                  Review candidate
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
