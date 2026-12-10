import type { ZodType } from "zod";

// One small interface over the AI providers so the engine never cares which is used.
// Choose with AI_PROVIDER=gemini|anthropic|mock; by default the first provider with a key wins.

export type ProviderName = "gemini" | "anthropic" | "mock";

export function activeProvider(): ProviderName {
  const forced = process.env.AI_PROVIDER as ProviderName | undefined;
  if (forced) return forced;
  if (process.env.GEMINI_API_KEY) return "gemini";
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  return "mock";
}

export interface JsonRequest<T> {
  /** short label used for logs and for the mock provider */
  task: string;
  system: string;
  prompt: string;
  schema: ZodType<T>;
  temperature?: number;
}

export class AIError extends Error {}

function stripFences(s: string): string {
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (m ? m[1] : s).trim();
}

// Tried in order; a retired (404) or rate-limited (429) model falls through to the next.
const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-3.5-flash,gemini-3.5-flash-lite")
  .split(",").map((m) => m.trim()).filter(Boolean);

async function callGemini(system: string, prompt: string, temperature: number): Promise<string> {
  let last: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return await callGeminiModel(model, system, prompt, temperature);
    } catch (err) {
      last = err;
      if (!(err instanceof AIError) || !/Gemini (404|429)/.test(err.message)) throw err;
    }
  }
  throw last;
}

async function callGeminiModel(model: string, system: string, prompt: string, temperature: number): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("GEMINI_API_KEY is not set");
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature, responseMimeType: "application/json" },
      }),
    },
  );
  if (!res.ok) throw new AIError(`Gemini ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new AIError("Gemini returned no text");
  return text;
}

async function callAnthropic(system: string, prompt: string, temperature: number): Promise<string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new AIError("ANTHROPIC_API_KEY is not set");
  const model = process.env.ANTHROPIC_MODEL || "claude-haiku-5-5";
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      temperature,
      system: system + "\nRespond with a single JSON object and nothing else.",
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new AIError(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data?.content?.map((b: { text?: string }) => b.text ?? "").join("");
  if (!text) throw new AIError("Anthropic returned no text");
  return text;
}

type MockHandler = (req: JsonRequest<unknown>) => unknown;
let mockHandler: MockHandler | null = null;
/** Lets tests and demo mode supply canned responses. */
export function setMockHandler(fn: MockHandler | null) {
  mockHandler = fn;
}

export async function generateJSON<T>(req: JsonRequest<T>): Promise<T> {
  const provider = activeProvider();
  const temperature = req.temperature ?? 0.2;

  if (provider === "mock") {
    if (!mockHandler) throw new AIError("No AI key set. Add GEMINI_API_KEY to .env.local (or turn on demo mode).");
    return req.schema.parse(mockHandler(req as JsonRequest<unknown>));
  }

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw =
        provider === "gemini"
          ? await callGemini(req.system, req.prompt, temperature)
          : await callAnthropic(req.system, req.prompt, temperature);
      const parsed = JSON.parse(stripFences(raw));
      return req.schema.parse(parsed);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new AIError(String(lastErr));
}
