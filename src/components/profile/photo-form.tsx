"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { removeProfilePhotoAction, uploadProfilePhotoAction, type ProfileActionResult } from "@/features/profile/actions";
import { PHOTO_MAX_BYTES, PHOTO_MIME_TYPES } from "@/lib/validations/profile";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";

const ACCEPT = PHOTO_MIME_TYPES.join(",");

/**
 * Photo upload and removal. The file type is checked again on the server from the file's bytes.
 * The preview is the signed URL the server created for this user's photo.
 */
export function PhotoForm({ photoUrl }: { photoUrl: string | null }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string>("");
  const [clientError, setClientError] = useState<string | null>(null);
  const [result, setResult] = useState<ProfileActionResult | null>(null);
  const [uploading, startUpload] = useTransition();
  const [removing, startRemove] = useTransition();

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    setResult(null);
    const file = event.target.files?.[0];
    setClientError(null);
    if (!file) {
      setFileName("");
      return;
    }
    setFileName(file.name);
    if (file.size > PHOTO_MAX_BYTES) setClientError("Photo must be 2 MB or smaller.");
    else if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.type)) setClientError("Upload a JPEG, PNG or WebP image.");
  }

  function onUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = inputRef.current?.files?.[0];
    if (!file || clientError) return;
    const formData = new FormData();
    formData.append("photo", file);
    setResult(null);
    startUpload(async () => {
      const response = await uploadProfilePhotoAction(formData);
      setResult(response);
      if (response.status === "ok") {
        if (inputRef.current) inputRef.current.value = "";
        setFileName("");
        router.refresh();
      }
    });
  }

  function onRemove() {
    setResult(null);
    startRemove(async () => {
      const response = await removeProfilePhotoAction();
      setResult(response);
      if (response.status === "ok") router.refresh();
    });
  }

  const fieldError = clientError ?? (result?.status === "error" ? result.fieldErrors?.photo : undefined);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {photoUrl ? (
          <Image
            src={photoUrl}
            alt="Your profile photo"
            width={128}
            height={128}
            unoptimized
            className="size-32 rounded-full border border-border object-cover"
          />
        ) : (
          <div
            role="img"
            aria-label="No profile photo yet"
            className="flex size-32 items-center justify-center rounded-full border border-dashed border-border bg-surface-muted text-sm text-foreground-muted"
          >
            No photo
          </div>
        )}
        <p className="text-sm text-foreground-muted">
          A photo is optional. JPEG, PNG or WebP, up to 2 MB. Only you can see it until the public portfolio is built.
        </p>
      </div>

      {result ? <Alert tone={result.status === "ok" ? "success" : "error"}>{result.message}</Alert> : null}

      <form noValidate onSubmit={onUpload} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="photo" className="text-sm font-medium text-foreground">
            Choose a new photo
          </label>
          <input
            ref={inputRef}
            id="photo"
            name="photo"
            type="file"
            accept={ACCEPT}
            onChange={onFileChange}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "photo-error" : undefined}
            className="min-h-11 w-full text-sm text-foreground file:mr-4 file:min-h-11 file:rounded-md file:border file:border-border-control file:bg-surface-raised file:px-4 file:text-sm file:font-medium md:min-h-9"
          />
          {fileName && !clientError ? <p className="text-sm text-foreground-muted">Selected: {fileName}</p> : null}
          {fieldError ? (
            <p id="photo-error" className="text-sm text-danger">
              {fieldError}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={uploading || removing || !fileName || Boolean(clientError)}>
            {uploading ? "Uploading…" : "Upload photo"}
          </Button>
          {photoUrl ? (
            <ConfirmButton
              label="Remove photo"
              confirmText="Remove your profile photo? The image is deleted."
              onConfirm={onRemove}
              pending={removing}
              disabled={uploading}
            />
          ) : null}
        </div>
      </form>
    </div>
  );
}
