import { requireAccess } from "@/lib/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminModerationPage() {
  const access = await requireAccess("admin");
  if (!access.ok) return null;

  const supabase = await createServerSupabaseClient();
  const { data: reports } = await supabase
    .from("reports")
    .select("id, target_type, target_id, reason_code, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  const rows = (reports ?? []) as Array<{
    id: string;
    target_type: string;
    target_id: string;
    reason_code: string;
    status: string;
    created_at: string;
  }>;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Moderation queue</h1>
        <p className="mt-1 text-sm text-foreground-muted">
          Review community abuse reports. Reporter identities are never exposed to reported users,
          and every moderation action is recorded in the audit log.
        </p>
      </header>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-border-subtle bg-surface-raised p-6 text-sm text-foreground-muted">
          No reports in the moderation queue.
        </p>
      ) : (
        <ul className="divide-y divide-border-subtle rounded-lg border border-border-subtle bg-surface-raised">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {r.target_type} · {r.reason_code}
                </p>
                <p className="text-xs text-foreground-muted">
                  Status: {r.status} · Target {r.target_id.slice(0, 8)}…
                </p>
              </div>
              <span className="text-xs text-foreground-muted">
                {new Date(r.created_at).toLocaleDateString("en-IN")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
