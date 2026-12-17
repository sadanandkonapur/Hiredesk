import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { profileImprovementOutputSchema } from "@/lib/ai/schemas";
import type { AiProvider } from "@/services/ai/provider";
import { runAiFeature } from "@/services/ai/runner";

const USER_ID = "11111111-1111-4111-8111-111111111111";

describe("AI runner", () => {
  it("returns unavailable and makes zero provider calls when unconfigured", async () => {
    const completeJson = vi.fn();
    const provider: AiProvider = {
      isConfigured: () => false,
      completeJson,
    };

    const res = await runAiFeature({
      userId: USER_ID,
      feature: "profile_improvement",
      inputLabel: "confirmed_profile",
      input: { headline: "Dev" },
      schema: profileImprovementOutputSchema,
      provider,
      persist: false,
    });

    expect(res.status).toBe("unavailable");
    expect(completeJson).not.toHaveBeenCalled();
  });

  it("returns validated output and strips injected unknown fields", async () => {
    const provider: AiProvider = {
      isConfigured: () => true,
      completeJson: async () => ({
        kind: "ok",
        model: "test-model",
        rawText: JSON.stringify({
          suggested_headline: "Full-Stack TypeScript Engineer",
          suggested_about: "Builds accessible web apps.",
          basis: ["headline"],
          verification_status: "verified",
        }),
      }),
    };

    const res = await runAiFeature({
      userId: USER_ID,
      feature: "profile_improvement",
      inputLabel: "confirmed_profile",
      input: { headline: "Dev" },
      schema: profileImprovementOutputSchema,
      provider,
      persist: false,
    });

    expect(res.status).toBe("ok");
    if (res.status === "ok") {
      expect(res.data.suggested_headline).toBe("Full-Stack TypeScript Engineer");
      expect(res.data).not.toHaveProperty("verification_status");
    }
  });

  it("discards invalid model output and returns invalid_output", async () => {
    const provider: AiProvider = {
      isConfigured: () => true,
      completeJson: async () => ({
        kind: "ok",
        model: "test-model",
        rawText: JSON.stringify({ basis: [] }),
      }),
    };

    const res = await runAiFeature({
      userId: USER_ID,
      feature: "profile_improvement",
      inputLabel: "confirmed_profile",
      input: { headline: "Dev" },
      schema: profileImprovementOutputSchema,
      provider,
      persist: false,
    });

    expect(res.status).toBe("invalid_output");
  });

  it("explains insufficient provider credits instead of a generic failure", async () => {
    const provider: AiProvider = {
      isConfigured: () => true,
      completeJson: async () => ({ kind: "error", code: "insufficient_quota" }),
    };

    const res = await runAiFeature({
      userId: USER_ID,
      feature: "profile_improvement",
      inputLabel: "confirmed_profile",
      input: { headline: "Dev" },
      schema: profileImprovementOutputSchema,
      provider,
      persist: false,
    });

    expect(res.status).toBe("error");
    if (res.status === "error") {
      expect(res.message).toMatch(/no remaining credits/i);
    }
  });
});
