// Server only. Asks a model to judge one sentence after a web search limited to trusted
// educational sites, and returns the raw search excerpts so code can check the model's quote.
import { generateText } from "ai";
import { gateway } from "@ai-sdk/gateway";

export const TRUSTED_DOMAINS = [
  "wikipedia.org",
  "britannica.com",
  "openstax.org",
  "khanacademy.org",
  "bbc.co.uk/bitesize",
  "libretexts.org",
  "ncert.nic.in",
  "nasa.gov",
];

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
  const unique = sources.filter((s) => !seen.has(s.url) && seen.add(s.url));
  console.log(`[check] search+judge ${model} in ${Date.now() - started}ms, ${unique.length} sources`);
  return { text: result.text, sources: unique };
}
