import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const ready = Boolean(url && anonKey && serviceKey);

describe.skipIf(!ready)("Phase 3.2 RLS: skills, candidate_skills, soft_skills, projects", () => {
  it("denies anonymous reads on all Phase 3.2 tables", async () => {
    const anon = createClient(url!, anonKey!, { auth: { persistSession: false } });
    for (const table of ["skills", "candidate_skills", "soft_skills", "projects"] as const) {
      const { data, error } = await anon.from(table).select("id").limit(1);
      expect(error || (data && data.length === 0)).toBeTruthy();
    }
  });
});
