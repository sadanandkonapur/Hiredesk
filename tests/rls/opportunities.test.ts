import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const ready = Boolean(url && anonKey && serviceKey);

describe.skipIf(!ready)("Phase 4 RLS: opportunities, applications, notifications", () => {
  it("never exposes sample opportunities to anonymous visitors", async () => {
    const anon = createClient(url!, anonKey!, { auth: { persistSession: false } });
    const { data, error } = await anon.from("opportunities").select("id").eq("is_sample", true);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("denies anonymous reads on applications, application_events, saved_opportunities, notifications", async () => {
    const anon = createClient(url!, anonKey!, { auth: { persistSession: false } });
    for (const table of [
      "saved_opportunities",
      "applications",
      "application_events",
      "notifications",
    ] as const) {
      const { data, error } = await anon.from(table).select("id").limit(1);
      expect(error || (data && data.length === 0)).toBeTruthy();
    }
  });
});
