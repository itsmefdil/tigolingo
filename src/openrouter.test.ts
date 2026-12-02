import { test } from "node:test";
import assert from "node:assert/strict";
import { isOpenRouter } from "./openrouter.ts";

test("isOpenRouter: OpenRouter's API address in any form, nothing else", () => {
  for (const u of ["https://openrouter.ai/api/v1", "https://openrouter.ai/api/v1/", " https://OpenRouter.ai/api ", "https://eu.openrouter.ai/api/v1"]) assert.equal(isOpenRouter(u), true, u);
  for (const u of ["https://api.openai.com/v1", "https://openrouter.ai.evil.com/v1", "https://notopenrouter.ai/v1", "", "openrouter.ai"]) assert.equal(isOpenRouter(u), false, u);
});
