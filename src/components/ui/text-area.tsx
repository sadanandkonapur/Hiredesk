import type { ComponentPropsWithoutRef, Ref } from "react";
import { cn } from "@/lib/utils";

type TextAreaProps = Omit<ComponentPropsWithoutRef<"textarea">, "id"> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  ref?: Ref<HTMLTextAreaElement>;
};

/**
 * Labelled multi-line input. Same accessibility rules as TextField: the label is associated,
 * errors and hints are linked with aria-describedby, and aria-invalid marks an error.
 */
export function TextArea({ id, label, error, hint, className, ref, ...props }: TextAreaProps) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <textarea
        id={id}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        rows={4}
        className={cn(
          "min-h-24 w-full rounded-md border border-border-control bg-surface-raised px-3 py-2 text-base text-foreground placeholder:text-foreground-muted md:text-sm",
          error && "border-danger",
          className,
        )}
        {...props}
      />
      {hint ? (
        <p id={hintId} className="text-sm text-foreground-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
