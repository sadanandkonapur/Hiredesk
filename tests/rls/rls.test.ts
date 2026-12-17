import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * RLS tests. These run against a real Supabase project and create and delete
 * test users. They must only run against the DEVELOPMENT project.
 *
 * Run with: npm run test:rls
 * Requires NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 * SUPABASE_SERVICE_ROLE_KEY and RLS_TEST_CONFIRM_DEV_PROJECT=yes.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (process.env.RLS_TEST_CONFIRM_DEV_PROJECT !== "yes") {
  throw new Error(
    "Refusing to run RLS tests. They create and delete users. Set RLS_TEST_CONFIRM_DEV_PROJECT=yes and only use the development project.",
  );
}
if (!url || !publishableKey || !serviceKey) {
  throw new Error(
    "Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or SUPABASE_SERVICE_ROLE_KEY.",
  );
}

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

function uniqueEmail(label: string) {
  return `rls-${label}-${crypto.randomUUID()}@example.test`;
}

async function signedInClient(email: string, password: string): Promise<SupabaseClient> {
  const client = createClient(url!, publishableKey!, clientOptions);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for test user: ${error.message}`);
  return client;
}

describe("RLS on profiles, consents and audit_logs", () => {
  const admin = createClient(url!, serviceKey!, clientOptions);
  const anon = createClient(url!, publishableKey!, clientOptions);
  const password = `Test-${crypto.randomUUID()}-pass`;
  const emailA = uniqueEmail("a");
  const emailB = uniqueEmail("b");
  let userA = "";
  let userB = "";
  let clientA: SupabaseClient;
  let clientB: SupabaseClient;
  let auditRowId = "";

  beforeAll(async () => {
    const a = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { full_name: "RLS Test A" },
    });
    if (a.error || !a.data.user) throw new Error(`Create user A failed: ${a.error?.message}`);
    userA = a.data.user.id;

    const b = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { full_name: "RLS Test B" },
    });
    if (b.error || !b.data.user) throw new Error(`Create user B failed: ${b.error?.message}`);
    userB = b.data.user.id;

    clientA = await signedInClient(emailA, password);
    clientB = await signedInClient(emailB, password);
  });

  afterAll(async () => {
    if (auditRowId) await admin.from("audit_logs").delete().eq("id", auditRowId);
    if (userA) await admin.auth.admin.deleteUser(userA);
    if (userB) await admin.auth.admin.deleteUser(userB);
  });

  it("the signup trigger creates a profile with member role and individual primary role", async () => {
    const { data, error } = await admin
      .from("profiles")
      .select("id, platform_role, primary_role, full_name, onboarded_at")
      .eq("id", userA)
      .single();

    expect(error).toBeNull();
    expect(data).toEqual({
      id: userA,
      platform_role: "member",
      primary_role: "individual",
      full_name: "RLS Test A",
      onboarded_at: null,
    });
  });

  it("anonymous visitors cannot read any profile", async () => {
    const { data, error } = await anon.from("profiles").select("id");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
    expect(JSON.stringify(data ?? [])).not.toContain(userA);
  });

  it("anonymous visitors cannot read consents or audit logs", async () => {
    const consents = await anon.from("consents").select("id");
    const audit = await anon.from("audit_logs").select("id");
    expect(consents.error !== null || (consents.data ?? []).length === 0).toBe(true);
    expect(audit.error !== null || (audit.data ?? []).length === 0).toBe(true);
  });

  it("a user sees only their own profile", async () => {
    const { data, error } = await clientA.from("profiles").select("id");
    expect(error).toBeNull();
    expect((data ?? []).map((row) => row.id)).toEqual([userA]);
  });

  it("a user cannot read another user's profile", async () => {
    const { data, error } = await clientA.from("profiles").select("id").eq("id", userB);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("a user cannot set platform_role to platform_admin", async () => {
    const { error } = await clientA
      .from("profiles")
      .update({ platform_role: "platform_admin" })
      .eq("id", userA);

    expect(error).not.toBeNull();

    const { data } = await admin.from("profiles").select("platform_role").eq("id", userA).single();
    expect(data?.platform_role).toBe("member");
  });

  it("a user can update their own editable fields", async () => {
    const { error } = await clientA
      .from("profiles")
      .update({ headline: "Test headline" })
      .eq("id", userA);
    expect(error).toBeNull();

    const { data } = await admin.from("profiles").select("headline").eq("id", userA).single();
    expect(data?.headline).toBe("Test headline");
  });

  it("a user cannot update another user's profile", async () => {
    const { data, error } = await clientA
      .from("profiles")
      .update({ headline: "Hijacked" })
      .eq("id", userB)
      .select("id");

    expect(error === null ? (data ?? []).length : 0).toBe(0);

    const { data: check } = await admin.from("profiles").select("headline").eq("id", userB).single();
    expect(check?.headline).not.toBe("Hijacked");
  });

  it("a user cannot insert a consent for another user", async () => {
    const { error } = await clientA
      .from("consents")
      .insert({ user_id: userB, purpose: "account", version: "test" });
    expect(error).not.toBeNull();
  });

  it("a user can record their own consent and cannot read another user's consent", async () => {
    const insert = await clientA
      .from("consents")
      .insert({ user_id: userA, purpose: "account", version: "test" });
    expect(insert.error).toBeNull();

    await admin
      .from("consents")
      .insert({ user_id: userB, purpose: "account", version: "test" });

    const readOther = await clientA.from("consents").select("id").eq("user_id", userB);
    expect(readOther.error).toBeNull();
    expect(readOther.data).toEqual([]);

    const readOwn = await clientA.from("consents").select("id").eq("user_id", userA);
    expect((readOwn.data ?? []).length).toBeGreaterThan(0);
  });

  it("a user cannot withdraw another user's consent", async () => {
    const { data } = await clientA
      .from("consents")
      .update({ withdrawn_at: new Date().toISOString() })
      .eq("user_id", userB)
      .select("id");
    expect(data ?? []).toEqual([]);

    const { data: check } = await admin
      .from("consents")
      .select("withdrawn_at")
      .eq("user_id", userB);
    expect((check ?? []).every((row) => row.withdrawn_at === null)).toBe(true);
  });

  it("a user cannot write to audit_logs", async () => {
    const { error } = await clientA.from("audit_logs").insert({
      action: "test.forged",
      entity_type: "test",
    });
    expect(error).not.toBeNull();
  });

  it("a non-admin user cannot read audit_logs", async () => {
    const inserted = await admin
      .from("audit_logs")
      .insert({ action: "rls.test", entity_type: "test", entity_id: "rls", actor_id: userA })
      .select("id")
      .single();
    expect(inserted.error).toBeNull();
    auditRowId = inserted.data?.id ?? "";

    const { data, error } = await clientA.from("audit_logs").select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("a platform admin can read audit_logs, and only after the role is set by the service role", async () => {
    await admin.from("profiles").update({ platform_role: "platform_admin" }).eq("id", userB);
    try {
      const { data, error } = await clientB.from("audit_logs").select("id").eq("id", auditRowId);
      expect(error).toBeNull();
      expect((data ?? []).map((row) => row.id)).toEqual([auditRowId]);
    } finally {
      await admin.from("profiles").update({ platform_role: "member" }).eq("id", userB);
    }
  });
});
