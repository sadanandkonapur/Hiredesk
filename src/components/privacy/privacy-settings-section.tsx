"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextField } from "@/components/ui/text-field";
import {
  deleteAccountAction,
  savePrivacySettingsAction,
  withdrawConsentAction,
} from "@/features/privacy/actions";
import type { ConsentRow, PrivacySettingsRow } from "@/services/privacy";

export function PrivacySettingsSection({
  initialSettings,
  initialConsents,
}: {
  initialSettings: PrivacySettingsRow;
  initialConsents: ConsentRow[];
}) {
  const router = useRouter();
  const [publicProfile, setPublicProfile] = useState(initialSettings.public_profile);
  const [discoverableForRecruiters, setDiscoverableForRecruiters] = useState(
    initialSettings.discoverable_for_recruiters,
  );
  const [discoverableForCollaborators, setDiscoverableForCollaborators] = useState(
    initialSettings.discoverable_for_collaborators,
  );
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSavePrivacy(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await savePrivacySettingsAction({
        publicProfile,
        discoverableForRecruiters,
        discoverableForCollaborators,
      });
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleWithdraw(purpose: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await withdrawConsentAction({ consentType: purpose });
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleDeleteAccount(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await deleteAccountAction({ confirmation: deleteConfirm });
      if (res && res.status === "error") {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  return (
    <div className="space-y-6">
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
        aria-labelledby="visibility-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="visibility-heading" className="text-lg font-semibold text-foreground">
          Profile and search visibility
        </h2>
        <p className="mt-1 text-sm text-foreground-muted">
          All discovery flags default to off. You control whether your profile can be viewed
          publicly or found in future recruiter and collaborator searches.
        </p>
        <form onSubmit={handleSavePrivacy} className="mt-4 space-y-3">
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={publicProfile}
              onChange={(e) => setPublicProfile(e.target.checked)}
            />
            Public portfolio enabled
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={discoverableForRecruiters}
              onChange={(e) => setDiscoverableForRecruiters(e.target.checked)}
            />
            Discoverable by recruiters (when recruiter search launches)
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={discoverableForCollaborators}
              onChange={(e) => setDiscoverableForCollaborators(e.target.checked)}
            />
            Discoverable by collaborators (when community features launch)
          </label>
          <div className="pt-2">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save visibility settings"}
            </Button>
          </div>
        </form>
      </section>

      <section
        aria-labelledby="consents-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="consents-heading" className="text-lg font-semibold text-foreground">
          Recorded consents
        </h2>
        {initialConsents.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">No consent records found.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle rounded-md border border-border-subtle">
            {initialConsents.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {c.purpose} (v{c.version})
                  </p>
                  <p className="text-xs text-foreground-muted">
                    Granted {new Date(c.granted_at).toLocaleDateString("en-IN")}
                    {c.withdrawn_at
                      ? ` · Withdrawn ${new Date(c.withdrawn_at).toLocaleDateString("en-IN")}`
                      : " · Active"}
                  </p>
                </div>
                {!c.withdrawn_at && (
                  <ConfirmButton
                    label="Withdraw"
                    confirmText={`Withdraw ${c.purpose} consent?`}
                    onConfirm={() => handleWithdraw(c.purpose)}
                    pending={pending}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="export-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="export-heading" className="text-lg font-semibold text-foreground">
          Export your data
        </h2>
        <p className="mt-1 text-sm text-foreground-muted">
          Download a JSON file containing your profile, skills, projects, evidence, consents, and a
          list of your stored files.
        </p>
        <div className="mt-4">
          <a
            href="/api/account/export"
            download="hiredesk-data-export.json"
            className="inline-flex items-center justify-center rounded-md border border-border-control bg-surface px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-raised"
          >
            Download JSON export
          </a>
        </div>
      </section>

      <section
        aria-labelledby="delete-heading"
        className="rounded-lg border border-danger bg-surface-raised p-6"
      >
        <h2 id="delete-heading" className="text-lg font-semibold text-danger">
          Delete account
        </h2>
        <p className="mt-1 text-sm text-foreground-muted">
          This permanently deletes your profile, skills, projects, evidence, stored files (photo and
          resumes), and login account. This action cannot be undone.
        </p>
        <form onSubmit={handleDeleteAccount} className="mt-4 max-w-md space-y-3">
          <TextField
            id="delete-confirmation"
            label="Type DELETE to confirm"
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="DELETE"
          />
          <Button
            type="submit"
            disabled={pending || deleteConfirm !== "DELETE"}
            className="bg-danger text-accent-foreground hover:bg-danger"
          >
            {pending ? "Deleting…" : "Permanently delete account"}
          </Button>
        </form>
      </section>
    </div>
  );
}
