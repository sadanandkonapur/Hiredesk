import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireAccess } from "@/lib/auth/guards";

/** Reads the session cookie for every request. Never prerendered or cached. */
export const dynamic = "force-dynamic";

/** Platform admin area. Server check only. Hiding the link in the UI is not access control. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const access = await requireAccess("admin");

  if (!access.ok) {
    return (
      <WorkspaceShell areaLabel="Admin">
        <EmptyState
          icon={AlertTriangle}
          title="Your profile could not be loaded"
          description="Try again in a moment. If this keeps happening, log out and back in."
        />
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell areaLabel="Admin" nav={[{ label: "Audit log", href: "/admin" }]}>
      {children}
    </WorkspaceShell>
  );
}
