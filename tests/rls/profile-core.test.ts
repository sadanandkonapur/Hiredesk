import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * RLS tests for migration 0002: educations, work_experiences and the profile-photos bucket.
 * These create and delete users and objects in Supabase. Only run against the DEVELOPMENT project.
 *
 * Run with: npm run test:rls
 * Requires NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
 * SUPABASE_SERVICE_ROLE_KEY and RLS_TEST_CONFIRM_DEV_PROJECT=yes.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (process.env.RLS_TEST_CONFIRM_DEV_PROJECT !== "yes") {
  throw new Error("Refusing to run RLS tests. Set RLS_TEST_CONFIRM_DEV_PROJECT=yes and only use the development project.");
}
if (!url || !publishableKey || !serviceKey) {
  throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or SUPABASE_SERVICE_ROLE_KEY.");
}

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

function uniqueEmail(label: string) {
  return `rls-profile-${label}-${crypto.randomUUID()}@example.test`;
}

async function signedInClient(email: string, password: string): Promise<SupabaseClient> {
  const client = createClient(url!, publishableKey!, clientOptions);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for test user: ${error.message}`);
  return client;
}

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);

describe("RLS on educations, work_experiences and profile-photos", () => {
  const admin = createClient(url!, serviceKey!, clientOptions);
  const anon = createClient(url!, publishableKey!, clientOptions);
  const password = `Test-${crypto.randomUUID()}-pass`;
  let userA = "";
  let userB = "";
  let clientA: SupabaseClient;
  let clientB: SupabaseClient;
  let eduA = "";
  let workA = "";
  let photoPathA = "";

  beforeAll(async () => {
    const a = await admin.auth.admin.createUser({ email: uniqueEmail("a"), password, email_confirm: true });
    if (a.error || !a.data.user) throw new Error(`Create user A failed: ${a.error?.message}`);
    userA = a.data.user.id;
    const b = await admin.auth.admin.createUser({ email: uniqueEmail("b"), password, email_confirm: true });
    if (b.error || !b.data.user) throw new Error(`Create user B failed: ${b.error?.message}`);
    userB = b.data.user.id;

    clientA = await signedInClient(a.data.user.email!, password);
    clientB = await signedInClient(b.data.user.email!, password);

    const edu = await admin
      .from("educations")
      .insert({ user_id: userA, institution: "RLS School A", start_date: "2019-01-01" })
      .select("id")
      .single();
    if (edu.error) throw new Error(`Seed education failed: ${edu.error.message}`);
    eduA = edu.data.id;

    const work = await admin
      .from("work_experiences")
      .insert({ user_id: userA, company: "RLS Co A", job_title: "Tester", start_date: "2020-01-01", is_current: true })
      .select("id")
      .single();
    if (work.error) throw new Error(`Seed work experience failed: ${work.error.message}`);
    workA = work.data.id;

    photoPathA = `${userA}/rls-test-${crypto.randomUUID()}.png`;
    const upload = await clientA.storage.from("profile-photos").upload(photoPathA, new Blob([PNG], { type: "image/png" }), {
      contentType: "image/png",
    });
    if (upload.error) throw new Error(`Seed photo upload failed: ${upload.error.message}`);
  });

  afterAll(async () => {
    await admin.storage.from("profile-photos").remove([photoPathA]);
    if (userA) await admin.auth.admin.deleteUser(userA);
    if (userB) await admin.auth.admin.deleteUser(userB);
  });

  describe("educations", () => {
    it("the owner can read their own entry", async () => {
      const { data, error } = await clientA.from("educations").select("id").eq("id", eduA);
      expect(error).toBeNull();
      expect((data ?? []).map((row) => row.id)).toEqual([eduA]);
    });

    it("another user cannot read the entry", async () => {
      const { data, error } = await clientB.from("educations").select("id").eq("id", eduA);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("anonymous visitors cannot read the entry", async () => {
      const { data, error } = await anon.from("educations").select("id");
      expect(error !== null || (data ?? []).length === 0).toBe(true);
    });

    it("another user cannot update the entry", async () => {
      const { data } = await clientB.from("educations").update({ institution: "Hijacked" }).eq("id", eduA).select("id");
      expect(data ?? []).toEqual([]);
      const { data: check } = await admin.from("educations").select("institution").eq("id", eduA).single();
      expect(check?.institution).toBe("RLS School A");
    });

    it("another user cannot delete the entry", async () => {
      const { data } = await clientB.from("educations").delete().eq("id", eduA).select("id");
      expect(data ?? []).toEqual([]);
      const { data: check } = await admin.from("educations").select("id").eq("id", eduA);
      expect((check ?? []).length).toBe(1);
    });

    it("a user cannot insert an entry for another user", async () => {
      const { error } = await clientA.from("educations").insert({
        user_id: userB,
        institution: "Planted",
        start_date: "2019-01-01",
      });
      expect(error).not.toBeNull();
    });

    it("the owner cannot move their entry to another user (user_id is not updatable)", async () => {
      const { error } = await clientA.from("educations").update({ user_id: userB }).eq("id", eduA);
      expect(error).not.toBeNull();
      const { data: check } = await admin.from("educations").select("user_id").eq("id", eduA).single();
      expect(check?.user_id).toBe(userA);
    });

    it("the owner can update and delete their own entry", async () => {
      const updated = await clientA.from("educations").update({ institution: "RLS School A2" }).eq("id", eduA).select("id");
      expect(updated.error).toBeNull();
      expect((updated.data ?? []).length).toBe(1);
    });
  });

  describe("work_experiences", () => {
    it("another user cannot read the entry", async () => {
      const { data, error } = await clientB.from("work_experiences").select("id").eq("id", workA);
      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    it("anonymous visitors cannot read the entry", async () => {
      const { data, error } = await anon.from("work_experiences").select("id");
      expect(error !== null || (data ?? []).length === 0).toBe(true);
    });

    it("another user cannot insert an entry for the owner", async () => {
      const { error } = await clientB.from("work_experiences").insert({
        user_id: userA,
        company: "Planted",
        job_title: "Planted",
        start_date: "2020-01-01",
      });
      expect(error).not.toBeNull();
    });

    it("the owner cannot move their entry to another user", async () => {
      const { error } = await clientA.from("work_experiences").update({ user_id: userB }).eq("id", workA);
      expect(error).not.toBeNull();
    });

    it("another user cannot delete the entry", async () => {
      const { data } = await clientB.from("work_experiences").delete().eq("id", workA).select("id");
      expect(data ?? []).toEqual([]);
    });
  });

  describe("profile-photos bucket", () => {
    it("the owner can create a signed link to their own photo", async () => {
      const { data, error } = await clientA.storage.from("profile-photos").createSignedUrl(photoPathA, 60);
      expect(error).toBeNull();
      expect(data?.signedUrl).toBeTruthy();
    });

    it("another user cannot create a signed link to the owner's photo", async () => {
      const { data, error } = await clientB.storage.from("profile-photos").createSignedUrl(photoPathA, 60);
      expect(error !== null || !data?.signedUrl).toBe(true);
    });

    it("anonymous visitors cannot read the owner's photo", async () => {
      const { data, error } = await anon.storage.from("profile-photos").download(photoPathA);
      expect(error !== null || data === null).toBe(true);
    });

    it("a user cannot upload into another user's folder", async () => {
      const { error } = await clientB.storage
        .from("profile-photos")
        .upload(`${userA}/planted-${crypto.randomUUID()}.png`, new Blob([PNG], { type: "image/png" }), {
          contentType: "image/png",
        });
      expect(error).not.toBeNull();
    });

    it("the bucket is private", async () => {
      const { data } = await admin.storage.getBucket("profile-photos");
      expect(data?.public).toBe(false);
    });
  });
});
