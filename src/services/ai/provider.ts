import "server-only";

export type ProviderResponse =
  | {
      kind: "ok";
      rawText: string;
      model: string;
      inputTokens?: number;
      outputTokens?: number;
    }
  | { kind: "unavailable" }
  | { kind: "error"; code: string };

export interface AiProvider {
  isConfigured(): boolean;
  completeJson(params: { system: string; user: string }): Promise<ProviderResponse>;
}

const REQUEST_TIMEOUT_MS = 25_000;
const MAX_RETRIES = 1;

export class OpenAiCompatibleProvider implements AiProvider {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly model: string;

  constructor() {
    this.apiKey = process.env.LLM_API_KEY?.trim() || undefined;
    this.baseUrl = (process.env.LLM_API_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
      /\/+$/,
      "",
    );
    this.model = process.env.LLM_MODEL?.trim() || "gpt-4o-mini";
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async completeJson(params: { system: string; user: string }): Promise<ProviderResponse> {
    if (!this.apiKey) return { kind: "unavailable" };

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
          },
          body: JSON.stringify({
            model: this.model,
            temperature: 0.2,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: params.system },
              { role: "user", content: params.user },
            ],
          }),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        if (!res.ok) {
          if (attempt < MAX_RETRIES && res.status >= 500) continue;
          let detailCode = `http_${res.status}`;
          try {
            const errBody = (await res.json()) as { error?: { code?: string; type?: string } };
            const providerCode = errBody.error?.code ?? errBody.error?.type;
            if (providerCode === "insufficient_quota" || providerCode === "credit_balance_exhausted") {
              detailCode = "insufficient_quota";
            } else if (providerCode === "invalid_api_key") {
              detailCode = "invalid_api_key";
            } else if (res.status === 429) {
              detailCode = "rate_limited";
            }
          } catch {
            // Keep the HTTP status code when the error body is not JSON.
          }
          return { kind: "error", code: detailCode };
        }

        const body = (await res.json()) as {
          model?: string;
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const content = body.choices?.[0]?.message?.content;
        if (!content) return { kind: "error", code: "empty_response" };

        return {
          kind: "ok",
          rawText: content,
          model: body.model ?? this.model,
          inputTokens: body.usage?.prompt_tokens,
          outputTokens: body.usage?.completion_tokens,
        };
      } catch (err) {
        if (attempt < MAX_RETRIES) continue;
        const name = err instanceof Error ? err.name : "network_error";
        return { kind: "error", code: name };
      }
    }

    return { kind: "error", code: "retries_exhausted" };
  }
}

export function createDefaultAiProvider(): AiProvider {
  return new OpenAiCompatibleProvider();
}
