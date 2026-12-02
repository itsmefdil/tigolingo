import { test } from "node:test";
import assert from "node:assert/strict";
import { STT_SERVER, transcriptText, transcriptionForm, transcriptionUrl } from "./sttCloud.ts";

test("transcription endpoint: /v1/audio/transcriptions once, from the server, its /v1 or the whole endpoint", () => {
  for (const b of ["https://openrouter.ai/api", "https://openrouter.ai/api/v1", "https://openrouter.ai/api/v1/", "https://openrouter.ai/api/v1/audio/transcriptions"])
    assert.equal(transcriptionUrl(b), "https://openrouter.ai/api/v1/audio/transcriptions");
  assert.equal(transcriptionUrl("http://localhost:20128"), "http://localhost:20128/v1/audio/transcriptions");
});

test("transcription form: the take as speech.wav, the model, the course language and JSON back", async () => {
  const f = transcriptionForm({ ...STT_SERVER, model: " openai/whisper-1 " }, new Uint8Array([1, 2, 3]), "es-ES");
  const file = f.get("file") as File;
  assert.equal(file.name, "speech.wav");
  assert.equal(file.type, "audio/wav");
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer())], [1, 2, 3]);
  assert.equal(f.get("model"), "openai/whisper-1");
  assert.equal(f.get("language"), "es");
  assert.equal(f.get("response_format"), "json");
});

test("transcript: the reply's text, trimmed; anything else is nothing heard", () => {
  assert.equal(transcriptText({ text: " Good afternoon. ", usage: {} }), "Good afternoon.");
  assert.equal(transcriptText({}), "");
  assert.equal(transcriptText(null), "");
});
