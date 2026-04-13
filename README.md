# Zotero AI PDF Assistant

A powerful Zotero plugin that adds AI translation and AI chat actions to selected text in PDF reader popups.

## Features

- ✨ Add `AI Translate` and `AI Chat` buttons to PDF text selection popup
- 🌐 Support for both **OpenAI** (cloud) and **Ollama** (local) models
- 🔄 Stream output token-by-token in popup for real-time responses
- 📝 Render Markdown in output, including math formulas `$...$` and `$$...$$`
- ⚙️ Highly customizable system prompts and translation settings
- 🔐 Privacy-friendly local inference with Ollama support
- 🪟 Configurable via Zotero Preferences

## Quick Start

### Installation

1. Install dependencies:

```bash
npm install
```

2. Start development mode:

```bash
npm start
```

3. Build XPI package:

```bash
npm run build
```

Built XPI is generated under `.scaffold/build`.

### Install in Zotero

1. Open Zotero → `Tools` → `Plugins`
2. Click the gear icon → `Install Plugin From File...`
3. Select built `.xpi` package
4. Restart Zotero

## Configuration

### Using OpenAI (Cloud)

Open Zotero settings for this plugin and set:

- **AI Provider**: `OpenAI (Cloud)` (default)
- **API Base URL**: (default: `https://api.openai.com`)
  - For OpenAI-compatible providers, use their base URL
- **API Key**: Your OpenAI API key
- **Model**: Model name (e.g., `gpt-4o-mini`, `gpt-4`, etc.)

### Using Ollama (Local)

For privacy-friendly local model inference:

1. Install Ollama from [ollama.ai](https://ollama.ai)
2. Pull a model: `ollama pull mistral`
3. In plugin settings:
   - **AI Provider**: `Ollama (Local)`
   - **Ollama Base URL**: `http://localhost:11434` (default)
   - **Model**: Model name (e.g., `mistral`, `neural-chat`, etc.)

**Full Ollama setup guide**: See [OLLAMA_SETUP.md](./OLLAMA_SETUP.md)

**Advanced features** (model management, benchmarking): See [OLLAMA_ADVANCED.md](./OLLAMA_ADVANCED.md)

### Common Settings (Both Providers)

- **Temperature**: (0.0-2.0) Control response creativity
  - Lower = more deterministic
  - Higher = more creative
  - Recommended: 0.2
- **Enable Streaming Output**: Check to see responses appear token-by-token
- **Target Language**: Language for translation (e.g., "Chinese")
- **Translation System Prompt**: Customize translation behavior
- **Chat System Prompt**: Customize chat assistant behavior

## Comparison: OpenAI vs Ollama

| Aspect       | OpenAI              | Ollama                     |
| ------------ | ------------------- | -------------------------- |
| **Cost**     | API fees            | Free (once installed)      |
| **Privacy**  | Data sent to cloud  | All local, 100% private    |
| **Internet** | Required            | Optional (offline capable) |
| **Speed**    | Fast API calls      | Varies by hardware         |
| **Quality**  | High-quality models | Good local options         |
| **Setup**    | Just API key        | Download + local setup     |

## Usage

Once configured, use the plugin:

1. **Translate**: Select PDF text → Right-click → **AI PDF Assistant** → **Translate**
2. **Chat**: Select PDF text → Right-click → **AI PDF Assistant** → **Chat**

Output appears in a popup with streaming responses and mathematics support.

- `Temperature`
- `Translate target language`
- Optional system prompts for translate/chat

## Usage

1. Open a PDF in Zotero reader
2. Select text
3. In the selection popup, click:
   - `AI Translate`: translate selected text into configured target language
   - `AI Chat`: ask custom questions about selected text

## Notes

- The plugin sends selected text to your configured AI endpoint.
- Keep your API key secure.
- Endpoint should support OpenAI-style `POST /v1/chat/completions` response format.
