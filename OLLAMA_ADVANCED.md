# Ollama Advanced Features Guide

This document describes the advanced model management tools available in the Ollama integration.

## Features Overview

### 1. Connection Testing

**Purpose**: Verify that the Ollama service is running and accessible

**How to Use**:
1. Go to Zotero Preferences → AI PDF Assistant
2. Select "Ollama (Local)" as the AI Provider
3. Click the **Test Connection** button
4. Check the status message below the URL field

**What It Does**:
- Sends a test request to the Ollama API
- Measures response time (in milliseconds)
- Displays connection status:
  - ✓ Green: Connection successful
  - ✗ Red: Connection failed

**Troubleshooting**:
- If connection fails, ensure Ollama is running: `ollama serve`
- Verify the base URL is correct (default: `http://localhost:11434`)
- Check firewall settings if running on a remote machine

### 2. Model List Management

**Purpose**: Automatically discover and manage available models

**Available Features**:

#### Auto Model Discovery
- When you switch to Ollama provider, models are automatically loaded
- Models appear in a dropdown with their sizes (in GB)
- Each model name shows both the identifier and download size

#### Refresh Models
- Click **Refresh Models** button to reload the list
- Useful after pulling new models via CLI
- Automatically updates the model dropdown selector

#### Manual Fallback
- A "Manual Model" input field is available as fallback
- Use if dropdown fails to load or for custom models
- Manually entered values override the dropdown selection

**Model Format**:
```
model-name (size)
e.g., mistral (4.1GB), neural-chat (4.1GB)
```

### 3. Performance Benchmarking

**Purpose**: Measure model response time and token generation speed

**How to Use**:
1. Select a model from the dropdown (or enter manually)
2. Click **Benchmark** button
3. Wait for the test to complete (usually 10-30 seconds)
4. Results display below showing:

**Result Metrics**:
```
Response Time: XXXms
Estimated Speed: X.XX tokens/sec
```

**What It Measures**:
- **Response Time**: Total time to generate response (milliseconds)
- **Token Speed**: Estimated tokens per second (for throughput comparison)

**Use Cases**:
- Compare performance between different models
- Verify hardware acceleration is working
- Choose models based on your system's speed
- Identify bottlenecks or performance issues

**Interpretation Guide**:
- **Tokens/sec < 1**: Model needs better hardware or GPU acceleration
- **Tokens/sec 1-5**: Basic performance, suitable for simple tasks
- **Tokens/sec 5-10**: Good performance for most use cases
- **Tokens/sec > 10**: Excellent, optimal for real-time applications

### 4. Model Download Management

**Purpose**: Download and install new models directly from the preferences UI

**How to Use**:

1. Click the **Download Model** button
2. The download interface appears:
   - Input field for model name (e.g., "mistral", "llama2")
   - Start Download and Cancel buttons
3. Enter the exact model name from Ollama library
4. Click **Start Download**
5. Monitor progress in the status area:
   - Download percentage updates in real-time
   - Status messages show download stage

**Supported Models** (examples):
- `mistral` - Fast, balanced performance
- `neural-chat` - Good for conversations
- `openchat` - Very fast, lightweight
- `starling-lm` - High quality responses
- `orca-mini` - Lightweight (1.3GB)
- `llama2` - Meta's LLaMA 2 model
- `dolphin-mixtral` - Optimized model

**Download Behavior**:
- Models are downloaded to your Ollama data directory
- Large models can take 5-30 minutes depending on internet speed
- Progress updates show percentage and current stage
- Failed downloads can be retried

**Post-Download**:
- After successful download, click **Refresh Models** to update the list
- New model will appear in the dropdown immediately
- You can start using it right away

## Advanced Usage Scenarios

### Scenario 1: Finding the Best Model for Your Hardware

1. Download 2-3 different models
2. Select each in the dropdown
3. Run benchmarks on each
4. Compare speeds and choose the best one

Example output comparison:
```
mistral: 2.5 tokens/sec
neural-chat: 1.8 tokens/sec
openchat: 4.2 tokens/sec
```
➜ Choose openchat for fastest performance

### Scenario 2: Troubleshooting Slow Responses

1. Click **Test Connection** - verify connection is stable
2. Run **Benchmark** on current model
3. If speed < 1 token/sec:
   - Try a smaller model (e.g., orca-mini)
   - Enable GPU acceleration if available
   - Reduce system load
   - Allocate more memory to Ollama

### Scenario 3: Setting Up Multiple Models

1. Download multiple models for different tasks:
   - Fast model: openchat (real-time responses)
   - Quality model: mistral (detailed analysis)
   - Lightweight: orca-mini (constrained environments)
2. Switch between them based on task needs
3. Use benchmarks to validate performance

## API Reference

### Functions Called by UI

All these functions are in `src/modules/aiService.ts`:

```typescript
// Get list of available models
getOllamaModels(): Promise<OllamaModel[]>

// Test connection to service
testOllamaConnection(): Promise<{
  status: "success" | "failed"
  message: string
  responseTime?: number
}>

// Benchmark a model's performance
benchmarkOllamaModel(modelName: string): Promise<{
  model: string
  responseTime: number
  tokensPerSecond: number
  success: boolean
  error?: string
}>

// Download/pull a model
pullOllamaModel(
  modelName: string,
  onProgress?: (status: string) => void
): Promise<{success: boolean; message: string}>
```

## Troubleshooting

### Models Won't Load

**Problem**: Dropdown shows "No models found"

**Solutions**:
1. Ensure Ollama is running: `ollama serve`
2. Click **Test Connection** to verify API access
3. Pull at least one model: `ollama pull mistral`
4. Click **Refresh Models**

### Connection Test Fails

**Problem**: "Connection failed" message

**Solutions**:
1. Verify Ollama is running
2. Check URL is correct (default: http://localhost:11434)
3. Test in terminal: `curl http://localhost:11434/api/tags`
4. Check firewall/network settings

### Benchmark Takes Too Long

**Problem**: Benchmark hangs or times out

**Solutions**:
1. Check system resources (CPU/memory)
2. Try a smaller model
3. Close other applications to free resources
4. Check Ollama logs for errors

### Download Fails

**Problem**: "Download failed" error

**Solutions**:
1. Verify model name is correct (case-sensitive)
2. Check internet connection
3. Ensure disk space available (models are 1-40GB+)
4. Try manually: `ollama pull [model-name]`
5. Check Ollama version is up to date

### Wrong Model Size Showing

**Problem**: Model dropdown shows incorrect size

**Solutions**:
1. Click **Refresh Models** button
2. Check actual size with: `ollama show [model-name]`
3. The displayed size is uncompressed size

## Tips & Tricks

1. **Batch Multiple Models**: Start downloads of large models in background while using smaller ones
2. **Use Benchmarks for Tuning**: Run benchmarks after system changes to measure impact
3. **Monitor Memory**: Use system monitor while benchmarking to ensure stability
4. **Network Optimization**: Download during off-peak hours for faster speeds
5. **Model Selection**: Start with recommended models before trying others

## Technical Details

### Model Data Structure
```typescript
interface OllamaModel {
  name: string              // e.g., "mistral:latest"
  modified_at: string       // ISO timestamp
  size: number              // bytes
  digest: string            // SHA256 hash
}
```

### Connection Test Endpoint
- Uses `/api/generate` endpoint with dummy request
- Times response for latency measurement
- Non-destructive (actual model inference not used for test)

### Benchmark Testing
- Uses standard test prompt
- Measures round-trip time
- Estimates token count (~4 chars per token)
- Safe to run multiple times

### Download Protocol
- Uses `/api/pull` endpoint
- Streams JSON Lines format responses
- Supports progress tracking
- 10-minute timeout for large models

## Performance Expectations

### Typical Speeds by Hardware

**CPU Only**:
- Fast: 1-3 tokens/sec
- Acceptable: 0.5-1 tokens/sec

**GPU Enabled**:
- NVIDIA: 5-50 tokens/sec (depends on GPU)
- macOS Metal: 3-20 tokens/sec
- AMD ROCm: 3-30 tokens/sec

**Recommended Hardware**:
- Minimum: 8GB RAM, 4-core CPU
- Good: 16GB RAM, GPU with 6GB VRAM
- Excellent: 32GB+ RAM, High-end GPU (24GB+)

## Future Enhancements

Possible additions:
- [ ] Model update checking
- [ ] Automated GPU detection
- [ ] Batch model operations
- [ ] Model comparison matrices
- [ ] Custom system prompt testing
- [ ] Export benchmark results

---

**Last Updated**: April 2026
**Ollama Version**: Latest
**Plugin Version**: ≥ 1.1.1
