"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { deleteEducationAction, saveEducationAction, type ProfileActionResult } from "@/features/profile/actions";
import { educationSchema, type EducationInput } from "@/lib/validations/profile";
import { formatDateRange } from "@/lib/profile/format";
import type { EducationEntry } from "@/services/profile";
import { applyServerFieldErrors } from "@/components/auth/register-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";

const EMPTY: EducationInput = {
  institution: "",
  degree: "",
  fieldOfStudy: "",
  startDate: "",
  endDate: "",
  description: "",
};

/** Education entries: list, add, edit and delete. Each entry is saved on its own. */
export function EducationSection({ entries }: { entries: EducationEntry[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [message, setMessage] = useState<ProfileActionResult | null>(null);
  const [deleting, startDelete] = useTransition();

  function onDelete(id: string) {
    setMessage(null);
    startDelete(async () => {
      const response = await deleteEducationAction({ id });
      setMessage(response);
      if (response.status === "ok") router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {message ? <Alert tone={message.status === "ok" ? "success" : "error"}>{message.message}</Alert> : null}

      {entries.length === 0 && editing !== "new" ? (
        <p className="text-foreground-muted">No education added yet. Add a school, college or course you completed.</p>
      ) : null}

      {entries.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-md border border-border p-4">
              {editing === entry.id ? (
                <EducationForm
                  entry={entry}
                  onDone={() => setEditing(null)}
                  onCancel={() => setEditing(null)}
                />
              ) : (
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="flex flex-col gap-1">
                    <p className="font-semibold text-foreground">{entry.institution}</p>
                    {entry.degree || entry.fieldOfStudy ? (
                      <p className="text-sm text-foreground">
                        {[entry.degree, entry.fieldOfStudy].filter(Boolean).join(", ")}
                      </p>
                    ) : null}
                    <p className="text-sm text-foreground-muted">{formatDateRange(entry.startDate, entry.endDate)}</p>
                    {entry.description ? <p className="mt-1 text-sm text-foreground whitespace-pre-line">{entry.description}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setEditing(entry.id)} disabled={deleting}>
                      Edit<span className="sr-only"> {entry.institution}</span>
                    </Button>
                    <ConfirmButton
                      label="Delete"
                      confirmText={`Delete ${entry.institution}? This cannot be undone.`}
                      onConfirm={() => onDelete(entry.id)}
                      pending={deleting}
                    />
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {editing === "new" ? (
        <EducationForm entry={null} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
      ) : editing === null ? (
        <div>
          <Button onClick={() => setEditing("new")}>Add education</Button>
        </div>
      ) : null}
    </div>
  );
}

function EducationForm({
  entry,
  onDone,
  onCancel,
}: {
  entry: EducationEntry | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ProfileActionResult | null>(null);

  const form = useForm<EducationInput>({
    resolver: zodResolver(educationSchema),
    defaultValues: entry
      ? {
          institution: entry.institution,
          degree: entry.degree ?? "",
          fieldOfStudy: entry.fieldOfStudy ?? "",
          startDate: entry.startDate,
          endDate: entry.endDate ?? "",
          description: entry.description ?? "",
        }
      : EMPTY,
  });
  const { register, handleSubmit, formState, setError } = form;
  const idPrefix = entry ? `edu-${entry.id}` : "edu-new";

  function onSubmit(values: EducationInput) {
    setResult(null);
    startTransition(async () => {
      const response = await saveEducationAction({ ...values, id: entry?.id });
      setResult(response);
      if (response.status === "error") {
        applyServerFieldErrors(setError, response.fieldErrors);
        return;
      }
      router.refresh();
      onDone();
    });
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
      {result?.status === "error" ? <Alert tone="error">{result.message}</Alert> : null}

      <TextField
        id={`${idPrefix}-institution`}
        label="School or institution"
        error={formState.errors.institution?.message}
        {...register("institution")}
      />
      <TextField
        id={`${idPrefix}-degree`}
        label="Degree or certificate (optional)"
        error={formState.errors.degree?.message}
        {...register("degree")}
      />
      <TextField
        id={`${idPrefix}-field`}
        label="Field of study (optional)"
        error={formState.errors.fieldOfStudy?.message}
        {...register("fieldOfStudy")}
      />
      <div className="grid gap-5 md:grid-cols-2">
        <TextField
          id={`${idPrefix}-start`}
          label="Start date"
          type="date"
          error={formState.errors.startDate?.message}
          {...register("startDate")}
        />
        <TextField
          id={`${idPrefix}-end`}
          label="End date (optional)"
          type="date"
          hint="Leave empty if you are still studying."
          error={formState.errors.endDate?.message}
          {...register("endDate")}
        />
      </div>
      <TextArea
        id={`${idPrefix}-description`}
        label="Description (optional)"
        error={formState.errors.description?.message}
        {...register("description")}
      />

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save education"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
