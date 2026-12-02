// A speech-to-text server (cloud or self-hosted): OpenAI's `POST /v1/audio/transcriptions`, which OpenRouter, 9router,
// OpenAI, Groq and faster-whisper-server all take. Pure, tested by src/sttCloud.test.ts.

export type SttServer = { baseURL: string; model: string };
export const STT_SERVER: SttServer = { baseURL: "https://openrouter.ai/api/v1", model: "openai/whisper-1" };

/** The endpoint, whether the address is the server, its `/v1`, or the whole endpoint pasted in. */
export function transcriptionUrl(baseURL: string): string {
  const base = baseURL.trim().replace(/\/+$/, "").replace(/\/audio\/transcriptions$/, "").replace(/\/v1$/, "");
  return `${base}/v1/audio/transcriptions`;
}

/** The multipart body: the take as a WAV file, the model and the course language (ISO 639-1) so it is not guessed. */
export function transcriptionForm(c: SttServer, wav: Uint8Array, lang: string): FormData {
  const f = new FormData();
  f.append("file", new Blob([wav as BlobPart], { type: "audio/wav" }), "speech.wav");
  f.append("model", c.model.trim());
  f.append("language", lang.slice(0, 2).toLowerCase());
  f.append("response_format", "json");
  return f;
}

/** `{ text }` from the reply; anything else is nothing heard. */
export const transcriptText = (reply: unknown): string =>
  typeof (reply as { text?: unknown })?.text === "string" ? (reply as { text: string }).text.trim() : "";
