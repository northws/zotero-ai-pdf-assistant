# Zotero AI PDF Assistant

A Zotero plugin that adds AI translation and AI chat actions to selected text in PDF reader popups.

## Features

- Add `AI Translate` and `AI Chat` buttons to PDF text selection popup
- Use OpenAI-compatible `chat/completions` API endpoint
- Stream output token-by-token in popup
- Render Markdown in output, including math formulas `$...$` and `$$...$$`
- Configure API base URL, API key, model, temperature, target language, and system prompts in Zotero Preferences

## Quick Start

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

## Install in Zotero

1. Open Zotero -> `Tools` -> `Plugins`
2. Click the gear icon -> `Install Plugin From File...`
3. Select built `.xpi` package
4. Restart Zotero

## Configure

Open Zotero settings for this plugin and set:

- `API Base URL`
  - OpenAI default: `https://api.openai.com`
  - For OpenAI-compatible providers, use their base URL
- `API Key`
- `Model` (for example `gpt-4o-mini`)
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
