import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { PrivacySettingsSection } from "@/components/privacy/privacy-settings-section";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadPrivacySettings } from "@/services/privacy";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const access = await requireAccess("individual");
  if (!access.ok) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your privacy settings could not be loaded"
        description="Try again in a moment."
      />
    );
  }

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const data = await loadPrivacySettings(supabase, userId);

  if (!data) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your privacy settings could not be loaded"
        description="Reload the page in a moment."
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Privacy, export, and deletion</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Control how your profile is discovered, review or withdraw consents, export your data, or
          delete your account.
        </p>
      </header>

      <PrivacySettingsSection
        initialSettings={data.settings}
        initialConsents={data.consents}
      />
    </div>
  );
}
