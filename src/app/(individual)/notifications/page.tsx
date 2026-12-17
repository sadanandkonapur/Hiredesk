import { AlertTriangle } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { NotificationsList } from "@/components/opportunities/notifications-list";
import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadNotifications } from "@/services/applications";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const access = await requireAccess("individual");
  if (!access.ok) return null;

  const userId = access.snapshot.userId;
  if (!userId) return null;

  const supabase = await createServerSupabaseClient();
  const items = await loadNotifications(supabase, userId);

  if (!items) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Your notifications could not be loaded"
        description="Reload the page in a moment."
      />
    );
  }

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Notifications</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          In-app updates for your applications. Email notifications are not enabled in this phase.
        </p>
      </header>

      <NotificationsList initialItems={items} />
    </div>
  );
}
