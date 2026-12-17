"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextField } from "@/components/ui/text-field";
import {
  addSoftSkillAction,
  deleteSoftSkillAction,
} from "@/features/profile/skills-projects-actions";
import type { SoftSkillRow } from "@/services/skills-projects";

export function SoftSkillsSection({ initialSoftSkills }: { initialSoftSkills: SoftSkillRow[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleAdd(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await addSoftSkillAction({ name });
      if (res.status === "ok") {
        setName("");
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.fieldErrors?.name ?? res.message });
      }
    });
  }

  function handleDelete(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await deleteSoftSkillAction(id);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  return (
    <section
      aria-labelledby="soft-skills-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <div className="mb-4">
        <h2 id="soft-skills-heading" className="text-lg font-semibold text-foreground">
          Soft skills
        </h2>
        <p className="mt-1 text-sm text-foreground-muted">
          Stored separately from technical skills as self-reported entries.
        </p>
      </div>

      {status && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`mb-4 rounded-md border px-3 py-2 text-sm ${
            status.kind === "error"
              ? "border-danger bg-surface text-danger"
              : "border-border-subtle bg-surface text-success"
          }`}
        >
          {status.text}
        </p>
      )}

      <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <TextField
            id="soft-skill-name"
            label="Soft skill"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Stakeholder communication, Mentoring"
          />
        </div>
        <Button type="submit" disabled={pending || !name.trim()}>
          {pending ? "Saving…" : "Add soft skill"}
        </Button>
      </form>

      <div className="mt-5">
        {initialSoftSkills.length === 0 ? (
          <p className="text-sm text-foreground-muted">No soft skills listed yet.</p>
        ) : (
          <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle">
            {initialSoftSkills.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{item.name}</p>
                  <p className="text-xs text-foreground-muted">Self-reported</p>
                </div>
                <ConfirmButton
                  label="Remove"
                  confirmText={`Remove ${item.name}?`}
                  onConfirm={() => handleDelete(item.id)}
                  pending={pending}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
