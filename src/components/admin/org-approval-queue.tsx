"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { approveOrganizationAdminAction } from "@/features/recruiter/job-actions";
import type { PendingOrganizationRow } from "@/services/recruiter-jobs";

export function OrgApprovalQueue({ orgs }: { orgs: PendingOrganizationRow[] }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleApprove(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await approveOrganizationAdminAction(id);
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="org-approval-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <h2 id="org-approval-heading" className="text-lg font-semibold text-foreground">
        Organization approval queue ({orgs.length})
      </h2>
      <p className="mt-1 text-sm text-foreground-muted">
        Unverified organizations can create job drafts only. Approving an organization allows its
        recruiters to publish jobs to Opportunity Radar.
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

      {orgs.length === 0 ? (
        <p className="mt-4 text-sm text-foreground-muted">No organizations waiting for approval.</p>
      ) : (
        <ul className="mt-4 divide-y divide-border-subtle rounded-md border border-border-subtle">
          {orgs.map((org) => (
            <li
              key={org.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">{org.name}</p>
                <p className="text-xs text-foreground-muted">
                  /{org.slug}
                  {org.website ? ` · ${org.website}` : ""}
                </p>
              </div>
              <ConfirmButton
                label="Approve"
                confirmText={`Approve ${org.name} to publish jobs?`}
                onConfirm={() => handleApprove(org.id)}
                pending={pending}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
