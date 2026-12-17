import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { recordAuditEvent } from "@/services/audit";
import { buildUserDataExport } from "@/services/privacy";

export const dynamic = "force-dynamic";

/**
 * GET /api/account/export
 * Returns a JSON file of the signed-in user's own records and file list.
 */
export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: { code: "unauthenticated", message: "Log in to export your data." } },
      { status: 401 },
    );
  }

  const payload = await buildUserDataExport(supabase, user.id);
  await recordAuditEvent({
    actorId: user.id,
    action: "account.exported",
    entityType: "account",
    entityId: user.id,
    metadata: { file_count: payload.files.length },
  });

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="hiredesk-data-export.json"',
      "Cache-Control": "no-store",
    },
  });
}
