// Byte-based TTS engines (cloud and local servers): the HTTP request for one line, nothing else. Pure, tested by src/ttsCloud.test.ts.

/** `pcm`: the reply is raw 16-bit little-endian mono samples, not an audio file the browser can decode. */
export type ByteRequest = { url: string; headers: Record<string, string>; body: string; pcm?: boolean };

// ponytail: two premade multilingual voices (Rachel, Adam); the learner can paste others in Settings.
export const ELEVEN_VOICES: Record<"f" | "m", string> = { f: "21m00Tcm4TlvDq8ikWAM", m: "pNInz6obpgDQGcFmaJgB" };

/** A local OpenAI-compatible speech server (e.g. Kokoro-FastAPI) or router (e.g. 9router); the voice name is the server's own,
 *  and may be blank for models that have one voice (9router's google-tts/<lang>). */
/** `voice` speaks for female characters and for lines without a character (lessons, stories); `voiceM`, when set, for male ones. */
export type LocalTts = { baseURL: string; model: string; voice: string; voiceM?: string; format?: AudioFormat };
/** What `/v1/audio/speech` is asked for. MP3 unless the server said it can't (some OpenRouter models only make PCM). */
export type AudioFormat = "mp3" | "wav" | "pcm";
export const LOCAL_TTS: LocalTts = { baseURL: "http://localhost:8880", model: "kokoro", voice: "af_heart" };

/** The config for one line: `voiceM` replaces `voice` for a male character when it is set. */
export function localVoiceFor(c: LocalTts, gender?: "f" | "m"): LocalTts {
  const { voiceM, ...rest } = c;
  return gender === "m" && voiceM?.trim() ? { ...rest, voice: voiceM.trim() } : rest;
}

/** `POST /v1/audio/speech`, OpenAI's shape. `key`: the learner's API key for a server or router that asks for one (e.g. 9router);
 *  without it a dummy is sent, which local servers ignore and which keeps clients that require one happy. */
export function localRequest(c: LocalTts, text: string, speed = 1, key?: string | null): ByteRequest {
  // The address may be pasted as the full endpoint (9router shows ".../v1/audio/speech"): keep only the server part.
  const base = c.baseURL.trim().replace(/\/+$/, "").replace(/\/audio\/speech$/, "").replace(/\/v1$/, "");
  return {
    url: `${base}/v1/audio/speech`,
    headers: { Authorization: `Bearer ${key?.trim() || "local"}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: c.model, ...(c.voice.trim() ? { voice: c.voice.trim() } : {}), input: text, response_format: c.format ?? "mp3", ...(speed !== 1 ? { speed } : {}) }),
    ...(c.format === "pcm" ? { pcm: true } : {}),
  };
}

/** The format to ask for instead, from a server's refusal of `tried`, e.g. OpenRouter's
 *  `response_format "mp3" is not supported by this provider. Supported: pcm.` Null when the error is about something else. */
export function supportedFormat(error: string, tried: AudioFormat = "mp3"): AudioFormat | null {
  const m = /supported(?: formats?)?\s*(?:are|:)\s*([a-z0-9_ ,|/]+)/i.exec(error); // the list, not "supported by this provider"
  if (!m || !/response_format|format/i.test(error)) return null;
  const listed = m[1].toLowerCase().split(/[^a-z0-9_]+/);
  return (["mp3", "wav", "pcm"] as const).find((f) => f !== tried && listed.includes(f)) ?? null;
}

/** OpenAI's `pcm`: 24 kHz unless the reply's Content-Type says otherwise (e.g. `audio/pcm;rate=16000`). */
export const pcmRate = (contentType: string | null) => Number(/rate=(\d+)/i.exec(contentType ?? "")?.[1]) || 24000;
/** Raw 16-bit little-endian mono samples as floats; a trailing odd byte is dropped. */
export function pcm16(bytes: ArrayBuffer): Float32Array {
  const v = new DataView(bytes), out = new Float32Array(Math.floor(bytes.byteLength / 2));
  for (let i = 0; i < out.length; i++) out[i] = v.getInt16(i * 2, true) / 32768;
  return out;
}

/** ElevenLabs Turbo v2.5 (it takes an explicit language; without one it guesses from the text). Replies with MP3.
 *  `speed` is clamped to the 0.7–1.2 ElevenLabs accepts. */
export function elevenRequest(key: string, voiceId: string, text: string, lang: string, speed = 1): ByteRequest {
  return {
    url: `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_turbo_v2_5", language_code: lang.slice(0, 2).toLowerCase(),
      ...(speed !== 1 ? { voice_settings: { speed: Math.min(1.2, Math.max(0.7, speed)) } } : {}) }),
  };
}
