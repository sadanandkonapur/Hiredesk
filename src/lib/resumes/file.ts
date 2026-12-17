/**
 * Resume file checks. File type is determined from the file bytes, never from
 * the extension or browser-supplied MIME type alone.
 */

export const RESUME_MAX_BYTES = 5 * 1024 * 1024; // 5 MiB
export const RESUME_MIME_PDF = "application/pdf" as const;
export const RESUME_MIME_DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document" as const;

export const RESUME_MIME_TYPES = [RESUME_MIME_PDF, RESUME_MIME_DOCX] as const;
export type ResumeMimeType = (typeof RESUME_MIME_TYPES)[number];

function containsAscii(bytes: Uint8Array, needle: string): boolean {
  const target = new TextEncoder().encode(needle);
  if (target.length === 0 || bytes.length < target.length) return false;
  outer: for (let i = 0; i <= bytes.length - target.length; i++) {
    for (let j = 0; j < target.length; j++) {
      if (bytes[i + j] !== target[j]) continue outer;
    }
    return true;
  }
  return false;
}

/**
 * Inspects file bytes to identify PDF or DOCX.
 * - PDF starts with `%PDF-`.
 * - DOCX is a ZIP (`PK\x03\x04`) containing `[Content_Types].xml` and `word/`.
 * Anything else (including renamed executables or plain ZIP files) returns null.
 */
export function detectResumeType(bytes: Uint8Array): ResumeMimeType | null {
  if (bytes.length < 5) return null;

  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return RESUME_MIME_PDF;
  }

  // DOCX: ZIP local file header PK\x03\x04 + OpenXML markers
  if (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04 &&
    containsAscii(bytes, "[Content_Types].xml") &&
    containsAscii(bytes, "word/")
  ) {
    return RESUME_MIME_DOCX;
  }

  return null;
}

export function resumeExtension(mime: ResumeMimeType): "pdf" | "docx" {
  return mime === RESUME_MIME_PDF ? "pdf" : "docx";
}

export function sanitizeFilename(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "resume";
  const cleaned = base.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  const safe = cleaned || "resume";
  return safe.length > 180 ? safe.slice(0, 180) : safe;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
