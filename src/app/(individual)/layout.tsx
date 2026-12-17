import type { ReactNode } from "react";
import { EmptyState } from "@/components/layout/empty-state";
import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireAccess } from "@/lib/auth/guards";
import { AlertTriangle } from "lucide-react";

/** Reads the session cookie for every request. Never prerendered or cached. */
export const dynamic = "force-dynamic";

/** Individual workspace. Requires a session, a verified email and completed onboarding. */
export default async function IndividualLayout({ children }: { children: ReactNode }) {
  const access = await requireAccess("individual");

  if (!access.ok) {
    return (
      <WorkspaceShell areaLabel="Individual workspace">
        <EmptyState
          icon={AlertTriangle}
          title="Your profile could not be loaded"
          description="Try again in a moment. If this keeps happening, log out and back in."
        />
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      areaLabel="Individual workspace"
      nav={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Profile", href: "/profile" },
        { label: "Skills & Projects", href: "/skills" },
        { label: "Resumes", href: "/resumes" },
        { label: "Passport", href: "/evidence" },
        { label: "Portfolio", href: "/portfolio" },
        { label: "Applications", href: "/applications" },
        { label: "AI Career Twin", href: "/career-twin" },
        { label: "Notifications", href: "/notifications" },
        { label: "Settings", href: "/settings" },
      ]}
    >
      {children}
    </WorkspaceShell>
  );
}
