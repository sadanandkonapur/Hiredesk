"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

type ConfirmButtonProps = {
  /** Label of the first, destructive button, for example "Delete". */
  label: string;
  /** Short statement of what will happen, shown after the first click. */
  confirmText: string;
  onConfirm: () => void;
  pending?: boolean;
  disabled?: boolean;
};

/**
 * Two-step confirmation for destructive actions. The first click only asks. Nothing is
 * deleted until the user confirms. Cancel returns to the first step. Focus stays in the group.
 */
export function ConfirmButton({ label, confirmText, onConfirm, pending = false, disabled = false }: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <Button variant="secondary" onClick={() => setAsking(true)} disabled={disabled || pending}>
        {label}
      </Button>
    );
  }

  return (
    <div role="group" aria-label={confirmText} className="flex flex-wrap items-center gap-2">
      <p className="text-sm text-foreground">{confirmText}</p>
      <Button
        variant="primary"
        className="bg-danger text-accent-foreground hover:bg-danger"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
        disabled={pending}
      >
        {pending ? "Working…" : `Yes, ${label.toLowerCase()}`}
      </Button>
      <Button variant="secondary" onClick={() => setAsking(false)} disabled={pending}>
        Cancel
      </Button>
    </div>
  );
}
