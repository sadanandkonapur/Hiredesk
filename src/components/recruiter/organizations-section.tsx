"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import {
  acceptInvitationAction,
  createOrganizationAction,
  inviteMemberAction,
} from "@/features/organizations/actions";
import {
  canManageMembers,
  INVITABLE_ORG_ROLES,
  type InvitableOrgRole,
} from "@/lib/validations/organizations";
import type { OrganizationMembershipRow } from "@/services/organizations";

export function OrganizationsSection({
  memberships,
}: {
  memberships: OrganizationMembershipRow[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [website, setWebsite] = useState("");
  const [description, setDescription] = useState("");

  const adminOrgs = memberships.filter((m) => canManageMembers(m.role));
  const [inviteOrgId, setInviteOrgId] = useState(adminOrgs[0]?.organization_id ?? "");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<InvitableOrgRole>("recruiter");
  const [issuedToken, setIssuedToken] = useState<string | null>(null);

  const [acceptToken, setAcceptToken] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleCreateOrg(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    setIssuedToken(null);
    startTransition(async () => {
      const res = await createOrganizationAction({ name, slug, website, description });
      if (res.status === "ok") {
        setName("");
        setSlug("");
        setWebsite("");
        setDescription("");
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    setIssuedToken(null);
    startTransition(async () => {
      const res = await inviteMemberAction({
        organizationId: inviteOrgId,
        email: inviteEmail,
        role: inviteRole,
      });
      if (res.status === "ok") {
        setInviteEmail("");
        setIssuedToken(res.inviteToken ?? null);
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleAccept(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await acceptInvitationAction({ token: acceptToken });
      if (res.status === "ok") {
        setAcceptToken("");
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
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

      {issuedToken && (
        <div className="rounded-md border border-border-control bg-surface p-4 text-sm">
          <p className="font-semibold text-foreground">One-time invitation token (shown once):</p>
          <code className="mt-1 block break-all text-xs text-foreground">{issuedToken}</code>
        </div>
      )}

      <section
        aria-labelledby="your-orgs-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <h2 id="your-orgs-heading" className="text-lg font-semibold text-foreground">
          Your organizations ({memberships.length})
        </h2>
        {memberships.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">
            You do not belong to any organization yet. Register one below or accept an invitation.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border-subtle rounded-md border border-border-subtle">
            {memberships.map((m) => (
              <li
                key={m.organization_id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-foreground">{m.organization.name}</p>
                  <p className="text-xs text-foreground-muted">
                    /{m.organization.slug} · Role: {m.role} · Status:{" "}
                    {m.organization.verification_status === "verified" ? "Verified" : "Unverified"}
                  </p>
                </div>
                <a
                  href={`/recruiter/orgs/${m.organization_id}`}
                  className="text-sm font-medium text-accent underline underline-offset-2"
                >
                  Manage team
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="create-org-heading"
          className="rounded-lg border border-border-subtle bg-surface-raised p-6"
        >
          <h2 id="create-org-heading" className="text-lg font-semibold text-foreground">
            Register an organization
          </h2>
          <p className="mt-1 text-xs text-foreground-muted">
            New organizations start as unverified. Company email domain verification is not
            enforced automatically in this phase.
          </p>
          <form onSubmit={handleCreateOrg} className="mt-4 space-y-3">
            <TextField
              id="org-name"
              label="Organization name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Labs"
            />
            <TextField
              id="org-slug"
              label="Slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="acme-labs"
            />
            <TextField
              id="org-website"
              label="Website (optional)"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://acmelabs.example"
            />
            <TextArea
              id="org-desc"
              label="Description (optional)"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create organization"}
            </Button>
          </form>
        </section>

        <div className="space-y-6">
          {adminOrgs.length > 0 && (
            <section
              aria-labelledby="invite-heading"
              className="rounded-lg border border-border-subtle bg-surface-raised p-6"
            >
              <h2 id="invite-heading" className="text-lg font-semibold text-foreground">
                Invite a teammate
              </h2>
              <form onSubmit={handleInvite} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="invite-org" className="block text-sm font-medium text-foreground">
                    Organization
                  </label>
                  <select
                    id="invite-org"
                    value={inviteOrgId}
                    onChange={(e) => setInviteOrgId(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
                  >
                    {adminOrgs.map((m) => (
                      <option key={m.organization_id} value={m.organization_id}>
                        {m.organization.name}
                      </option>
                    ))}
                  </select>
                </div>
                <TextField
                  id="invite-email"
                  label="Teammate email"
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="teammate@company.com"
                />
                <div>
                  <label
                    htmlFor="invite-role"
                    className="block text-sm font-medium text-foreground"
                  >
                    Role
                  </label>
                  <select
                    id="invite-role"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value as InvitableOrgRole)}
                    className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
                  >
                    {INVITABLE_ORG_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <Button type="submit" disabled={pending}>
                  Create invitation
                </Button>
              </form>
            </section>
          )}

          <section
            aria-labelledby="accept-heading"
            className="rounded-lg border border-border-subtle bg-surface-raised p-6"
          >
            <h2 id="accept-heading" className="text-lg font-semibold text-foreground">
              Accept an invitation
            </h2>
            <form onSubmit={handleAccept} className="mt-4 space-y-3">
              <TextField
                id="accept-token"
                label="Invitation token"
                value={acceptToken}
                onChange={(e) => setAcceptToken(e.target.value)}
                placeholder="Paste the token shared by your organization admin"
              />
              <Button type="submit" variant="secondary" disabled={pending}>
                Accept invitation
              </Button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
