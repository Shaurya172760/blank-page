import { AsyncLocalStorage } from "node:async_hooks";
import type { ZodType, ZodTypeDef } from "zod";

// One small interface over the AI providers so the engine never cares which is used.
// AI_PROVIDER=adaption|gateway|gemini|anthropic|mock picks the first choice; if it fails, the
// other configured providers are tried in order (adaption -> gateway -> gemini -> anthropic).

export type ProviderName = "adaption" | "gateway" | "gemini" | "anthropic" | "mock";

function configured(): ProviderName[] {
  const list: ProviderName[] = [];
  if (process.env.ADAPTION_API_KEY) list.push("adaption");
  // On Vercel the gateway signs in with the project's OIDC token, so it's always available there.
  if (process.env.AI_PROVIDER === "gateway" || process.env.AI_GATEWAY_API_KEY || process.env.VERCEL) list.push("gateway");
  if (process.env.GEMINI_API_KEY) list.push("gemini");
  if (process.env.ANTHROPIC_API_KEY) list.push("anthropic");
  return list;
}

// Lets one request (the gate's side-by-side test) try a provider without changing production.
interface Override { provider: ProviderName; models?: string[]; fast?: string[]; search?: SearchProvider }
export type SearchProvider = "adaption" | "gateway";
const override = new AsyncLocalStorage<Override>();
export function withProvider<T>(p: ProviderName, fn: () => Promise<T>, models?: { main?: string[]; fast?: string[]; search?: SearchProvider }): Promise<T> {
  return override.run({ provider: p, models: models?.main, fast: models?.fast, search: models?.search }, fn);
}

/** Who runs the web search for note checks: WEB_SEARCH=adaption|gateway (default gateway). */
export function searchProvider(): SearchProvider {
  const s = override.getStore()?.search ?? process.env.WEB_SEARCH;
  return s === "adaption" && process.env.ADAPTION_API_KEY ? "adaption" : "gateway";
}

export function providerChain(): ProviderName[] {
  const forced = override.getStore()?.provider ?? (process.env.AI_PROVIDER as ProviderName | undefined);
  if (forced === "mock") return ["mock"];
  const list = configured();
  if (forced && list.includes(forced)) return [forced, ...list.filter((p) => p !== forced)];
  return list.length ? list : ["mock"];
}

/** Part of a cache key that keeps one provider's (or one test model list's) answers apart. */
export function cacheTag(): string {
  const ov = override.getStore();
  if (ov?.models || ov?.fast || ov?.search) return `t:${ov.provider}:${(ov.models ?? []).join("+")}:${(ov.fast ?? []).join("+")}:${ov.search ?? ""}:`;
  return (activeProvider() === "adaption" ? "ad:" : "") + (searchProvider() === "adaption" ? "as:" : "");
}

export function activeProvider(): ProviderName {
  return providerChain()[0];
}

export interface JsonRequest<T> {
  /** short label used for logs and for the mock provider */
  task: string;
  system: string;
  prompt: string;
  schema: ZodType<T, ZodTypeDef, unknown>;
  temperature?: number;
  /** Gateway models to try in order for this task (default: GATEWAY_MODELS). */
  models?: string[];
  /** No thinking: for quick screening calls where latency matters. */
  fast?: boolean;
  /** One image sent with the prompt (handwriting transcription). */
  image?: { mime: string; data: string };
}

interface CallOpts { temperature: number; only?: string; models?: string[]; fast?: boolean; image?: { mime: string; data: string } }

export class AIError extends Error {}

/** Models sometimes answer in snake_case ("claim_id"); accept either. */
function camelize(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(camelize);
  if (v && typeof v === "object") {
    return Object.fromEntries(
      Object.entries(v as Record<string, unknown>).map(([k, x]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), camelize(x)]),
    );
  }
  return v;
}

function stripFences(s: string): string {
  const m = s.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (m ? m[1] : s).trim();
}

// Tried in order; a retired (404) or rate-limited (429) model falls through to the next.
const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-3-flash-preview,gemini-3.5-flash-lite")
  .split(",").map((m) => m.trim()).filter(Boolean);

async function callGemini(system: string, prompt: string, o: CallOpts): Promise<string> {
  let last: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return await callGeminiModel(model, system, prompt, o.temperature, !o.fast, o.image);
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
  image?: { mime: string; data: string },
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
        contents: [{ role: "user", parts: [{ text: prompt }, ...(image ? [{ inlineData: { mimeType: image.mime, data: image.data } }] : [])] }],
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
      return callGeminiModel(model, system, prompt, temperature, false, image);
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

/** AI Gateway credit balance (USD), or null if the gateway isn't configured. */
export async function gatewayCredits(): Promise<unknown> {
  if (!providerChain().includes("gateway")) return null;
  try {
    const res = await fetch("https://ai-gateway.vercel.sh/v1/credits", {
      headers: { authorization: `Bearer ${await gatewayToken()}` },
    });
    return res.ok ? await res.json() : { error: res.status };
  } catch (err) {
    return { error: (err as Error).message };
  }
}

/** Tiny round-trip used by /api/health to check the key, model and latency. */
export async function ping(model?: string): Promise<{ provider: ProviderName; ms: number; reply: string }> {
  const started = Date.now();
  const provider = model?.startsWith("adaption:") ? "adaption" : model?.includes("/") ? "gateway" : model ? "gemini" : activeProvider();
  const reply =
    provider === "adaption"
      ? await callAdaption("Reply with JSON only.", 'Return {"ok": true}', { temperature: 0, only: model?.replace(/^adaption:/, "") || undefined })
      : provider === "gateway"
      ? await callGateway("Reply with JSON only.", 'Return {"ok": true}', { temperature: 0, only: model })
      : provider === "gemini"
      ? model
        ? await callGeminiModel(model, "Reply with JSON only.", 'Return {"ok": true}', 0)
        : await callGemini("Reply with JSON only.", 'Return {"ok": true}', { temperature: 0 })
      : provider === "anthropic"
        ? await callAnthropic("Reply with JSON only.", 'Return {"ok": true}', { temperature: 0 })
        : '{"ok":"mock"}';
  return { provider, ms: Date.now() - started, reply: reply.slice(0, 80) };
}

async function callAnthropic(system: string, prompt: string, o: CallOpts): Promise<string> {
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
      temperature: o.temperature,
      system: system + "\nRespond with a single JSON object and nothing else.",
      messages: [{ role: "user", content: o.image
        ? [{ type: "image", source: { type: "base64", media_type: o.image.mime, data: o.image.data } }, { type: "text", text: prompt }]
        : prompt }],
    }),
  });
  if (!res.ok) throw new AIError(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data?.content?.map((b: { text?: string }) => b.text ?? "").join("");
  if (!text) throw new AIError("Anthropic returned no text");
  return text;
}

// Vercel AI Gateway (OpenAI-compatible). On Vercel it authenticates with the project's OIDC
// token, so no key is needed; locally it uses AI_GATEWAY_API_KEY.
const GATEWAY_MODELS = (process.env.GATEWAY_MODELS || "google/gemini-2.5-flash,google/gemini-2.5-flash-lite")
  .split(",").map((m) => m.trim()).filter(Boolean);

async function gatewayToken(): Promise<string> {
  if (process.env.AI_GATEWAY_API_KEY) return process.env.AI_GATEWAY_API_KEY;
  const { getVercelOidcToken } = await import("@vercel/oidc");
  return getVercelOidcToken();
}

async function callGateway(system: string, prompt: string, o: CallOpts): Promise<string> {
  const models = o.only ? [o.only] : o.models?.length ? o.models : GATEWAY_MODELS;
  return callOpenAICompatible("gateway", "https://ai-gateway.vercel.sh/v1/chat/completions", await gatewayToken(), models, system, prompt, o, true);
}

// Adaption Labs (OpenAI-compatible chat completions, open-weight models). Gemma 4 31B matched
// Gemini 2.5 Flash on every gate test (blurt marking, note checks, merging, fuzz) at similar or
// better speed; Qwen 3.5 397B was as accurate but took 30-40 s a call, and GLM-5.3-flash timed out. Its model names have
// no "/", so a task's gateway model list doesn't apply: quick screening calls use the fast list,
// everything else the main list. Both lists can be changed without a code change.
const ADAPTION_URL = "https://api.prod.adaptionlabs.ai/api/v1/chat/completions";
const ADAPTION_MODELS = (process.env.ADAPTION_MODELS || "gemma-4-31b-it,qwen3.8-27b").split(",").map((m) => m.trim()).filter(Boolean);
const ADAPTION_FAST = (process.env.ADAPTION_FAST_MODELS || "gemma-4-26b-a4b-it,qwen3.8-27b").split(",").map((m) => m.trim()).filter(Boolean);
// Models that can read an image (for handwriting).
const ADAPTION_VISION = (process.env.ADAPTION_VISION_MODELS || "gemma-4-31b-it,qwen3.5-397b").split(",").map((m) => m.trim()).filter(Boolean);

async function callAdaption(system: string, prompt: string, o: CallOpts): Promise<string> {
  const key = process.env.ADAPTION_API_KEY;
  if (!key) throw new AIError("ADAPTION_API_KEY is not set");
  const ov = override.getStore();
  const models = o.only ? [o.only] : o.image ? ADAPTION_VISION
    : o.fast ? (ov?.fast ?? ADAPTION_FAST) : (ov?.models ?? ADAPTION_MODELS);
  return callOpenAICompatible("adaption", ADAPTION_URL, key, models, system, prompt, o, false);
}

async function callOpenAICompatible(
  label: string, url: string, token: string, models: string[], system: string, prompt: string,
  o: CallOpts, withReasoning: boolean,
): Promise<string> {
  let last: unknown;
  for (const model of models) {
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), Number(process.env.GATEWAY_TIMEOUT_MS ?? 45_000));
    try {
      const res = await fetch(url, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({
          model,
          temperature: o.temperature,
          response_format: { type: "json_object" },
          ...(withReasoning && !o.fast ? { reasoning: { effort: "low" } } : {}),
          messages: [
            { role: "system", content: system + "\nRespond with a single JSON object and nothing else." },
            { role: "user", content: o.image
              ? [{ type: "text", text: prompt }, { type: "image_url", image_url: { url: `data:${o.image.mime};base64,${o.image.data}` } }]
              : prompt },
          ],
        }),
      });
      console.log(`[ai] ${label} ${model} ${res.status} in ${Date.now() - started}ms`);
      if (!res.ok) throw new AIError(`${label} ${res.status}: ${(await res.text()).slice(0, 300)}`);
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (!text) throw new AIError(`${label} returned no text`);
      return text;
    } catch (err) {
      last = err instanceof Error && err.name === "AbortError" ? new AIError(`${label} timeout (${model})`) : err;
      console.log(`[ai] ${label} ${model} failed: ${(err as Error).message.slice(0, 120)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw last instanceof Error ? last : new AIError(String(last));
}

type MockHandler = (req: JsonRequest<unknown>) => unknown;
let mockHandler: MockHandler | null = null;
/** Lets tests and demo mode supply canned responses. */
export function setMockHandler(fn: MockHandler | null) {
  mockHandler = fn;
}

export async function generateJSON<T>(req: JsonRequest<T>): Promise<T> {
  const chain = providerChain();
  const temperature = req.temperature ?? 0.2;
  const opts: CallOpts = { temperature, models: req.models, fast: req.fast, image: req.image };

  if (chain[0] === "mock") {
    if (mockHandler) return req.schema.parse(mockHandler(req as JsonRequest<unknown>));
    if (process.env.AI_PROVIDER === "mock" && process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_MOCK === "1") {
      const { devMock } = await import("./devmock");
      return req.schema.parse(devMock(req as JsonRequest<unknown>));
    }
    throw new AIError("No AI key set. Add GEMINI_API_KEY to .env.local (or play the demo).");
  }

  let lastErr: unknown;
  for (const provider of chain) {
    // Two tries per provider: the second covers a malformed JSON answer.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const raw =
          provider === "adaption" ? await callAdaption(req.system, req.prompt, opts)
          : provider === "gateway" ? await callGateway(req.system, req.prompt, opts)
          : provider === "gemini" ? await callGemini(req.system, req.prompt, opts)
          : await callAnthropic(req.system, req.prompt, opts);
        const parsed = req.schema.safeParse(camelize(JSON.parse(stripFences(raw))));
        if (parsed.success) return parsed.data;
        console.log(`[ai] ${provider} ${req.task}: answer didn't match the format: ${JSON.stringify(parsed.error.issues.slice(0, 3)).slice(0, 400)}`);
        throw new AIError(`The AI's answer didn't match the expected format (${req.task}).`);
      } catch (err) {
        lastErr = err;
        // Capacity problems won't clear on an immediate retry; move to the next provider.
        if (err instanceof AIError && /(429|5\d\d|timeout|no text)/.test(err.message)) break;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new AIError(String(lastErr));
}

export { gatewayToken };
