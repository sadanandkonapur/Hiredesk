"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-area";
import {
  applyToOpportunityAction,
  toggleSaveOpportunityAction,
} from "@/features/opportunities/actions";
import type { ResumeRow } from "@/services/resumes";

export function SaveOpportunityButton({
  opportunityId,
  initialSaved,
}: {
  opportunityId: string;
  initialSaved: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleToggle() {
    const previous = saved;
    setSaved(!previous);
    setError(null);
    startTransition(async () => {
      const res = await toggleSaveOpportunityAction(opportunityId);
      if (res.status !== "ok") {
        setSaved(previous);
        setError(res.message);
      } else if (typeof res.saved === "boolean") {
        setSaved(res.saved);
      }
    });
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        variant="secondary"
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={saved}
      >
        {saved ? "Saved" : "Save"}
      </Button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ApplyOpportunityForm({
  opportunityId,
  resumes,
  alreadyApplied,
}: {
  opportunityId: string;
  resumes: ResumeRow[];
  alreadyApplied: boolean;
}) {
  const router = useRouter();
  const primaryResume = resumes.find((r) => r.is_primary);
  const [resumeId, setResumeId] = useState(primaryResume?.id ?? "");
  const [coverNote, setCoverNote] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  if (alreadyApplied) {
    return (
      <div className="rounded-md border border-border-subtle bg-surface p-4 text-sm text-foreground">
        <p className="font-medium text-success">You have already applied to this opportunity.</p>
        <Link
          href="/applications"
          className="mt-2 inline-block text-sm font-medium text-accent underline underline-offset-2"
        >
          Track your application
        </Link>
      </div>
    );
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await applyToOpportunityAction({
        opportunityId,
        resumeId,
        coverNote,
      });
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-md border border-border-subtle p-4">
      <h2 className="text-base font-semibold text-foreground">Apply to this opportunity</h2>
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

      <div>
        <label htmlFor="apply-resume" className="block text-sm font-medium text-foreground">
          Attach a resume (optional)
        </label>
        <select
          id="apply-resume"
          value={resumeId}
          onChange={(e) => setResumeId(e.target.value)}
          className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
        >
          <option value="">No resume attached</option>
          {resumes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.original_filename}
              {r.is_primary ? " (Primary)" : ""}
            </option>
          ))}
        </select>
      </div>

      <TextArea
        id="apply-cover-note"
        label="Cover note (optional)"
        rows={4}
        value={coverNote}
        onChange={(e) => setCoverNote(e.target.value)}
        placeholder="Briefly explain why this opportunity fits your work."
      />

      <Button type="submit" disabled={pending}>
        {pending ? "Submitting…" : "Submit application"}
      </Button>
    </form>
  );
}
