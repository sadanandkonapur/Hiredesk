"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import {
  deleteResumeAction,
  getResumeDownloadUrlAction,
  replaceResumeAction,
  setPrimaryResumeAction,
  uploadResumeAction,
} from "@/features/resumes/actions";
import {
  formatBytes,
  RESUME_MAX_BYTES,
  RESUME_MIME_PDF,
} from "@/lib/resumes/file";
import type { ResumeRow } from "@/services/resumes";

export function ResumesSection({ initialResumes }: { initialResumes: ResumeRow[] }) {
  const router = useRouter();
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = uploadInputRef.current?.files?.[0];
    if (!file) {
      setStatus({ kind: "error", text: "Choose a PDF or DOCX file to upload." });
      return;
    }
    if (file.size > RESUME_MAX_BYTES) {
      setStatus({ kind: "error", text: "File is too large. Maximum size is 5 MB." });
      return;
    }
    const formData = new FormData();
    formData.set("file", file);
    setStatus(null);
    startTransition(async () => {
      const res = await uploadResumeAction(formData);
      if (res.status === "ok") {
        if (uploadInputRef.current) uploadInputRef.current.value = "";
        setSelectedFileName(null);
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleReplace(id: string, event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.set("id", id);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setStatus({ kind: "error", text: "Choose a PDF or DOCX file." });
      return;
    }
    if (file.size > RESUME_MAX_BYTES) {
      setStatus({ kind: "error", text: "File is too large. Maximum size is 5 MB." });
      return;
    }
    setStatus(null);
    startTransition(async () => {
      const res = await replaceResumeAction(formData);
      if (res.status === "ok") {
        setReplacingId(null);
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleSetPrimary(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await setPrimaryResumeAction(id);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleDelete(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await deleteResumeAction(id);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleDownload(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await getResumeDownloadUrlAction(id);
      if (res.status === "ok") {
        window.open(res.url, "_blank", "noopener,noreferrer");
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

      <section
        aria-labelledby="upload-resume-heading"
        className="min-w-0 rounded-lg border border-border-subtle bg-surface-raised p-4 sm:p-6"
      >
        <h2 id="upload-resume-heading" className="text-lg font-semibold text-foreground">
          Upload a PDF or Word resume
        </h2>
        <p className="mt-1 text-sm text-foreground-muted">
          Upload a PDF file or a Word document (.docx), up to 5 MB. Files are stored privately.
        </p>
        <form onSubmit={handleUpload} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="resume-file"
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-border-control bg-surface-raised px-5 py-2 text-sm font-medium text-foreground hover:bg-surface-muted md:min-h-9"
            >
              Choose PDF or Word file
            </label>
            <input
              ref={uploadInputRef}
              id="resume-file"
              name="file"
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(event) => setSelectedFileName(event.target.files?.[0]?.name ?? null)}
              className="sr-only"
            />
            <p className="mt-2 break-all text-sm text-foreground-muted" aria-live="polite">
              {selectedFileName ? `Selected: ${selectedFileName}` : "No file selected. PDF and Word (.docx) are accepted."}
            </p>
          </div>
          <Button type="submit" disabled={pending}>
            {pending ? "Uploading…" : "Upload PDF or Word resume"}
          </Button>
        </form>
      </section>

      <section
        aria-labelledby="resume-list-heading"
        className="min-w-0 rounded-lg border border-border-subtle bg-surface-raised p-4 sm:p-6"
      >
        <h2 id="resume-list-heading" className="text-lg font-semibold text-foreground">
          Your resumes ({initialResumes.length})
        </h2>

        {initialResumes.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">
            No resumes uploaded yet. Upload a PDF or DOCX above.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border-subtle rounded-md border border-border-subtle">
            {initialResumes.map((resume) => (
              <li key={resume.id} className="space-y-3 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="break-all text-sm font-semibold text-foreground">
                        {resume.original_filename}
                      </p>
                      {resume.is_primary && (
                        <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                          Primary
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-foreground-muted">
                      {resume.mime_type === RESUME_MIME_PDF ? "PDF" : "DOCX"} ·{" "}
                      {formatBytes(resume.byte_size)} · Uploaded{" "}
                      {new Date(resume.created_at).toLocaleDateString("en-IN", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => handleDownload(resume.id)}
                      disabled={pending}
                    >
                      Download
                    </Button>
                    {!resume.is_primary && (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => handleSetPrimary(resume.id)}
                        disabled={pending}
                      >
                        Set as primary
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() =>
                        setReplacingId(replacingId === resume.id ? null : resume.id)
                      }
                      disabled={pending}
                    >
                      {replacingId === resume.id ? "Cancel replace" : "Replace"}
                    </Button>
                    <ConfirmButton
                      label="Delete"
                      confirmText={`Delete ${resume.original_filename}?`}
                      onConfirm={() => handleDelete(resume.id)}
                      pending={pending}
                    />
                  </div>
                </div>

                {replacingId === resume.id && (
                  <form
                    onSubmit={(e) => handleReplace(resume.id, e)}
                    className="flex flex-wrap items-end gap-3 rounded-md border border-border-subtle bg-surface p-3"
                  >
                    <div>
                      <label
                        htmlFor={`replace-${resume.id}`}
                        className="block text-xs font-medium text-foreground"
                      >
                        New PDF or Word (.docx) file
                      </label>
                      <input
                        id={`replace-${resume.id}`}
                        name="file"
                        type="file"
                        accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="mt-1 block text-sm text-foreground"
                      />
                    </div>
                    <Button type="submit" disabled={pending}>
                      {pending ? "Replacing…" : "Save replacement"}
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
