import { test } from "node:test";
import assert from "node:assert/strict";
import { elevenRequest, ELEVEN_VOICES, localRequest, localVoiceFor, LOCAL_TTS, pcm16, pcmRate, supportedFormat } from "./ttsCloud.ts";

test("ElevenLabs request: voice in the path, key header, turbo model with the language", () => {
  const r = elevenRequest("k123", ELEVEN_VOICES.f, "Hola", "es-ES");
  assert.equal(r.url, "https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM");
  assert.deepEqual(r.headers, { "xi-api-key": "k123", "Content-Type": "application/json" });
  assert.deepEqual(JSON.parse(r.body), { text: "Hola", model_id: "eleven_turbo_v2_5", language_code: "es" });
});

test("local speech server: /v1/audio/speech once, whether or not the address ends in /v1", () => {
  for (const baseURL of ["http://localhost:8880", "http://localhost:8880/", "http://localhost:8880/v1/", "http://localhost:8880/v1/audio/speech", "http://localhost:8880/v1/audio/speech/"]) {
    assert.equal(localRequest({ ...LOCAL_TTS, baseURL }, "Hi").url, "http://localhost:8880/v1/audio/speech");
  }
  const r = localRequest(LOCAL_TTS, "Hi");
  assert.equal(r.headers.Authorization, "Bearer local");
  assert.deepEqual(JSON.parse(r.body), { model: "kokoro", voice: "af_heart", input: "Hi", response_format: "mp3" });
});

test("self-hosted server or router (e.g. 9router): the learner's API key as the bearer token, the dummy when blank", () => {
  assert.equal(localRequest(LOCAL_TTS, "Hi", 1, "sk-123").headers.Authorization, "Bearer sk-123");
  assert.equal(localRequest(LOCAL_TTS, "Hi", 1, "  ").headers.Authorization, "Bearer local");
  assert.equal(localRequest(LOCAL_TTS, "Hi", 1, null).headers.Authorization, "Bearer local");
});

test("blank voice: left out of the body (router models with one voice, e.g. 9router's google-tts/en)", () => {
  const body = JSON.parse(localRequest({ baseURL: "http://localhost:20128/v1/audio/speech", model: "google-tts/en", voice: " " }, "Hi").body);
  assert.deepEqual(body, { model: "google-tts/en", input: "Hi", response_format: "mp3" });
});

test("speed: sent only when not 1; ElevenLabs gets it clamped to 0.7–1.2", () => {
  assert.equal(JSON.parse(localRequest(LOCAL_TTS, "Hi", 0.8).body).speed, 0.8);
  assert.equal("speed" in JSON.parse(localRequest(LOCAL_TTS, "Hi", 1).body), false);
  assert.deepEqual(JSON.parse(elevenRequest("k", "v", "Hola", "es", 0.5).body).voice_settings, { speed: 0.7 });
  assert.equal("voice_settings" in JSON.parse(elevenRequest("k", "v", "Hola", "es").body), false);
});

test("audio format: MP3 by default; a server that only makes PCM gets asked for PCM, and the reply is marked raw", () => {
  assert.equal(JSON.parse(localRequest(LOCAL_TTS, "Hi").body).response_format, "mp3");
  assert.equal(localRequest(LOCAL_TTS, "Hi").pcm, undefined);
  const r = localRequest({ ...LOCAL_TTS, format: "pcm" }, "Hi");
  assert.equal(JSON.parse(r.body).response_format, "pcm");
  assert.equal(r.pcm, true);
  assert.equal(localRequest({ ...LOCAL_TTS, format: "wav" }, "Hi").pcm, undefined); // a WAV file decodes like MP3
});

test("supportedFormat: reads OpenRouter's refusal, prefers MP3 > WAV > PCM, ignores other errors", () => {
  const openrouter = `400 {"error":{"message":"response_format \\"mp3\\" is not supported by this provider. Supported: pcm.","code":400}}`;
  assert.equal(supportedFormat(openrouter), "pcm");
  assert.equal(supportedFormat("400 response_format not supported. Supported: pcm, wav"), "wav");
  assert.equal(supportedFormat("400 response_format pcm not supported. Supported: pcm", "pcm"), null); // nothing new to try
  assert.equal(supportedFormat("401 Invalid API key"), null);
  assert.equal(supportedFormat("400 voice not supported. Supported: alloy, echo"), null);
});

test("pcm16: little-endian 16-bit samples to floats; rate from Content-Type, else OpenAI's 24 kHz", () => {
  const b = new ArrayBuffer(7), v = new DataView(b);
  v.setInt16(0, 0, true); v.setInt16(2, 16384, true); v.setInt16(4, -32768, true);
  assert.deepEqual([...pcm16(b)], [0, 0.5, -1]);
  assert.equal(pcmRate("audio/pcm;rate=16000"), 16000);
  assert.equal(pcmRate("audio/pcm"), 24000);
  assert.equal(pcmRate(null), 24000);
});

test("voices by gender: voiceM for male characters when set; the main voice for female ones, lines without one, or no voiceM", () => {
  const c = { ...LOCAL_TTS, voice: "nadine", voiceM: " bram " };
  assert.equal(localVoiceFor(c, "m").voice, "bram");
  assert.equal(localVoiceFor(c, "f").voice, "nadine");
  assert.equal(localVoiceFor(c).voice, "nadine"); // lessons, stories
  assert.equal(localVoiceFor({ ...c, voiceM: "" }, "m").voice, "nadine");
  assert.equal("voiceM" in localVoiceFor(c, "m"), false); // not sent, not in the cache key
  assert.deepEqual(Object.keys(JSON.parse(localRequest(localVoiceFor(c, "m"), "Hi").body)).sort(), ["input", "model", "response_format", "voice"]);
});
