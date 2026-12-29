"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import {
  closeOrgJobAction,
  publishOrgJobAction,
  saveOrgJobAction,
} from "@/features/recruiter/job-actions";
import {
  OPPORTUNITY_KIND_LABELS,
  OPPORTUNITY_WORK_MODES,
  WORK_MODE_LABELS,
  type OpportunityWorkMode,
} from "@/lib/validations/opportunities";
import type { OrgRole } from "@/lib/validations/organizations";
import {
  canManageOrgJobs,
  RECRUITER_JOB_KINDS,
  type RecruiterJobKind,
} from "@/lib/validations/recruiter-jobs";
import type { OpportunityRow } from "@/services/opportunities";

export function OrgJobsSection({
  organizationId,
  isVerifiedOrg,
  actorRole,
  jobs,
}: {
  organizationId: string;
  isVerifiedOrg: boolean;
  actorRole: OrgRole;
  jobs: OpportunityRow[];
}) {
  const router = useRouter();
  const [kind, setKind] = useState<RecruiterJobKind>("full_time");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [description, setDescription] = useState("");
  const [workMode, setWorkMode] = useState<OpportunityWorkMode>("remote");
  const [locationsText, setLocationsText] = useState("");
  const [compensationText, setCompensationText] = useState("");
  const [deadline, setDeadline] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const canManage = canManageOrgJobs(actorRole);

  function handleSaveDraft(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await saveOrgJobAction({
        organizationId,
        kind,
        title,
        summary,
        description,
        workMode,
        locationsText,
        compensationText,
        deadline,
      });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") {
        setTitle("");
        setSummary("");
        setDescription("");
        setLocationsText("");
        setCompensationText("");
        setDeadline("");
        router.refresh();
      }
    });
  }

  function handlePublish(jobId: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await publishOrgJobAction({ organizationId, jobId });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  function handleClose(jobId: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await closeOrgJobAction({ organizationId, jobId });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  return (
    <section
      aria-labelledby="org-jobs-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6 space-y-5"
    >
      <div>
        <h2 id="org-jobs-heading" className="text-lg font-semibold text-foreground">
          Jobs ({jobs.length})
        </h2>
        {!isVerifiedOrg && (
          <p className="mt-1 text-sm text-foreground-muted">
            This organization is currently unverified. You can create drafts, and a platform admin
            must approve the organization before jobs can be published.
          </p>
        )}
      </div>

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

      {canManage && (
        <form
          onSubmit={handleSaveDraft}
          className="space-y-3 rounded-md border border-border-subtle p-4"
        >
          <h3 className="text-sm font-semibold text-foreground">Create job draft</h3>
          <div className="grid gap-3 md:grid-cols-2">
            <TextField
              id="job-title"
              label="Job title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div>
              <label htmlFor="job-kind" className="block text-sm font-medium text-foreground">
                Job type
              </label>
              <select
                id="job-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as RecruiterJobKind)}
                className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
              >
                {RECRUITER_JOB_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {OPPORTUNITY_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <TextField
            id="job-summary"
            label="Short summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />

          <TextArea
            id="job-description"
            label="Full description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label htmlFor="job-work-mode" className="block text-sm font-medium text-foreground">
                Work mode
              </label>
              <select
                id="job-work-mode"
                value={workMode}
                onChange={(e) => setWorkMode(e.target.value as OpportunityWorkMode)}
                className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
              >
                {OPPORTUNITY_WORK_MODES.map((m) => (
                  <option key={m} value={m}>
                    {WORK_MODE_LABELS[m]}
                  </option>
                ))}
              </select>
            </div>
            <TextField
              id="job-locations"
              label="Locations (comma-separated)"
              value={locationsText}
              onChange={(e) => setLocationsText(e.target.value)}
              placeholder="Bengaluru, Remote"
            />
            <TextField
              id="job-deadline"
              label="Deadline (optional)"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          <TextField
            id="job-comp"
            label="Compensation text (optional)"
            value={compensationText}
            onChange={(e) => setCompensationText(e.target.value)}
            placeholder="e.g. ₹14L – ₹20L / year"
          />

          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save draft"}
          </Button>
        </form>
      )}

      {jobs.length === 0 ? (
        <p className="text-sm text-foreground-muted">No jobs created for this organization yet.</p>
      ) : (
        <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle">
          {jobs.map((job) => (
            <li
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">{job.title}</p>
                <p className="text-xs text-foreground-muted">
                  {OPPORTUNITY_KIND_LABELS[job.kind]} · {WORK_MODE_LABELS[job.work_mode]} · Status:{" "}
                  {job.status}
                </p>
                <Link
                  href={`/recruiter/orgs/${organizationId}/jobs/${job.id}/pipeline`}
                  className="mt-1 inline-block text-xs font-medium text-accent underline underline-offset-2"
                >
                  View pipeline
                </Link>
              </div>
              {canManage && (
                <div className="flex flex-wrap gap-2">
                  {job.status === "draft" && (
                    <ConfirmButton
                      label="Publish"
                      confirmText={`Publish "${job.title}" to Opportunity Radar?`}
                      onConfirm={() => handlePublish(job.id)}
                      pending={pending}
                      disabled={!isVerifiedOrg}
                    />
                  )}
                  {job.status === "published" && (
                    <ConfirmButton
                      label="Close"
                      confirmText={`Close "${job.title}"? New applications will stop; history stays.`}
                      onConfirm={() => handleClose(job.id)}
                      pending={pending}
                    />
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
