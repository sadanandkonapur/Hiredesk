import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function NotificationPreferencesPage() {
  const access = await requireAccess("individual");
  if (!access.ok || !access.snapshot.userId) return null;

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("notification_preferences")
    .select("email_applications, email_interviews, email_recruiter_digest")
    .eq("user_id", access.snapshot.userId)
    .maybeSingle();

  const prefs = {
    emailApplications: Boolean(data?.email_applications),
    emailInterviews: Boolean(data?.email_interviews),
    emailRecruiterDigest: Boolean(data?.email_recruiter_digest),
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Notification preferences</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Email notifications are strictly opt-in per category and include an unsubscribe link.
        </p>
      </header>

      <section className="rounded-lg border border-border-subtle bg-surface-raised p-6">
        <ul className="space-y-3 text-sm">
          <li className="flex items-center justify-between">
            <span className="text-foreground">Application status updates</span>
            <span className="text-xs text-foreground-muted">
              {prefs.emailApplications ? "Opted in" : "Opted out (default)"}
            </span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-foreground">Interview scheduling notifications</span>
            <span className="text-xs text-foreground-muted">
              {prefs.emailInterviews ? "Opted in" : "Opted out (default)"}
            </span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-foreground">Recruiter digest batching</span>
            <span className="text-xs text-foreground-muted">
              {prefs.emailRecruiterDigest ? "Opted in" : "Opted out (default)"}
            </span>
          </li>
        </ul>
      </section>
    </div>
  );
}
