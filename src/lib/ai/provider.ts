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
const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-3-flash-preview,gemini-3.5-flash-lite")
  .split(",").map((m) => m.trim()).filter(Boolean);

async function callGemini(system: string, prompt: string, temperature: number): Promise<string> {
  let last: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return await callGeminiModel(model, system, prompt, temperature);
    } catch (err) {
      last = err;
      if (!(err instanceof AIError) || !/Gemini (404|429|5\d\d|timeout)/.test(err.message)) throw err;
    }
  }
  throw last;
}

const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS ?? 30_000);
// Marking needs some reasoning but not long deliberation; "low" keeps responses fast.
const GEMINI_THINKING = process.env.GEMINI_THINKING ?? "low";

async function callGeminiModel(
  model: string, system: string, prompt: string, temperature: number, withThinking = true,
): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AIError("GEMINI_API_KEY is not set");
  const generationConfig: Record<string, unknown> = { temperature, responseMimeType: "application/json" };
  if (withThinking && GEMINI_THINKING !== "off") generationConfig.thinkingConfig = { thinkingLevel: GEMINI_THINKING };

  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), GEMINI_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig,
      }),
    });
  } catch (err) {
    console.log(`[ai] ${model} failed after ${Date.now() - started}ms: ${(err as Error).name}`);
    throw new AIError(`Gemini timeout after ${GEMINI_TIMEOUT_MS}ms (${model})`);
  } finally {
    clearTimeout(timer);
  }
  console.log(`[ai] ${model} ${res.status} in ${Date.now() - started}ms`);
  if (!res.ok) {
    const body = (await res.text()).slice(0, 400);
    // Older models reject the thinking setting; retry once without it.
    if (res.status === 400 && withThinking && /thinking/i.test(body)) {
      return callGeminiModel(model, system, prompt, temperature, false);
    }
    throw new AIError(`Gemini ${res.status}: ${body}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.filter((p: { thought?: boolean }) => !p.thought)
    .map((p: { text?: string }) => p.text ?? "")
    .join("");
  if (!text) throw new AIError(`Gemini returned no text (finish: ${data?.candidates?.[0]?.finishReason ?? "unknown"})`);
  return text;
}

/** Tiny round-trip used by /api/health to check the key, model and latency. */
export async function ping(model?: string): Promise<{ provider: ProviderName; ms: number; reply: string }> {
  const started = Date.now();
  const provider = activeProvider();
  const reply =
    provider === "gemini"
      ? model
        ? await callGeminiModel(model, "Reply with JSON only.", 'Return {"ok": true}', 0)
        : await callGemini("Reply with JSON only.", 'Return {"ok": true}', 0)
      : provider === "anthropic"
        ? await callAnthropic("Reply with JSON only.", 'Return {"ok": true}', 0)
        : '{"ok":"mock"}';
  return { provider, ms: Date.now() - started, reply: reply.slice(0, 80) };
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
