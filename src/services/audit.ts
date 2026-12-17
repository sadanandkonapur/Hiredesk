import "server-only";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

/**
 * Append-only audit trail. Writes through the service role because audit_logs
 * has no insert policy for users.
 *
 * Never pass personal content: no resume text, no tokens, no passwords, no email
 * addresses. Metadata is limited to codes, counts and flags.
 */

export type AuditMetadata = Record<string, string | number | boolean | null>;

export type AuditEvent = {
  actorId: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: AuditMetadata;
};

/**
 * Writes one audit event. Failure is logged by error code only and does not
 * fail the user's action. Known limitation: a lost event is possible if the database is unreachable.
 */
export async function recordAuditEvent(event: AuditEvent): Promise<void> {
  try {
    const admin = createAdminSupabaseClient();
    const { error } = await admin.from("audit_logs").insert({
      actor_id: event.actorId,
      action: event.action,
      entity_type: event.entityType,
      entity_id: event.entityId ?? null,
      metadata: event.metadata ?? {},
    });
    if (error) {
      console.error("audit_log_write_failed", { code: error.code ?? "unknown" });
    }
  } catch (error) {
    console.error("audit_log_write_failed", {
      code: error instanceof Error ? error.name : "unknown",
    });
  }
}
