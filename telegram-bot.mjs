const targets = new Set(["auto", "python", "linux", "python-linux"]);
const languages = new Set(["id", "en"]);
const messageLimit = 3900;

const messages = {
  id: {
    welcome: "Halo! Kirim deskripsi aplikasi atau bot yang ingin dibuat. Saya dapat membantu membuat proyek Python dan Linux juga.\n\nPerintah:\n/target auto|python|linux|python-linux — pilih target\n/lang id|en — pilih bahasa output\n/status — lihat konfigurasi\n/id — tampilkan ID Telegram Anda\n/help — bantuan",
    help: "Kirim prompt sebagai pesan teks untuk membuat proyek. Gunakan /target python atau /target python-linux untuk kode Python; /target linux untuk tool Linux. Gunakan /lang id|en untuk bahasa jawaban.",
    id: (userId) => `ID Telegram Anda: ${userId}\nTambahkan angka ini ke TELEGRAM_ALLOWED_USER_IDS pada file .env, lalu mulai ulang bot.`,
    privateOnly: "Silakan gunakan bot ini melalui chat pribadi.",
    unauthorized: "Akses belum diizinkan. Kirim /id untuk melihat ID Telegram Anda dan minta pemilik bot menambahkannya ke daftar akses.",
    target: (target) => `Target proyek disetel ke: ${target}`,
    targetHelp: "Pilih target dengan /target auto, /target python, /target linux, atau /target python-linux.",
    language: (language) => `Bahasa output disetel ke: ${language === "id" ? "Indonesia" : "English"}`,
    languageHelp: "Pilih bahasa dengan /lang id atau /lang en.",
    status: (provider, model, target, language) => `Provider: ${provider}\nModel: ${model}\nTarget: ${target}\nBahasa: ${language === "id" ? "Indonesia" : "English"}`,
    missingKey: "Bot belum dikonfigurasi untuk AI. Pemilik perlu mengatur AI_API_KEY di .env.",
    working: "Sedang menyusun proyek. Untuk hasil besar, mohon tunggu sebentar…",
    failure: "Maaf, permintaan gagal. Periksa konfigurasi provider/koneksi server, lalu coba lagi.",
  },
  en: {
    welcome: "Hello! Send a description of the app or bot you want to build. I can generate Python and Linux projects too.\n\nCommands:\n/target auto|python|linux|python-linux — choose target\n/lang id|en — choose output language\n/status — view configuration\n/id — show your Telegram ID\n/help — help",
    help: "Send a text prompt to generate a project. Use /target python or /target python-linux for Python code; /target linux for Linux tools. Use /lang id|en to choose the response language.",
    id: (userId) => `Your Telegram ID: ${userId}\nAdd this number to TELEGRAM_ALLOWED_USER_IDS in .env, then restart the bot.`,
    privateOnly: "Please use this bot in a private chat.",
    unauthorized: "Access is not enabled. Send /id to see your Telegram ID and ask the bot owner to add it to the allowlist.",
    target: (target) => `Project target set to: ${target}`,
    targetHelp: "Choose a target with /target auto, /target python, /target linux, or /target python-linux.",
    language: (language) => `Output language set to: ${language === "id" ? "Indonesian" : "English"}`,
    languageHelp: "Choose a language with /lang id or /lang en.",
    status: (provider, model, target, language) => `Provider: ${provider}\nModel: ${model}\nTarget: ${target}\nLanguage: ${language === "id" ? "Indonesian" : "English"}`,
    missingKey: "AI generation is not configured. The bot owner needs to set AI_API_KEY in .env.",
    working: "Planning your project now. Larger responses may take a little while…",
    failure: "Sorry, the request failed. Check the provider configuration/server connection and try again.",
  },
};

function splitMessage(text) {
  const chunks = [];
  let chunk = "";
  for (const character of text) {
    if (chunk.length + character.length > messageLimit) {
      chunks.push(chunk);
      chunk = "";
    }
    chunk += character;
  }
  if (chunk) chunks.push(chunk);
  return chunks;
}

async function telegramRequest(config, method, payload, timeout = 15_000) {
  const response = await config.fetchImpl(
    `https://api.telegram.org/bot${config.token}/${method}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeout),
    },
  );
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.ok) {
    throw new Error(`Telegram ${method} request failed (${response.status}).`);
  }
  return data.result;
}

async function sendText(config, chatId, text) {
  for (const chunk of splitMessage(text)) {
    await telegramRequest(config, "sendMessage", { chat_id: chatId, text: chunk });
  }
}

function commandOf(text) {
  const match = text.match(/^\/([a-z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  return match ? { name: match[1].toLowerCase(), argument: (match[2] || "").trim().toLowerCase() } : null;
}

export async function handleTelegramUpdate(update, config, state) {
  const message = update.message;
  if (!message?.text || !message.from || !message.chat) return;
  const { chat, from, text } = message;
  if (chat.type !== "private") {
    await sendText(config, chat.id, messages.id.privateOnly);
    return;
  }

  const command = commandOf(text);
  if (command?.name === "id") {
    await sendText(config, chat.id, messages.id.id(from.id));
    return;
  }
  if (!config.allowedUserIds.has(String(from.id))) {
    await sendText(config, chat.id, messages.id.unauthorized);
    return;
  }

  const preference = state.preferences.get(String(from.id)) || { target: "auto", language: "id" };
  if (command) {
    if (command.name === "start" || command.name === "help") {
      await sendText(config, chat.id, messages[preference.language].welcome);
    } else if (command.name === "target") {
      if (!targets.has(command.argument)) {
        await sendText(config, chat.id, messages[preference.language].targetHelp);
        return;
      }
      preference.target = command.argument;
      state.preferences.set(String(from.id), preference);
      await sendText(config, chat.id, messages[preference.language].target(preference.target));
    } else if (command.name === "lang") {
      if (!languages.has(command.argument)) {
        await sendText(config, chat.id, messages[preference.language].languageHelp);
        return;
      }
      preference.language = command.argument;
      state.preferences.set(String(from.id), preference);
      await sendText(config, chat.id, messages[preference.language].language(preference.language));
    } else if (command.name === "status") {
      await sendText(
        config,
        chat.id,
        messages[preference.language].status(
          config.provider,
          config.model,
          preference.target,
          preference.language,
        ),
      );
    } else {
      await sendText(config, chat.id, messages[preference.language].help);
    }
    return;
  }

  const language = preference.language;
  if (!config.apiKey) {
    await sendText(config, chat.id, messages[language].missingKey);
    return;
  }

  try {
    await telegramRequest(config, "sendChatAction", { chat_id: chat.id, action: "typing" });
    const response = await config.fetchImpl(`http://127.0.0.1:${config.port}/api/generate`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        provider: config.provider,
        model: config.model,
        apiKey: config.apiKey,
        prompt: text,
        language,
        target: preference.target,
      }),
      signal: AbortSignal.timeout(125_000),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || typeof result.output !== "string") {
      throw new Error("AI generation request failed.");
    }
    await sendText(config, chat.id, result.output);
  } catch (error) {
    console.error("Telegram prompt failed:", error.message);
    await sendText(config, chat.id, messages[language].failure);
  }
}

export function startTelegramBot(options) {
  const config = {
    ...options,
    fetchImpl: options.fetchImpl || fetch,
    allowedUserIds: new Set(options.allowedUserIds || []),
  };
  const state = { preferences: new Map() };
  let offset = 0;
  let stopped = false;
  const queues = new Map();

  function enqueue(update) {
    const userId = String(update.message?.from?.id || update.update_id);
    const previous = queues.get(userId) || Promise.resolve();
    const next = previous
      .then(() => handleTelegramUpdate(update, config, state))
      .catch((error) => console.error("Telegram update failed:", error.message))
      .finally(() => {
        if (queues.get(userId) === next) queues.delete(userId);
      });
    queues.set(userId, next);
  }

  async function poll() {
    while (!stopped) {
      try {
        const updates = await telegramRequest(
          config,
          "getUpdates",
          { offset, timeout: 50, allowed_updates: ["message"] },
          65_000,
        );
        for (const update of updates) {
          offset = Math.max(offset, update.update_id + 1);
          enqueue(update);
        }
      } catch (error) {
        if (stopped) break;
        console.error("Telegram polling failed; retrying shortly:", error.message);
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  }

  void poll();
  return () => {
    stopped = true;
  };
}
