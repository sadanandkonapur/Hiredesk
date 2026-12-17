"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import {
  deleteProjectAction,
  saveProjectAction,
} from "@/features/profile/skills-projects-actions";
import { formatDateRange } from "@/lib/profile/format";
import {
  PROJECT_LINKS_MAX_COUNT,
  PROJECT_VISIBILITIES,
  projectSchema,
  type ProjectFormValues,
} from "@/lib/validations/skills-projects";
import type { ProjectRow } from "@/services/skills-projects";

function emptyProject(): ProjectFormValues {
  return {
    id: "",
    title: "",
    role: "",
    description: "",
    startDate: "",
    endDate: "",
    technologiesText: "",
    links: [],
    visibility: "private",
  };
}

function rowToForm(row: ProjectRow): ProjectFormValues {
  return {
    id: row.id,
    title: row.title,
    role: row.role ?? "",
    description: row.description ?? "",
    startDate: row.start_date ?? "",
    endDate: row.end_date ?? "",
    technologiesText: row.technologies.join(", "),
    links: row.links ?? [],
    visibility: row.visibility,
  };
}

export function ProjectsSection({ initialProjects }: { initialProjects: ProjectRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<boolean>(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<ProjectFormValues>({
    resolver: zodResolver(projectSchema),
    defaultValues: emptyProject(),
  });

  const { fields, append, remove } = useFieldArray({ control, name: "links" });

  function startAdd() {
    setStatus(null);
    reset(emptyProject());
    setEditing(true);
  }

  function startEdit(row: ProjectRow) {
    setStatus(null);
    reset(rowToForm(row));
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    reset(emptyProject());
  }

  const onSubmit = handleSubmit((values) => {
    setStatus(null);
    startTransition(async () => {
      const res = await saveProjectAction(values);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        setEditing(false);
        reset(emptyProject());
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
        if (res.fieldErrors) {
          for (const [key, msg] of Object.entries(res.fieldErrors)) {
            if (
              key === "title" ||
              key === "role" ||
              key === "description" ||
              key === "startDate" ||
              key === "endDate" ||
              key === "technologiesText" ||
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
      const res = await deleteProjectAction(id);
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
      aria-labelledby="projects-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="projects-heading" className="text-lg font-semibold text-foreground">
            Projects
          </h2>
          <p className="mt-1 text-sm text-foreground-muted">
            Record projects you built or contributed to. Public projects will appear on your
            portfolio once sharing is enabled in sub-gate 3.5.
          </p>
        </div>
        {!editing && (
          <Button type="button" onClick={startAdd}>
            Add project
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
              id="project-title"
              label="Project title"
              error={errors.title?.message}
              {...register("title")}
            />
            <TextField
              id="project-role"
              label="Your role (optional)"
              error={errors.role?.message}
              {...register("role")}
            />
          </div>

          <TextArea
            id="project-description"
            label="Description (optional)"
            rows={4}
            error={errors.description?.message}
            {...register("description")}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <TextField
              id="project-start"
              label="Start date (optional)"
              type="date"
              error={errors.startDate?.message}
              {...register("startDate")}
            />
            <TextField
              id="project-end"
              label="End date (optional)"
              type="date"
              error={errors.endDate?.message}
              {...register("endDate")}
            />
          </div>

          <TextField
            id="project-tech"
            label="Technologies (comma-separated, up to 15)"
            placeholder="Next.js, PostgreSQL, Tailwind CSS"
            error={errors.technologiesText?.message}
            {...register("technologiesText")}
          />

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-foreground">
                Links (optional, up to {PROJECT_LINKS_MAX_COUNT})
              </p>
              {fields.length < PROJECT_LINKS_MAX_COUNT && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => append({ label: "", url: "" })}
                >
                  Add link
                </Button>
              )}
            </div>
            {fields.map((field, index) => (
              <div
                key={field.id}
                className="grid gap-3 rounded-md border border-border-subtle p-3 md:grid-cols-[1fr_2fr_auto] md:items-end"
              >
                <TextField
                  id={`project-link-label-${index}`}
                  label="Label"
                  placeholder="GitHub repo"
                  error={errors.links?.[index]?.label?.message}
                  {...register(`links.${index}.label`)}
                />
                <TextField
                  id={`project-link-url-${index}`}
                  label="URL"
                  type="url"
                  placeholder="https://github.com/..."
                  error={errors.links?.[index]?.url?.message}
                  {...register(`links.${index}.url`)}
                />
                <Button type="button" variant="secondary" onClick={() => remove(index)}>
                  Remove
                </Button>
              </div>
            ))}
          </div>

          <div>
            <label htmlFor="project-visibility" className="block text-sm font-medium text-foreground">
              Visibility
            </label>
            <select
              id="project-visibility"
              {...register("visibility")}
              className="mt-1 block w-full max-w-xs rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
            >
              {PROJECT_VISIBILITIES.map((v) => (
                <option key={v} value={v}>
                  {v === "private" ? "Private (only you)" : "Public (eligible for portfolio)"}
                </option>
              ))}
            </select>
            {errors.visibility?.message && (
              <p className="mt-1 text-sm text-danger">{errors.visibility.message}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save project"}
            </Button>
            <Button type="button" variant="secondary" onClick={cancelEdit} disabled={pending}>
              Cancel
            </Button>
          </div>
        </form>
      )}

      {initialProjects.length === 0 ? (
        <p className="text-sm text-foreground-muted">
          No projects added yet. Add a project to document your work.
        </p>
      ) : (
        <ul className="space-y-4">
          {initialProjects.map((project) => (
            <li
              key={project.id}
              className="rounded-md border border-border-subtle p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{project.title}</h3>
                  <p className="text-sm text-foreground-muted">
                    {[
                      project.role,
                      project.start_date
                        ? formatDateRange(project.start_date, project.end_date, false)
                        : null,
                      project.visibility === "public" ? "Public" : "Private",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => startEdit(project)}
                    disabled={pending}
                  >
                    Edit
                  </Button>
                  <ConfirmButton
                    label="Delete"
                    confirmText={`Delete ${project.title}?`}
                    onConfirm={() => handleDelete(project.id)}
                    pending={pending}
                  />
                </div>
              </div>

              {project.description && (
                <p className="mt-2 whitespace-pre-line text-sm text-foreground">
                  {project.description}
                </p>
              )}

              {project.technologies.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2" aria-label="Technologies">
                  {project.technologies.map((tech) => (
                    <li
                      key={tech}
                      className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs text-foreground"
                    >
                      {tech}
                    </li>
                  ))}
                </ul>
              )}

              {project.links.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-3" aria-label="Project links">
                  {project.links.map((link, idx) => (
                    <li key={`${link.url}-${idx}`}>
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium text-accent underline underline-offset-2"
                      >
                        {link.label}
                      </a>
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
