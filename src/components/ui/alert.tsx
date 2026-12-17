import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type AlertTone = "success" | "error" | "info";

const tones: Record<AlertTone, string> = {
  success: "border-success bg-success-subtle text-foreground",
  error: "border-danger bg-danger-subtle text-foreground",
  info: "border-border bg-surface-muted text-foreground",
};

/** Status message. Errors use role="alert" so screen readers announce them at once. */
export function Alert({
  tone,
  children,
  className,
}: {
  tone: AlertTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("rounded-md border px-4 py-3 text-sm", tones[tone], className)}
    >
      {children}
    </div>
  );
}
