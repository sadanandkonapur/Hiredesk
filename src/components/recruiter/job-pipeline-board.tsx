"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateApplicationStatusAction } from "@/features/recruiter/application-actions";
import { bulkUpdateApplicationStatusAction } from "@/features/recruiter/pipeline-actions";
import { APPLICATION_STATUS_LABELS } from "@/lib/validations/opportunities";
import type { OrgRole } from "@/lib/validations/organizations";
import {
  RECRUITER_SETTABLE_STATUSES,
  type RecruiterSettableStatus,
} from "@/lib/validations/recruiter-applications";
import { canManageOrgJobs } from "@/lib/validations/recruiter-jobs";
import { PIPELINE_COLUMNS } from "@/lib/validations/recruiter-pipeline";
import type { JobPipelineApplicationRow } from "@/services/recruiter-pipeline";

export function JobPipelineBoard({
  organizationId,
  actorRole,
  applications,
}: {
  organizationId: string;
  actorRole: OrgRole;
  applications: JobPipelineApplicationRow[];
}) {
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<RecruiterSettableStatus>("shortlisted");
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const canManage = canManageOrgJobs(actorRole);

  function toggleSelect(id: string) {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    setConfirmBulk(false);
  }

  function handleSingleStatus(applicationId: string, nextStatus: RecruiterSettableStatus) {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateApplicationStatusAction({
        organizationId,
        applicationId,
        status: nextStatus,
      });
      setFeedback({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  function handleBulkSubmit() {
    setFeedback(null);
    startTransition(async () => {
      const res = await bulkUpdateApplicationStatusAction({
        organizationId,
        applicationIds: selectedIds,
        status: bulkStatus,
      });
      setFeedback({ kind: res.status, text: res.message });
      if (res.status === "ok") {
        setSelectedIds([]);
        setConfirmBulk(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-6">
      {feedback && (
        <p
          role={feedback.kind === "error" ? "alert" : "status"}
          className={`rounded-md border px-3 py-2 text-sm ${
            feedback.kind === "error"
              ? "border-danger bg-surface text-danger"
              : "border-border-subtle bg-surface text-success"
          }`}
        >
          {feedback.text}
        </p>
      )}

      {canManage && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border-subtle bg-surface-raised p-4">
          <span className="text-sm font-medium text-foreground">
            {selectedIds.length} selected
          </span>
          <select
            aria-label="Bulk target status"
            value={bulkStatus}
            onChange={(e) => {
              setBulkStatus(e.target.value as RecruiterSettableStatus);
              setConfirmBulk(false);
            }}
            className="rounded-md border border-border-control bg-surface px-2 py-1 text-sm text-foreground"
          >
            {RECRUITER_SETTABLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {APPLICATION_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          {!confirmBulk ? (
            <button
              type="button"
              onClick={() => setConfirmBulk(true)}
              className="rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground"
            >
              Apply bulk status
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-foreground-muted">
                Move {selectedIds.length} application{selectedIds.length === 1 ? "" : "s"} to{" "}
                {APPLICATION_STATUS_LABELS[bulkStatus]}?
              </span>
              <button
                type="button"
                disabled={pending}
                onClick={handleBulkSubmit}
                className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground disabled:opacity-60"
              >
                {pending ? "Updating…" : "Confirm"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulk(false)}
                className="rounded-md border border-border-control px-2 py-1 text-xs text-foreground"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {PIPELINE_COLUMNS.map((col) => {
          const items = applications.filter((a) => a.status === col);
          return (
            <section
              key={col}
              aria-labelledby={`col-${col}`}
              className="rounded-lg border border-border-subtle bg-surface-raised p-4"
            >
              <div className="flex items-center justify-between">
                <h2 id={`col-${col}`} className="text-sm font-semibold text-foreground">
                  {APPLICATION_STATUS_LABELS[col]}
                </h2>
                <span className="rounded-full border border-border-subtle bg-surface px-2 py-0.5 text-xs text-foreground-muted">
                  {items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <p className="mt-3 text-xs text-foreground-muted">No applications in this stage.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {items.map((app) => (
                    <li
                      key={app.id}
                      className="rounded-md border border-border-subtle bg-surface p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                          {canManage && app.status !== "withdrawn" && (
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(app.id)}
                              onChange={() => toggleSelect(app.id)}
                              aria-label={`Select application ${app.id.slice(0, 8)}`}
                            />
                          )}
                          <Link
                            href={`/recruiter/orgs/${organizationId}/applications/${app.id}`}
                            className="underline-offset-2 hover:underline"
                          >
                            Application {app.id.slice(0, 8)}…
                          </Link>
                        </label>
                        <span className="text-xs text-foreground-muted">
                          {new Date(app.submitted_at).toLocaleDateString("en-IN")}
                        </span>
                      </div>

                      {canManage && app.status !== "withdrawn" && (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          {app.status !== "shortlisted" && (
                            <button
                              type="button"
                              disabled={pending}
                              onClick={() => handleSingleStatus(app.id, "shortlisted")}
                              className="rounded-md border border-border-control bg-surface-raised px-2 py-1 text-xs font-medium text-foreground"
                            >
                              Shortlist
                            </button>
                          )}
                          <select
                            aria-label={`Move application ${app.id.slice(0, 8)} to stage`}
                            defaultValue=""
                            disabled={pending}
                            onChange={(e) => {
                              if (e.target.value) {
                                handleSingleStatus(
                                  app.id,
                                  e.target.value as RecruiterSettableStatus,
                                );
                              }
                            }}
                            className="rounded-md border border-border-control bg-surface-raised px-2 py-1 text-xs text-foreground"
                          >
                            <option value="">Move stage…</option>
                            {RECRUITER_SETTABLE_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {APPLICATION_STATUS_LABELS[s]}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
