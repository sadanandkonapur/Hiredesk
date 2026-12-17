"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addRecruiterNoteAction } from "@/features/recruiter/pipeline-actions";
import type { RecruiterNoteRow } from "@/services/recruiter-pipeline";

export function CandidateNotesSection({
  organizationId,
  applicationId,
  notes,
}: {
  organizationId: string;
  applicationId: string;
  notes: RecruiterNoteRow[];
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await addRecruiterNoteAction({
        organizationId,
        applicationId,
        body,
      });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") {
        setBody("");
        router.refresh();
      }
    });
  }

  return (
    <section
      aria-labelledby="recruiter-notes-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <h2 id="recruiter-notes-heading" className="text-base font-semibold text-foreground">
        Internal recruiter notes ({notes.length})
      </h2>
      <p className="mt-1 text-xs text-foreground-muted">
        Visible only to members of your organization. Never visible to the candidate.
      </p>

      {status && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`mt-3 rounded-md border px-3 py-2 text-sm ${
            status.kind === "error"
              ? "border-danger bg-surface text-danger"
              : "border-border-subtle bg-surface text-success"
          }`}
        >
          {status.text}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        <label htmlFor="recruiter-note-body" className="block text-sm font-medium text-foreground">
          Add a note
        </label>
        <textarea
          id="recruiter-note-body"
          rows={3}
          required
          maxLength={4000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Record structured hiring notes for your team…"
          className="w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
        />
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save internal note"}
        </button>
      </form>

      {notes.length === 0 ? (
        <p className="mt-4 text-sm text-foreground-muted">No internal notes yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-md border border-border-subtle bg-surface p-3">
              <p className="whitespace-pre-line text-sm text-foreground">{n.body}</p>
              <p className="mt-1 text-xs text-foreground-muted">
                {new Date(n.created_at).toLocaleString("en-IN")}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
