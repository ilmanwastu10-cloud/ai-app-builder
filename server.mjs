import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { startTelegramBot } from "./telegram-bot.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const publicRoot = join(root, "public");
const port = Number(process.env.PORT || 3000);
const providers = {
  openai: {
    url: "https://api.openai.com/v1/chat/completions",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    body: (model, prompt, language, target) => ({
      model,
      messages: [
        { role: "system", content: systemPrompt(language, target) },
        { role: "user", content: prompt },
      ],
    }),
    result: (data) => data.choices?.[0]?.message?.content,
  },
  deepseek: {
    url: "https://api.deepseek.com/chat/completions",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    body: (model, prompt, language, target) => ({
      model,
      messages: [
        { role: "system", content: systemPrompt(language, target) },
        { role: "user", content: prompt },
      ],
    }),
    result: (data) => data.choices?.[0]?.message?.content,
  },
  anthropic: {
    url: "https://api.anthropic.com/v1/messages",
    headers: (key) => ({
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
    }),
    body: (model, prompt, language, target) => ({
      model,
      max_tokens: 8192,
      system: systemPrompt(language, target),
      messages: [{ role: "user", content: prompt }],
    }),
    result: (data) => data.content?.map((part) => part.text || "").join(""),
  },
  gemini: {
    url: (model, key) =>
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,
    headers: () => ({}),
    body: (model, prompt, language, target) => ({
      systemInstruction: { parts: [{ text: systemPrompt(language, target) }] },
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 8192 },
    }),
    result: (data) =>
      data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join(""),
  },
};

const projectTargets = new Set(["auto", "python", "linux", "python-linux"]);
const defaultModels = {
  openai: "gpt-4o-mini",
  anthropic: "claude-3-5-haiku-latest",
  gemini: "gemini-2.0-flash",
  deepseek: "deepseek-chat",
};

function systemPrompt(language, target) {
  const responseLanguage = language === "id" ? "Indonesian" : "English";
  const targets = {
    auto: "Choose the best-fit language and runtime from the user's requirements.",
    python: "Build a Python project. Prefer a src/<package>/ layout for multi-module projects, pyproject.toml for metadata and dependencies, pytest for focused tests, and a .env.example only when configuration is needed. Include Linux virtual-environment setup and run/test commands.",
    linux: "Build for Linux. For shell work, use Bash with a shebang unless POSIX portability is explicitly requested. State supported distributions and required system packages; include safe install, run, and test commands. Never use destructive defaults or hide privilege requirements.",
    "python-linux": "Build a Python project intended to run on Linux. Use a sensible src/<package>/ layout, pyproject.toml, pytest, and a .env.example only when needed. Include venv-based Linux setup, run, and test commands, plus any required system packages and supported distributions.",
  };
  return `You are a senior software architect and engineer who produces reliable, maintainable applications, bots, Python projects, and Linux tools. Respond in ${responseLanguage}. Target: ${targets[target] || targets.auto}

Structure and implementation requirements:
- First summarize the requirements and any necessary assumptions, then show a concise directory tree and explain each module's responsibility.
- Choose the simplest conventional architecture that fits the requested scope. Keep concerns separated, use clear names, and avoid needless abstraction, duplicate code, placeholder files, and monolithic source files.
- Provide complete, runnable source for every file in the tree. Label every fenced code block with its exact relative file path. Keep imports, interfaces, configuration, and filenames consistent across files; never omit code with ellipses or "implement later".
- Include dependency/configuration manifests, a minimal useful test suite, and concise setup, run, and test commands appropriate to the target OS. Do not invent unsupported APIs or claim tests were run.
- Follow ecosystem conventions, validate external input, handle errors explicitly, and use safe defaults. For Linux commands, call out assumptions and permissions; do not include destructive commands without a clear warning and safer alternative.
- Keep secrets out of source; use placeholders and an example environment file only if required.
Do not claim to execute, verify, or deploy code.`;
}

function sendJson(response, status, data) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  let raw = "";
  for await (const chunk of request) {
    raw += chunk;
    if (raw.length > 100_000) {
      throw Object.assign(new Error("Request is too large"), { status: 413 });
    }
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw Object.assign(new Error("Invalid JSON body"), { status: 400 });
  }
}

async function handleGenerate(request, response) {
  let input;
  try {
    input = await readJson(request);
  } catch (error) {
    sendJson(response, error.status || 400, { error: error.message });
    return;
  }

  const { provider, model, apiKey, prompt, language, target = "auto" } = input;
  const adapter = providers[provider];
  if (!adapter || typeof apiKey !== "string" || !apiKey.trim()) {
    sendJson(response, 400, { error: "Choose a provider and enter an API key." });
    return;
  }
  if (typeof model !== "string" || model.length > 120 || !model.trim()) {
    sendJson(response, 400, { error: "Enter a valid model name." });
    return;
  }
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 20_000) {
    sendJson(response, 400, { error: "Prompt must contain 1–20,000 characters." });
    return;
  }
  if (!projectTargets.has(target)) {
    sendJson(response, 400, { error: "Choose a supported project target." });
    return;
  }

  try {
    const url = provider === "gemini" ? adapter.url(model, apiKey) : adapter.url;
    const result = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...adapter.headers(apiKey),
      },
      body: JSON.stringify(adapter.body(model, prompt, language, target)),
      signal: AbortSignal.timeout(120_000),
    });
    const data = await result.json().catch(() => ({}));
    if (!result.ok) {
      const message =
        data.error?.message ||
        data.message ||
        `Provider request failed (${result.status}).`;
      sendJson(response, 502, { error: message });
      return;
    }
    const output = adapter.result(data);
    if (typeof output !== "string" || !output.trim()) {
      sendJson(response, 502, { error: "Provider returned no generated text." });
      return;
    }
    sendJson(response, 200, { output });
  } catch (error) {
    sendJson(response, 502, {
      error:
        error.name === "TimeoutError"
          ? "The provider request timed out. Please try again."
          : "Could not reach the provider. Check your connection and API settings.",
    });
  }
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

const server = createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1");
  if (request.method === "POST" && url.pathname === "/api/generate") {
    await handleGenerate(request, response);
    return;
  }
  if (request.method !== "GET") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  const relativePath = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
  const filePath = normalize(join(publicRoot, relativePath));
  if (!filePath.startsWith(`${publicRoot}/`)) {
    sendJson(response, 404, { error: "Not found." });
    return;
  }
  try {
    const content = await readFile(filePath);
    response.writeHead(200, {
      "content-type": contentTypes[extname(filePath)] || "application/octet-stream",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'self'; connect-src 'self'; style-src 'self'; script-src 'self';",
    });
    response.end(content);
  } catch {
    sendJson(response, 404, { error: "Not found." });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`AI App Builder available at http://127.0.0.1:${port}`);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return;

  const provider = process.env.AI_PROVIDER || "openai";
  if (!Object.hasOwn(providers, provider)) {
    console.error("Telegram bot not started: AI_PROVIDER must be openai, anthropic, gemini, or deepseek.");
    return;
  }
  const allowedUserIds = (process.env.TELEGRAM_ALLOWED_USER_IDS || "")
    .split(",")
    .map((id) => id.trim())
    .filter((id) => /^\d+$/.test(id));
  if (!allowedUserIds.length) {
    console.warn("Telegram bot is starting with AI access disabled for everyone. Send /id, add that ID to TELEGRAM_ALLOWED_USER_IDS, and restart.");
  }
  startTelegramBot({
    token,
    provider,
    model: process.env.AI_MODEL || defaultModels[provider],
    apiKey: process.env.AI_API_KEY || "",
    allowedUserIds,
    port,
  });
  console.log(`Telegram polling enabled (${provider}; ${allowedUserIds.length} allowed user(s)).`);
});
