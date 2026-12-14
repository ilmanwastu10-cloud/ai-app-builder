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

## Supported defaults

| Provider | Example model |
| --- | --- |
| OpenAI | `gpt-4o-mini` |
| Anthropic | `claude-3-5-haiku-latest` |
| Google Gemini | `gemini-2.0-flash` |
| DeepSeek | `deepseek-chat` |

Model names and provider policies may change. The provider may charge for usage according to its own terms.
