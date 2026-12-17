"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import {
  changeMemberRoleAction,
  removeMemberAction,
  revokeInvitationAction,
  updateOrganizationProfileAction,
} from "@/features/organizations/actions";
import {
  canChangeMemberRole,
  canEditOrgProfile,
  canRemoveMember,
  canRevokeInvitation,
  ORG_ROLES,
  type OrgRole,
} from "@/lib/validations/organizations";
import type {
  OrgInvitationListRow,
  OrgMemberListRow,
} from "@/services/organizations";

export function OrgTeamSection({
  organization,
  actorRole,
  members,
  invitations,
}: {
  organization: {
    id: string;
    name: string;
    slug: string;
    website: string | null;
    description: string | null;
    verification_status: "unverified" | "verified";
  };
  actorRole: OrgRole;
  members: OrgMemberListRow[];
  invitations: OrgInvitationListRow[];
}) {
  const router = useRouter();
  const [name, setName] = useState(organization.name);
  const [website, setWebsite] = useState(organization.website ?? "");
  const [description, setDescription] = useState(organization.description ?? "");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const editable = canEditOrgProfile(actorRole);

  function handleSaveProfile(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await updateOrganizationProfileAction({
        organizationId: organization.id,
        name,
        website,
        description,
      });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  function handleRoleChange(memberId: string, role: OrgRole) {
    setStatus(null);
    startTransition(async () => {
      const res = await changeMemberRoleAction({
        organizationId: organization.id,
        memberId,
        role,
      });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  function handleRemoveMember(memberId: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await removeMemberAction({ organizationId: organization.id, memberId });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
    });
  }

  function handleRevoke(invitationId: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await revokeInvitationAction({
        organizationId: organization.id,
        invitationId,
      });
      setStatus({ kind: res.status, text: res.message });
      if (res.status === "ok") router.refresh();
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
        aria-labelledby="org-profile-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="org-profile-heading" className="text-lg font-semibold text-foreground">
          Company profile
        </h2>
        <p className="mt-1 text-xs text-foreground-muted">
          Slug: /{organization.slug} · Status:{" "}
          {organization.verification_status === "verified" ? "Verified" : "Unverified"} · Your role:{" "}
          {actorRole}
        </p>
        {editable ? (
          <form onSubmit={handleSaveProfile} className="mt-4 max-w-xl space-y-3">
            <TextField
              id="edit-org-name"
              label="Organization name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <TextField
              id="edit-org-website"
              label="Website (optional)"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
            <TextArea
              id="edit-org-desc"
              label="Description (optional)"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save company profile"}
            </Button>
          </form>
        ) : (
          <p className="mt-3 text-sm text-foreground-muted">
            Only organization owners and admins can edit the company profile.
          </p>
        )}
      </section>

      <section
        aria-labelledby="team-members-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="team-members-heading" className="text-lg font-semibold text-foreground">
          Team members ({members.length})
        </h2>
        <ul className="mt-4 divide-y divide-border-subtle rounded-md border border-border-subtle">
          {members.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-medium text-foreground">User {m.user_id.slice(0, 8)}…</p>
                <p className="text-xs text-foreground-muted">
                  Role: {m.role} · Joined {new Date(m.joined_at).toLocaleDateString("en-IN")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canChangeMemberRole(actorRole, m.role, "recruiter") && (
                  <select
                    aria-label={`Change role for ${m.user_id.slice(0, 8)}`}
                    value={m.role}
                    disabled={pending}
                    onChange={(e) => handleRoleChange(m.id, e.target.value as OrgRole)}
                    className="rounded-md border border-border-control bg-surface px-2 py-1 text-sm text-foreground"
                  >
                    {ORG_ROLES.filter(
                      (r) => r === m.role || canChangeMemberRole(actorRole, m.role, r),
                    ).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                )}
                {canRemoveMember(actorRole, m.role) && (
                  <ConfirmButton
                    label="Remove"
                    confirmText="Remove this member from the organization?"
                    onConfirm={() => handleRemoveMember(m.id)}
                    pending={pending}
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {canRevokeInvitation(actorRole) && (
        <section
          aria-labelledby="pending-invites-heading"
          className="rounded-lg border border-border-subtle bg-surface-raised p-6"
        >
          <h2 id="pending-invites-heading" className="text-lg font-semibold text-foreground">
            Invitations ({invitations.length})
          </h2>
          {invitations.length === 0 ? (
            <p className="mt-2 text-sm text-foreground-muted">No invitations sent yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-border-subtle rounded-md border border-border-subtle">
              {invitations.map((inv) => {
                const isPending = !inv.accepted_at && !inv.revoked_at;
                return (
                  <li
                    key={inv.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-foreground">{inv.email}</p>
                      <p className="text-xs text-foreground-muted">
                        Role: {inv.role} ·{" "}
                        {inv.accepted_at
                          ? "Accepted"
                          : inv.revoked_at
                            ? "Revoked"
                            : `Expires ${new Date(inv.expires_at).toLocaleDateString("en-IN")}`}
                      </p>
                    </div>
                    {isPending && (
                      <ConfirmButton
                        label="Revoke"
                        confirmText={`Revoke invitation for ${inv.email}?`}
                        onConfirm={() => handleRevoke(inv.id)}
                        pending={pending}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
