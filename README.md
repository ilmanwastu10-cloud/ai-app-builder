# AI App Builder

A small, local-first workspace for generating application and bot source code from prompts. The interface supports Indonesian and English and can call OpenAI, Anthropic, Google Gemini, or DeepSeek.

The project target can be set to automatic, Python, Linux/shell, or Python on Linux. Generation instructions ask the model for a coherent directory tree, file-by-file complete source, conventional module boundaries, dependencies, tests, and target-appropriate setup/run/test commands. Python targets are guided toward `pyproject.toml`, `src/`, `pytest`, and Linux virtual environments; Linux targets are asked to state distribution and permission assumptions and use safe shell defaults. Output quality still depends on the selected model and should be reviewed and tested.

## Requirements

- Node.js 20+
- An API key from a supported provider

Provider free tiers, model availability, and rate limits change. This application does not promise unlimited free AI usage or unlimited cloud storage. Generated projects are saved in this browser; no cloud-storage service is configured.

## Run locally

```sh
npm start
```

Open <http://127.0.0.1:3000>. Choose a provider, enter its API key and model, then describe the app or bot you want. API keys are sent only to this local server for the selected request and are not saved. Generated output is text only; it is not run or deployed.

## Run as a Telegram bot (including Termux)

The same server optionally starts a Telegram long-polling bot when `TELEGRAM_BOT_TOKEN` is configured. Create a bot with [@BotFather](https://t.me/BotFather), copy `.env.example` to `.env`, then fill in the token and an AI provider key. The bot uses the same OpenAI-compatible provider choices and default models as the web app. Never commit `.env` or send bot/API keys in chats.

On Termux, install Node.js if needed (`pkg install nodejs-lts`), clone the repository, and configure it:

```sh
cd ai-app-builder
cp .env.example .env
nano .env
set -a
. ./.env
set +a
npm start
```

Open the bot in Telegram and send `/id`. Add the returned numeric ID to `TELEGRAM_ALLOWED_USER_IDS` in `.env`, stop the process with Ctrl-C, then source `.env` and run `npm start` again. The allowlist is required for generating code; without an allowed ID, the bot only responds to `/id`. Multiple allowed IDs can be comma-separated. Use `/target python`, `/target linux`, `/target python-linux`, or `/target auto` to choose a project type, and `/lang id` or `/lang en` to choose the output language. Send a text prompt to generate code; long responses are split into Telegram-sized messages.

The bot uses polling, so it does not need a public webhook URL, but it does need an active internet connection and a running Node.js process. Android battery management may stop Termux in the background. API usage is billed or rate-limited by the selected provider.

Environment variables: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_USER_IDS`, `AI_PROVIDER`, `AI_MODEL`, and `AI_API_KEY`. `.env.example` documents the defaults.

## Supported defaults

| Provider | Example model |
| --- | --- |
| OpenAI | `gpt-4o-mini` |
| Anthropic | `claude-3-5-haiku-latest` |
| Google Gemini | `gemini-2.0-flash` |
| DeepSeek | `deepseek-chat` |

Model names and provider policies may change. The provider may charge for usage according to its own terms.
