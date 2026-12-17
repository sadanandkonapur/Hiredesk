"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import { deleteEvidenceAction, saveEvidenceAction } from "@/features/evidence/actions";
import {
  EVIDENCE_SKILLS_MAX,
  EVIDENCE_TYPE_LABELS,
  EVIDENCE_TYPES,
  EVIDENCE_VISIBILITIES,
  evidenceSchema,
  evidenceStatusLabel,
  type EvidenceFormValues,
} from "@/lib/validations/evidence";
import type { EvidenceRow } from "@/services/evidence";
import type { CatalogSkillRow } from "@/services/skills-projects";

function emptyEvidence(): EvidenceFormValues {
  return {
    id: "",
    title: "",
    description: "",
    evidenceType: "project",
    url: "",
    occurredOn: "",
    visibility: "private",
    skillIds: [],
  };
}

function rowToForm(row: EvidenceRow): EvidenceFormValues {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    evidenceType: row.evidence_type,
    url: row.url ?? "",
    occurredOn: row.occurred_on ?? "",
    visibility: row.visibility,
    skillIds: row.skills.map((s) => s.skill_id),
  };
}

export function EvidenceSection({
  initialEvidence,
  catalog,
}: {
  initialEvidence: EvidenceRow[];
  catalog: CatalogSkillRow[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<EvidenceFormValues>({
    resolver: zodResolver(evidenceSchema),
    defaultValues: emptyEvidence(),
  });

  const selectedSkillIds = useWatch({ control, name: "skillIds" }) ?? [];

  function toggleSkill(skillId: string) {
    if (selectedSkillIds.includes(skillId)) {
      setValue(
        "skillIds",
        selectedSkillIds.filter((id) => id !== skillId),
        { shouldValidate: true },
      );
    } else if (selectedSkillIds.length < EVIDENCE_SKILLS_MAX) {
      setValue("skillIds", [...selectedSkillIds, skillId], { shouldValidate: true });
    }
  }

  function startAdd() {
    setStatus(null);
    reset(emptyEvidence());
    setEditing(true);
  }

  function startEdit(row: EvidenceRow) {
    setStatus(null);
    reset(rowToForm(row));
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    reset(emptyEvidence());
  }

  const onSubmit = handleSubmit((values) => {
    setStatus(null);
    startTransition(async () => {
      const res = await saveEvidenceAction(values);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        setEditing(false);
        reset(emptyEvidence());
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
        if (res.fieldErrors) {
          for (const [key, msg] of Object.entries(res.fieldErrors)) {
            if (
              key === "title" ||
              key === "description" ||
              key === "evidenceType" ||
              key === "url" ||
              key === "occurredOn" ||
              key === "visibility"
            ) {
              setError(key, { message: msg });
            }
          }
        }
      }
    });
  });

  function handleDelete(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await deleteEvidenceAction(id);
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
      aria-labelledby="evidence-list-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="evidence-list-heading" className="text-lg font-semibold text-foreground">
            Evidence entries ({initialEvidence.length})
          </h2>
          <p className="mt-1 text-sm text-foreground-muted">
            Every entry you add starts as &ldquo;Your claim, unverified&rdquo;. Links are stored as
            provided and are not checked automatically in this phase.
          </p>
        </div>
        {!editing && (
          <Button type="button" onClick={startAdd}>
            Add evidence
          </Button>
        )}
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

      {editing && (
        <form
          onSubmit={onSubmit}
          noValidate
          className="mb-6 space-y-4 rounded-md border border-border-subtle p-4"
        >
          <input type="hidden" {...register("id")} />

          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              id="evidence-title"
              label="Title"
              error={errors.title?.message}
              {...register("title")}
            />
            <div>
              <label htmlFor="evidence-type" className="block text-sm font-medium text-foreground">
                Evidence type
              </label>
              <select
                id="evidence-type"
                {...register("evidenceType")}
                className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
              >
                {EVIDENCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {EVIDENCE_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
              {errors.evidenceType?.message && (
                <p className="mt-1 text-sm text-danger">{errors.evidenceType.message}</p>
              )}
            </div>
          </div>

          <TextField
            id="evidence-url"
            label="Link URL"
            type="url"
            placeholder="https://github.com/..."
            hint="Stored as provided. Links are not automatically checked in Phase 3.4."
            error={errors.url?.message}
            {...register("url")}
          />

          <TextArea
            id="evidence-description"
            label="Description (optional)"
            rows={4}
            error={errors.description?.message}
            {...register("description")}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              id="evidence-date"
              label="Date (optional)"
              type="date"
              error={errors.occurredOn?.message}
              {...register("occurredOn")}
            />
            <div>
              <label
                htmlFor="evidence-visibility"
                className="block text-sm font-medium text-foreground"
              >
                Visibility
              </label>
              <select
                id="evidence-visibility"
                {...register("visibility")}
                className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
              >
                {EVIDENCE_VISIBILITIES.map((v) => (
                  <option key={v} value={v}>
                    {v === "private" ? "Private (only you)" : "Public (eligible for portfolio)"}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">
              Related skills (optional, up to {EVIDENCE_SKILLS_MAX})
            </legend>
            <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-md border border-border-subtle p-3">
              {catalog.map((skill) => {
                const checked = selectedSkillIds.includes(skill.id);
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => toggleSkill(skill.id)}
                    aria-pressed={checked}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                      checked
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-border-control bg-surface text-foreground"
                    }`}
                  >
                    {skill.name}
                  </button>
                );
              })}
            </div>
            {errors.skillIds?.message && (
              <p className="text-sm text-danger">{errors.skillIds.message}</p>
            )}
          </fieldset>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save evidence"}
            </Button>
            <Button type="button" variant="secondary" onClick={cancelEdit} disabled={pending}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {initialEvidence.length === 0 ? (
        <p className="text-sm text-foreground-muted">
          No evidence entries yet. Add a repository, live demo, certificate, or work sample to
          start building your Proof-of-Work Passport.
        </p>
      ) : (
        <ul className="space-y-4">
          {initialEvidence.map((item) => (
            <li key={item.id} className="rounded-md border border-border-subtle p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/evidence/${item.id}`}
                      className="text-base font-semibold text-foreground underline-offset-2 hover:underline"
                    >
                      {item.title}
                    </Link>
                    <span className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
                      {evidenceStatusLabel(item.verification_status)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-foreground-muted">
                    {EVIDENCE_TYPE_LABELS[item.evidence_type]}
                    {item.occurred_on ? ` · ${item.occurred_on}` : ""}
                    {` · ${item.visibility === "public" ? "Public" : "Private"}`}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => startEdit(item)}
                    disabled={pending}
                  >
                    Edit
                  </Button>
                  <ConfirmButton
                    label="Delete"
                    confirmText={`Delete ${item.title}?`}
                    onConfirm={() => handleDelete(item.id)}
                    pending={pending}
                  />
                </div>
              </div>

              {item.description && (
                <p className="mt-2 whitespace-pre-line text-sm text-foreground">
                  {item.description}
                </p>
              )}

              {item.skills.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label="Linked skills">
                  {item.skills.map((s) => (
                    <li
                      key={s.skill_id}
                      className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs text-foreground"
                    >
                      {s.name}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
