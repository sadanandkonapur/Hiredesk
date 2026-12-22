import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { OpenAiCompatibleProvider } from "@/services/ai/provider";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("AI provider Gemini requests", () => {
  it("calls the native Gemini endpoint with the key in x-goog-api-key", async () => {
    process.env.LLM_API_KEY = "AQ.test-key";
    process.env.LLM_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
    process.env.LLM_MODEL = "gemini-2.5-flash";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          modelVersion: "gemini-3.5-flash-lite",
          candidates: [
            {
              content: {
                parts: [
                  { text: "internal", thought: true },
                  { text: '{"steps":[]}' },
                ],
              },
            },
          ],
          usageMetadata: { promptTokenCount: 4, candidatesTokenCount: 3 },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const jsonSchema = {
      type: "object",
      properties: { steps: { type: "array" } },
      required: ["steps"],
    };
    const result = await new OpenAiCompatibleProvider().completeJson({
      system: "Return JSON.",
      user: "python",
      jsonSchema,
    });

    expect(result).toMatchObject({ kind: "ok", rawText: '{"steps":[]}' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
    );
    expect(url).not.toContain("AQ.test-key");
    const headers = init.headers as Record<string, string>;
    expect(headers["x-goog-api-key"]).toBe("AQ.test-key");
    expect(headers.Authorization).toBeUndefined();
    const body = JSON.parse(String(init.body)) as {
      generationConfig: Record<string, unknown>;
    };
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig).not.toHaveProperty("temperature");
    expect(body.generationConfig).toMatchObject({ responseJsonSchema: jsonSchema });
  });

  it("keeps bearer authentication for the OpenAI endpoint", async () => {
    process.env.LLM_API_KEY = "sk-test";
    delete process.env.LLM_API_BASE_URL;
    delete process.env.LLM_MODEL;

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await new OpenAiCompatibleProvider().completeJson({
      system: "Return JSON.",
      user: "hello",
    });

    expect(result.kind).toBe("ok");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer sk-test");
  });

  it("recognizes a Google invalid-key response returned as an array", async () => {
    process.env.LLM_API_KEY = "AQ.test-key";
    process.env.LLM_API_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
    vi.spyOn(console, "error").mockImplementation(() => {});

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify([
            {
              error: {
                code: 400,
                message: "API key not valid. Please pass a valid API key.",
                status: "INVALID_ARGUMENT",
              },
            },
          ]),
          { status: 400 },
        ),
      ),
    );

    const result = await new OpenAiCompatibleProvider().completeJson({
      system: "Return JSON.",
      user: "python",
    });

    expect(result).toEqual({ kind: "error", code: "invalid_api_key" });
  });
});
