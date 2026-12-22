import "server-only";
import { createHash } from "node:crypto";
import type { z } from "zod";
import { PROMPT_REGISTRY, wrapUntrustedData } from "@/lib/ai/prompts";
import type { AiFeature } from "@/lib/ai/schemas";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createDefaultAiProvider, type AiProvider } from "./provider";

export type AiRunOutcome<T> =
  | { status: "ok"; runId: string | null; data: T; reused: boolean }
  | { status: "unavailable"; message: string }
  | { status: "invalid_output"; message: string }
  | { status: "error"; message: string };

export function computeInputHash(feature: AiFeature, input: unknown): string {
  return createHash("sha256")
    .update(JSON.stringify({ feature, input }))
    .digest("hex");
}

/**
 * Executes an AI feature with:
 * - unavailable guard when LLM_API_KEY is not configured (no external call made)
 * - duplicate run reuse by (userId, feature, inputHash)
 * - strict Zod output validation (drops unknown fields; invalid output is never shown)
 */
export async function runAiFeature<T>(params: {
  userId: string;
  feature: AiFeature;
  inputLabel: string;
  input: unknown;
  schema: z.ZodType<T>;
  provider?: AiProvider;
  persist?: boolean;
}): Promise<AiRunOutcome<T>> {
  const provider = params.provider ?? createDefaultAiProvider();
  const prompt = PROMPT_REGISTRY[params.feature];
  const inputHash = computeInputHash(params.feature, params.input);
  const persist = params.persist ?? true;

  const admin = persist ? safeAdminClient() : null;

  // Reuse an existing succeeded run for identical input.
  if (admin) {
    const { data: existing } = await admin
      .from("ai_runs")
      .select("id, output_json")
      .eq("user_id", params.userId)
      .eq("feature", params.feature)
      .eq("input_hash", inputHash)
      .eq("status", "succeeded")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing?.output_json) {
      const reparsed = params.schema.safeParse(existing.output_json);
      if (reparsed.success) {
        return { status: "ok", runId: existing.id as string, data: reparsed.data, reused: true };
      }
    }
  }

  if (!provider.isConfigured()) {
    if (admin) {
      await admin.from("ai_runs").insert({
        user_id: params.userId,
        feature: params.feature,
        prompt_version: prompt.version,
        input_hash: inputHash,
        status: "unavailable",
        error_code: "no_api_key",
        completed_at: new Date().toISOString(),
      });
    }
    return {
      status: "unavailable",
      message: "AI is not configured. Set LLM_API_KEY on the server to enable AI Career Twin.",
    };
  }

  let runId: string | null = null;
  if (admin) {
    const { data: created } = await admin
      .from("ai_runs")
      .insert({
        user_id: params.userId,
        feature: params.feature,
        prompt_version: prompt.version,
        input_hash: inputHash,
        status: "running",
      })
      .select("id")
      .single();
    runId = (created?.id as string) ?? null;
  }

  const jsonSchema = params.schema.toJSONSchema() as Record<string, unknown>;
  delete jsonSchema.$schema;

  const response = await provider.completeJson({
    system: prompt.system,
    user: wrapUntrustedData(params.inputLabel, params.input),
    jsonSchema,
  });

  if (response.kind === "unavailable") {
    if (admin && runId) {
      await admin
        .from("ai_runs")
        .update({ status: "unavailable", error_code: "no_api_key", completed_at: new Date().toISOString() })
        .eq("id", runId);
    }
    return {
      status: "unavailable",
      message: "AI is not configured. Set LLM_API_KEY on the server to enable AI Career Twin.",
    };
  }

  if (response.kind === "error") {
    if (admin && runId) {
      await admin
        .from("ai_runs")
        .update({ status: "failed", error_code: response.code, completed_at: new Date().toISOString() })
        .eq("id", runId);
    }
    if (response.code === "insufficient_quota") {
      return {
        status: "error",
        message:
          "The AI provider reports no remaining credits. Add billing credits for LLM_API_KEY, then try again.",
      };
    }
    if (response.code === "invalid_api_key") {
      return {
        status: "error",
        message: "The AI API key is invalid. Check LLM_API_KEY on the server.",
      };
    }
    if (response.code === "rate_limited") {
      return {
        status: "error",
        message: "The AI provider rate-limited this request. Wait a minute and try again.",
      };
    }
    return { status: "error", message: "The AI service could not complete this request. Try again." };
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(response.rawText);
  } catch {
    if (admin && runId) {
      await admin
        .from("ai_runs")
        .update({
          status: "invalid_output",
          model: response.model,
          error_code: "invalid_json",
          completed_at: new Date().toISOString(),
        })
        .eq("id", runId);
    }
    return {
      status: "invalid_output",
      message: "The AI returned an invalid response and it was discarded.",
    };
  }

  const parsed = params.schema.safeParse(rawJson);
  if (!parsed.success) {
    if (admin && runId) {
      await admin
        .from("ai_runs")
        .update({
          status: "invalid_output",
          model: response.model,
          error_code: "schema_validation_failed",
          completed_at: new Date().toISOString(),
        })
        .eq("id", runId);
    }
    return {
      status: "invalid_output",
      message: "The AI response did not match the required format and was discarded.",
    };
  }

  if (admin && runId) {
    await admin
      .from("ai_runs")
      .update({
        status: "succeeded",
        model: response.model,
        output_json: parsed.data,
        input_tokens: response.inputTokens ?? null,
        output_tokens: response.outputTokens ?? null,
        completed_at: new Date().toISOString(),
      })
      .eq("id", runId);
  }

  return { status: "ok", runId, data: parsed.data, reused: false };
}

function safeAdminClient() {
  try {
    return createAdminSupabaseClient();
  } catch {
    return null;
  }
}
