import { describe, expect, it } from "vitest";
import { evidenceSchema, evidenceStatusLabel } from "@/lib/validations/evidence";

describe("evidence validation and status labels", () => {
  it("never implies verification for unverified or link_checked entries", () => {
    expect(evidenceStatusLabel("unverified")).toBe("Your claim, unverified");
    expect(evidenceStatusLabel("link_checked")).toBe("Link checked (not verified)");
    expect(evidenceStatusLabel("verified", "HireDesk Review")).toBe("Verified by HireDesk Review");
  });

  it("accepts a valid evidence payload", () => {
    const res = evidenceSchema.safeParse({
      title: "HireDesk Repository",
      description: "Core Next.js + Supabase workspace.",
      evidenceType: "github_repo",
      url: "https://github.com/example/hiredesk",
      occurredOn: "2026-12-01",
      visibility: "public",
      skillIds: ["550e8400-e29b-41d4-a716-446655440000"],
    });
    expect(res.success).toBe(true);
  });

  it("rejects non-http URLs and invalid evidence types", () => {
    expect(
      evidenceSchema.safeParse({
        title: "Bad link",
        description: "",
        evidenceType: "live_demo",
        url: "javascript:alert(1)",
        occurredOn: "",
        visibility: "private",
        skillIds: [],
      }).success,
    ).toBe(false);
  });
});
