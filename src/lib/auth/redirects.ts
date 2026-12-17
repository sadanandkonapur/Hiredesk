/**
 * Accepts only same-site, absolute-path redirects such as `/dashboard?tab=1`.
 * Anything else falls back. This blocks open redirects through `next=` and `?next`.
 */
export function safeNextPath(value: string | null | undefined, fallback: string): string {
  if (typeof value !== "string" || value.length === 0 || value.length > 512) {
    return fallback;
  }
  // Must start with a single "/". Rejects "//host", "/\host" and "https://...".
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  // Reject control characters and whitespace, which browsers handle inconsistently.
  if (/[\u0000-\u001f\u007f\s]/.test(value)) {
    return fallback;
  }
  return value;
}
