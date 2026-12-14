import assert from "node:assert/strict";
import test from "node:test";
import { handleTelegramUpdate } from "../telegram-bot.mjs";

function createHarness({ allowed = ["123"], output = "generated code" } = {}) {
  const calls = [];
  const config = {
    token: "test-token",
    allowedUserIds: new Set(allowed),
    provider: "openai",
    model: "test-model",
    apiKey: "test-key",
    port: 3000,
    fetchImpl: async (url, options) => {
      const body = JSON.parse(options.body);
      calls.push({ url: String(url), body });
      if (String(url).startsWith("http://127.0.0.1:")) {
        return Response.json({ output });
      }
      return Response.json({ ok: true, result: true });
    },
  };
  const state = { preferences: new Map() };
  const update = (text, userId = 123) => ({
    message: {
      text,
      from: { id: userId },
      chat: { id: userId, type: "private" },
    },
  });
  return { calls, config, state, update };
}

test("unauthorized users can identify themselves but cannot generate code", async () => {
  const harness = createHarness();
  await handleTelegramUpdate(harness.update("/id", 456), harness.config, harness.state);
  await handleTelegramUpdate(harness.update("make me an app", 456), harness.config, harness.state);

  assert.equal(harness.calls.some((call) => call.url.includes("/api/generate")), false);
  assert.equal(harness.calls[0].body.text.includes("456"), true);
  assert.match(harness.calls[1].body.text, /Akses belum diizinkan/);
});

test("target and language commands are applied to prompts and long outputs are chunked", async () => {
  const harness = createHarness({ output: "x".repeat(8500) });
  await handleTelegramUpdate(harness.update("/target python-linux"), harness.config, harness.state);
  await handleTelegramUpdate(harness.update("/lang en"), harness.config, harness.state);
  await handleTelegramUpdate(harness.update("build a CLI tool"), harness.config, harness.state);

  const generation = harness.calls.find((call) => call.url.includes("/api/generate"));
  assert.equal(generation.body.target, "python-linux");
  assert.equal(generation.body.language, "en");
  const sentMessages = harness.calls.filter((call) => call.url.includes("sendMessage"));
  assert.ok(sentMessages.length > 3);
  assert.ok(sentMessages.every((call) => call.body.text.length <= 3900));
});

test("non-private chats cannot invoke project generation", async () => {
  const harness = createHarness();
  const update = harness.update("make me an app");
  update.message.chat.type = "group";
  await handleTelegramUpdate(update, harness.config, harness.state);

  assert.equal(harness.calls.some((call) => call.url.includes("/api/generate")), false);
  assert.match(harness.calls[0].body.text, /chat pribadi/);
});
