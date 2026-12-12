// Server only. Asks a model to judge one sentence after a web search limited to trusted
// educational sites, and returns the raw search excerpts so code can check the model's quote.
import { generateText } from "ai";
import { gateway } from "@ai-sdk/gateway";

import { TRUSTED_DOMAINS } from "./sources";
export { TRUSTED_DOMAINS };

// Adaption's web search takes bare domains only (no paths), so BBC Bitesize is searched as bbc.co.uk.
const ADAPTION_DOMAINS = [...new Set(TRUSTED_DOMAINS.map((d) => d.split("/")[0]))];

/**
 * True when a URL is on one of the trusted sites, path included: a search filtered to bbc.co.uk
 * also returns BBC News, but only BBC Bitesize pages count.
 */
export function isTrusted(url: string): boolean {
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  return TRUSTED_DOMAINS.some((d) => {
    const [host, ...rest] = d.split("/");
    const path = rest.length ? "/" + rest.join("/") : "";
    const hostOk = u.hostname === host || u.hostname.endsWith("." + host);
    return hostOk && (!path || u.pathname === path || u.pathname.startsWith(path + "/"));
  });
}

export interface WebSource { url: string; title: string | null; text: string }

/** Pulls every search result out of the model's steps, whatever shape the SDK wraps them in. */
function collectResults(node: unknown, out: WebSource[], depth = 0) {
  if (!node || typeof node !== "object" || depth > 8) return;
  if (Array.isArray(node)) { for (const n of node) collectResults(n, out, depth + 1); return; }
  const o = node as Record<string, unknown>;
  if (typeof o.url === "string" && Array.isArray(o.excerpts)) {
    out.push({ url: o.url, title: typeof o.title === "string" ? o.title : null, text: (o.excerpts as unknown[]).filter((e) => typeof e === "string").join("\n") });
    return;
  }
  for (const v of Object.values(o)) collectResults(v, out, depth + 1);
}

export async function searchAndJudge(system: string, prompt: string, model = process.env.CHECK_MODEL || "google/gemini-2.5-flash") {
  const started = Date.now();
  const result = await generateText({
    model: gateway(model),
    system,
    prompt,
    temperature: 0,
    tools: {
      parallel_search: gateway.tools.parallelSearch({
        mode: "fast", // free on AI Gateway until 31 Jan 2027
        maxResults: 5,
        sourcePolicy: { includeDomains: TRUSTED_DOMAINS },
        excerpts: { maxCharsPerResult: 1500 },
      }),
    },
    toolChoice: "required",
    abortSignal: AbortSignal.timeout(Number(process.env.SEARCH_TIMEOUT_MS ?? 25_000)),
  });
  const sources: WebSource[] = [];
  collectResults(result.steps.map((s) => s.content), sources);
  const seen = new Set<string>();
  const unique = sources.filter((s) => isTrusted(s.url) && !seen.has(s.url) && seen.add(s.url));
  console.log(`[check] search+judge ${model} in ${Date.now() - started}ms, ${unique.length} sources`);
  return { text: result.text, sources: unique };
}

interface AdaptionResult { url?: string; title?: string; highlights?: unknown }

/**
 * The same job on Adaption Labs: its Responses API runs the web search (limited to the trusted
 * domains) and the model judges. Each result's highlights (page excerpts) are kept as the source text,
 * so code can still check the model's quote against what the search returned.
 */
export async function searchAndJudgeAdaption(system: string, prompt: string, model = process.env.ADAPTION_SEARCH_MODEL || "gemma-4-31b-it") {
  const started = Date.now();
  const res = await fetch("https://api.prod.adaptionlabs.ai/api/v1/responses", {
    method: "POST",
    signal: AbortSignal.timeout(Number(process.env.SEARCH_TIMEOUT_MS ?? 25_000)),
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.ADAPTION_API_KEY}` },
    body: JSON.stringify({
      model,
      instructions: system,
      input: prompt,
      temperature: 0,
      tools: [{ type: "web_search", filters: { allowed_domains: ADAPTION_DOMAINS }, search_context_size: "medium" }],
    }),
  });
  if (!res.ok) throw new Error(`Adaption search ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const sources: WebSource[] = [];
  for (const item of (data?.output ?? []) as { type?: string; results?: AdaptionResult[] }[]) {
    if (item.type !== "web_search_call") continue;
    for (const r of item.results ?? []) {
      if (!r.url) continue;
      const hl = Array.isArray(r.highlights) ? r.highlights.filter((h): h is string => typeof h === "string") : typeof r.highlights === "string" ? [r.highlights] : [];
      // Only the highlights are page text; "summary" is written by Adaption's model, so a quote
      // matched against it would prove nothing.
      const text = hl.join("\n");
      if (text) sources.push({ url: r.url, title: r.title ?? null, text });
    }
  }
  const text = typeof data?.output_text === "string" ? data.output_text
    : ((data?.output ?? []) as { type?: string; content?: { text?: string }[] }[])
        .filter((o) => o.type === "message").flatMap((o) => o.content ?? []).map((c) => c.text ?? "").join("");
  const seen = new Set<string>();
  const unique = sources.filter((s) => isTrusted(s.url) && !seen.has(s.url) && seen.add(s.url));
  console.log(`[check] adaption search+judge ${model} in ${Date.now() - started}ms, ${unique.length} sources`);
  return { text, sources: unique, raw: data };
}
