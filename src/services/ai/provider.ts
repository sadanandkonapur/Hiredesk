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
  completeJson(params: {
    system: string;
    user: string;
    jsonSchema?: Record<string, unknown>;
  }): Promise<ProviderResponse>;
}

const REQUEST_TIMEOUT_MS = 25_000;
const MAX_RETRIES = 1;
const GEMINI_HOST = "generativelanguage.googleapis.com";

type GoogleErrorBody = {
  error?: {
    code?: string | number;
    type?: string;
    status?: string;
    message?: string;
  };
};

function isGeminiBaseUrl(baseUrl: string): boolean {
  try {
    return new URL(baseUrl).hostname === GEMINI_HOST;
  } catch {
    return false;
  }
}

function readGoogleError(body: unknown): GoogleErrorBody["error"] | undefined {
  const candidate = Array.isArray(body) ? body[0] : body;
  if (!candidate || typeof candidate !== "object") return undefined;
  return (candidate as GoogleErrorBody).error;
}

function classifyProviderError(status: number, body: unknown): string {
  const error = readGoogleError(body);
  const providerCode = typeof error?.code === "string" ? error.code : undefined;
  const message = error?.message ?? "";
  const googleStatus = error?.status ?? "";

  if (providerCode === "insufficient_quota" || providerCode === "credit_balance_exhausted") {
    return "insufficient_quota";
  }
  if (
    providerCode === "invalid_api_key" ||
    googleStatus === "UNAUTHENTICATED" ||
    /api key not valid|invalid auth key|api_key_invalid/i.test(message)
  ) {
    return "invalid_api_key";
  }
  if (status === 429 || googleStatus === "RESOURCE_EXHAUSTED") {
    return "rate_limited";
  }
  return `http_${status}`;
}

function stripJsonFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced?.[1]?.trim() || trimmed;
}

export class OpenAiCompatibleProvider implements AiProvider {
  private readonly apiKey: string | undefined;
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly useGeminiNative: boolean;

  constructor() {
    this.apiKey = process.env.LLM_API_KEY?.trim() || undefined;
    this.baseUrl = (process.env.LLM_API_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
      /\/+$/,
      "",
    );
    this.model = process.env.LLM_MODEL?.trim() || "gpt-4o-mini";
    this.useGeminiNative = isGeminiBaseUrl(this.baseUrl);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async completeJson(params: {
    system: string;
    user: string;
    jsonSchema?: Record<string, unknown>;
  }): Promise<ProviderResponse> {
    if (!this.apiKey) return { kind: "unavailable" };

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = this.useGeminiNative
          ? await this.requestGemini(params)
          : await this.requestOpenAiCompatible(params);

        if (!res.ok) {
          if (attempt < MAX_RETRIES && res.status >= 500) continue;
          let detailCode = `http_${res.status}`;
          try {
            detailCode = classifyProviderError(res.status, await res.json());
          } catch {
            // Keep the HTTP status code when the error body is not JSON.
          }
          console.error(JSON.stringify({ event: "ai.provider_request_failed", code: detailCode }));
          return { kind: "error", code: detailCode };
        }

        if (this.useGeminiNative) {
          return this.readGeminiResponse(await res.json());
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
          rawText: stripJsonFence(content),
          model: body.model ?? this.model,
          inputTokens: body.usage?.prompt_tokens,
          outputTokens: body.usage?.completion_tokens,
        };
      } catch (err) {
        if (attempt < MAX_RETRIES) continue;
        const name = err instanceof Error ? err.name : "network_error";
        console.error(JSON.stringify({ event: "ai.provider_request_failed", code: name }));
        return { kind: "error", code: name };
      }
    }

    return { kind: "error", code: "retries_exhausted" };
  }

  private requestOpenAiCompatible(params: { system: string; user: string }) {
    return fetch(`${this.baseUrl}/chat/completions`, {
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
  }

  /**
   * Google's native generateContent endpoint accepts Gemini API keys,
   * including keys that start with "AQ.", in the x-goog-api-key header.
   * The OpenAI-compatible endpoint can reject those keys when they are sent
   * as a bearer token.
   */
  private requestGemini(params: {
    system: string;
    user: string;
    jsonSchema?: Record<string, unknown>;
  }) {
    const model = this.model.replace(/^models\//, "");
    return fetch(
      `https://${GEMINI_HOST}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey ?? "",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.system }] },
          contents: [{ role: "user", parts: [{ text: params.user }] }],
          generationConfig: {
            responseMimeType: "application/json",
            ...(params.jsonSchema ? { responseJsonSchema: params.jsonSchema } : {}),
          },
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      },
    );
  }

  private readGeminiResponse(body: unknown): ProviderResponse {
    const data = body as {
      modelVersion?: string;
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string; thought?: boolean }> };
      }>;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const content = (data.candidates?.[0]?.content?.parts ?? [])
      .filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();

    if (!content) return { kind: "error", code: "empty_response" };

    return {
      kind: "ok",
      rawText: stripJsonFence(content),
      model: data.modelVersion ?? this.model,
      inputTokens: data.usageMetadata?.promptTokenCount,
      outputTokens: data.usageMetadata?.candidatesTokenCount,
    };
  }
}

export function createDefaultAiProvider(): AiProvider {
  return new OpenAiCompatibleProvider();
}
