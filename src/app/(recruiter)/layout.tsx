import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireAccess } from "@/lib/auth/guards";

/** Reads the session cookie for every request. Never prerendered or cached. */
export const dynamic = "force-dynamic";

/**
 * Recruiter workspace. Requires a session, a verified email, completed onboarding
 * and primary role `recruiter`. Organization membership checks arrive in Phase 6.
 */
export default async function RecruiterLayout({ children }: { children: ReactNode }) {
  const access = await requireAccess("recruiter");

  if (!access.ok) {
    return (
      <WorkspaceShell areaLabel="Recruiter workspace">
        <EmptyState
          icon={AlertTriangle}
          title="Your profile could not be loaded"
          description="Try again in a moment. If this keeps happening, log out and back in."
        />
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell areaLabel="Recruiter workspace" nav={[
        { label: "Overview", href: "/recruiter" },
        { label: "Find candidates", href: "/recruiter/discovery" },
      ]}>
      {children}
    </WorkspaceShell>
  );
}
