"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  deleteWorkExperienceAction,
  saveWorkExperienceAction,
  type ProfileActionResult,
} from "@/features/profile/actions";
import { workExperienceSchema, type WorkExperienceInput } from "@/lib/validations/profile";
import { formatDateRange } from "@/lib/profile/format";
import type { WorkExperienceEntry } from "@/services/profile";
import { applyServerFieldErrors } from "@/components/auth/register-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";

const EMPTY: WorkExperienceInput = {
  company: "",
  jobTitle: "",
  location: "",
  startDate: "",
  endDate: "",
  isCurrent: false,
  description: "",
};

/** Work experience entries: list, add, edit and delete. Each entry is saved on its own. */
export function WorkExperienceSection({ entries }: { entries: WorkExperienceEntry[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [message, setMessage] = useState<ProfileActionResult | null>(null);
  const [deleting, startDelete] = useTransition();

  function onDelete(id: string) {
    setMessage(null);
    startDelete(async () => {
      const response = await deleteWorkExperienceAction({ id });
      setMessage(response);
      if (response.status === "ok") router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {message ? <Alert tone={message.status === "ok" ? "success" : "error"}>{message.message}</Alert> : null}

      {entries.length === 0 && editing !== "new" ? (
        <p className="text-foreground-muted">No work experience added yet. Add a role you have held, paid or unpaid.</p>
      ) : null}

      {entries.length > 0 ? (
        <ul className="flex flex-col gap-4">
          {entries.map((entry) => (
            <li key={entry.id} className="rounded-md border border-border p-4">
              {editing === entry.id ? (
                <WorkExperienceForm entry={entry} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
              ) : (
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="flex flex-col gap-1">
                    <p className="font-semibold text-foreground">{entry.jobTitle}</p>
                    <p className="text-sm text-foreground">
                      {[entry.company, entry.location].filter(Boolean).join(", ")}
                    </p>
                    <p className="text-sm text-foreground-muted">
                      {formatDateRange(entry.startDate, entry.endDate, entry.isCurrent)}
                    </p>
                    {entry.description ? <p className="mt-1 text-sm text-foreground whitespace-pre-line">{entry.description}</p> : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => setEditing(entry.id)} disabled={deleting}>
                      Edit<span className="sr-only"> {entry.jobTitle} at {entry.company}</span>
                    </Button>
                    <ConfirmButton
                      label="Delete"
                      confirmText={`Delete ${entry.jobTitle} at ${entry.company}? This cannot be undone.`}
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
        <WorkExperienceForm entry={null} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} />
      ) : editing === null ? (
        <div>
          <Button onClick={() => setEditing("new")}>Add work experience</Button>
        </div>
      ) : null}
    </div>
  );
}

function WorkExperienceForm({
  entry,
  onDone,
  onCancel,
}: {
  entry: WorkExperienceEntry | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<ProfileActionResult | null>(null);

  const form = useForm<WorkExperienceInput>({
    resolver: zodResolver(workExperienceSchema),
    defaultValues: entry
      ? {
          company: entry.company,
          jobTitle: entry.jobTitle,
          location: entry.location ?? "",
          startDate: entry.startDate,
          endDate: entry.endDate ?? "",
          isCurrent: entry.isCurrent,
          description: entry.description ?? "",
        }
      : EMPTY,
  });
  const { register, handleSubmit, formState, setError, control } = form;
  const idPrefix = entry ? `work-${entry.id}` : "work-new";
  const isCurrent = useWatch({ control, name: "isCurrent" });

  function onSubmit(values: WorkExperienceInput) {
    setResult(null);
    startTransition(async () => {
      const response = await saveWorkExperienceAction({ ...values, id: entry?.id });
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
        id={`${idPrefix}-company`}
        label="Company"
        error={formState.errors.company?.message}
        {...register("company")}
      />
      <TextField
        id={`${idPrefix}-title`}
        label="Job title"
        error={formState.errors.jobTitle?.message}
        {...register("jobTitle")}
      />
      <TextField
        id={`${idPrefix}-location`}
        label="Location (optional)"
        error={formState.errors.location?.message}
        {...register("location")}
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
          hint={isCurrent ? "Leave empty for a current role." : "Leave empty if this role is current."}
          error={formState.errors.endDate?.message}
          {...register("endDate")}
        />
      </div>
      <label className="flex items-center gap-3 text-sm text-foreground">
        <input type="checkbox" className="size-5 accent-accent" {...register("isCurrent")} />
        I currently work here
      </label>
      <TextArea
        id={`${idPrefix}-description`}
        label="Description (optional)"
        error={formState.errors.description?.message}
        {...register("description")}
      />

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save work experience"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
