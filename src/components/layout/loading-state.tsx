/** Loading state for protected areas. Announced once to screen readers, not repeated. */
export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4 py-8">
      <span className="sr-only">{label}</span>
      <div className="h-8 w-48 animate-pulse rounded-md bg-surface-muted" aria-hidden="true" />
      <div className="h-4 w-full max-w-xl animate-pulse rounded-md bg-surface-muted" aria-hidden="true" />
      <div className="h-4 w-2/3 max-w-md animate-pulse rounded-md bg-surface-muted" aria-hidden="true" />
    </div>
  );
}
