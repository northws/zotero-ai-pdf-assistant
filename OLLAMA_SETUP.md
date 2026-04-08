# Ollama Local Model Support

This guide explains how to set up and use Ollama with the Zotero AI PDF Assistant plugin for local LLM inference.

## What is Ollama?

Ollama is a tool that allows you to run large language models (LLMs) locally on your computer without relying on cloud APIs. This means:

- **Privacy**: All text processing happens on your machine
- **No API costs**: Run models for free locally
- **Offline capability**: Use the plugin without internet connection
- **Speed**: Instant responses for many tasks

## Installation

### 1. Download and Install Ollama

Visit [ollama.ai](https://ollama.ai) and download the installer for your operating system:
- **macOS**: Download the .dmg installer
- **Windows**: Download the .exe installer
- **Linux**: Download and run the install script

### 2. Install a Model

Open your terminal/command prompt and run:

```bash
ollama pull mistral
```

Common lightweight models suitable for document translation and summarization:

| Model | Size | Best For | Command |
|-------|------|----------|---------|
| **mistral** | 4.1GB | Fast, balanced | `ollama pull mistral` |
| **neural-chat** | 4.1GB | Conversation | `ollama pull neural-chat` |
| **openchat** | 3.5GB | Very fast | `ollama pull openchat` |
| **starling-lm** | 4.1GB | High quality | `ollama pull starling-lm` |
| **orca-mini** | 1.3GB | Lightweight | `ollama pull orca-mini` |

You can install multiple models and switch between them in the plugin settings.

### 3. Start the Ollama Server

**macOS**: Ollama runs as a background service automatically after installation.

**Windows/Linux**: Run:
```bash
ollama serve
```

The server will start on `http://localhost:11434` by default.

## Plugin Configuration

### 1. Open Zotero Preferences

In Zotero, go to **Edit → Preferences → AI PDF Assistant**

### 2. Select AI Provider

- Click the **AI Provider** dropdown
- Select **Ollama (Local)**

### 3. Configure Ollama Settings

| Setting | Default | Description |
|---------|---------|-------------|
| **Ollama Base URL** | `http://localhost:11434` | Address where Ollama server is running |
| **Model** | `mistral` | The model to use (must be pulled first) |

### 4. Configure Translation/Chat

These settings work the same for both OpenAI and Ollama:

- **Temperature**: Controls response creativity (0.0-2.0)
  - Lower = more deterministic
  - Higher = more creative
  - Recommended: 0.2 (default)

- **Enable streaming output**: Check to see responses appear token-by-token

- **Translate target language**: Language for translation (e.g., "Chinese")

- **System prompts**: Customize how the AI behaves for translation and chat

## Usage

Once configured, use the plugin exactly as you would with OpenAI:

1. **Translate**: Select PDF text → Right-click → **AI PDF Assistant** → **Translate**
2. **Chat**: Select PDF text → Right-click → **AI PDF Assistant** → **Chat**

The responses will be processed locally by your Ollama model.

## Troubleshooting

### "Connection refused" error

**Problem**: Plugin can't connect to Ollama

**Solution**:
1. Verify Ollama is running:
   ```bash
   ollama ls
   ```
2. Check the Base URL in plugin settings matches where Ollama is running
3. Try accessing `http://localhost:11434` in your web browser
4. On Windows/Linux, make sure the `ollama serve` command is running

### Model not found

**Problem**: "Model not found" error in plugin

**Solution**:
1. List installed models:
   ```bash
   ollama ls
   ```
2. Check the Model setting in plugin preferences matches exactly
3. Pull the model if not listed:
   ```bash
   ollama pull [model-name]
   ```

### Slow responses

**Problem**: Responses are very slow or timeout

**Solution**:
1. Your chosen model might be too large for your system
2. Try a smaller model like **orca-mini** (1.3GB)
3. Ensure sufficient RAM is available
4. Check CPU/GPU resources are not maxed out

### Different results than OpenAI

**Problem**: Translation or chat quality differs from OpenAI

**Solution**:
- Different models have different capabilities
- Smaller models are faster but less accurate
- Try adjusting the temperature setting
- Experiment with different models to find the best fit for your use case

## Performance Tips

1. **Choose the right model size**
   - For fast responses on CPU: Use **orca-mini** or **openchat**
   - For better quality: Use **mistral** or **neural-chat**
   - For best quality: Use **starling-lm** (requires good hardware)

2. **GPU Acceleration**
   - Ollama automatically uses GPU if available
   - NVIDIA GPU (CUDA): Significantly faster inference
   - macOS: Metal acceleration is automatic
   - AMD GPU: Supported via ROCm

3. **System Requirements**
   - **Minimum**: 8GB RAM, multi-core CPU
   - **Recommended**: 16GB+ RAM, GPU support
   - **Optimal**: High-end GPU, 32GB+ RAM

## Switching Between OpenAI and Ollama

You can switch between providers anytime:

1. Go to plugin preferences
2. Change **AI Provider** dropdown
3. Settings for each provider are saved independently
4. You can test both services without reconfiguring everything

## Advanced Configuration

### Custom Ollama Installation

If Ollama is running on a different machine or port:

1. Get the Ollama server address:
   ```bash
   # On the machine running Ollama
   hostname -I  # or ipconfig on Windows
   ```

2. In plugin preferences, set **Ollama Base URL** to:
   ```
   http://your-ip-address:11434
   ```

3. Ensure the firewall allows connections on port 11434

### Custom Models

You can also use Ollama with custom models:

1. Convert your model to GGUF format
2. Create a Modelfile
3. Run `ollama create [model-name] -f [Modelfile]`
4. Use the model name in plugin settings

See [Ollama documentation](https://github.com/ollama/ollama) for details.

## Data Privacy

When using Ollama:

- ✅ All text stays on your computer
- ✅ No data sent to external servers
- ✅ No tracking or analytics
- ✅ Complete offline operation (except initial setup)

This makes Ollama ideal for:
- Confidential documents
- Research documents with sensitive content
- Legal/medical documents
- Offline work

## More Information

- [Ollama GitHub](https://github.com/ollama/ollama)
- [Model Library](https://ollama.ai/library)
- [Official Documentation](https://github.com/ollama/ollama#readme)

## Contributing

Found a bug or have a suggestion? Please file an issue on GitHub!

---

**Last Updated**: April 2026
**Ollama Version**: Latest
**Plugin Version**: ≥ 1.1.0
