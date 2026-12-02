// Pure, tested by src/openrouter.test.ts.

/** An OpenRouter address. Setting it up as "OpenAI" with OpenRouter's base URL used to skip what the OpenRouter provider
 *  does: thinking stayed on (a deepseek-v4-flash tutor turn wrote 150–1260 tokens for 1–2 sentences) and the OpenAI
 *  client may use the Responses API. Such a config is now treated as OpenRouter. */
export function isOpenRouter(baseURL: string): boolean {
  try { return /(^|\.)openrouter\.ai$/i.test(new URL(baseURL.trim()).hostname); } catch { return false; }
}
