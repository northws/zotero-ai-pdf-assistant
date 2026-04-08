pref("enable", true);

// AI Provider: "openai" or "ollama"
pref("aiProvider", "openai");

// OpenAI Configuration
pref("apiBaseUrl", "https://api.openai.com");
pref("apiKey", "");
pref("model", "gpt-4o-mini");

// Ollama Configuration
pref("ollamaBaseUrl", "http://localhost:11434");
pref("ollamaModel", "mistral");
pref("ollamaThink", false);
pref("ollamaDisableThink", false);

// Common Settings
pref("temperature", 0.2);
pref("enableStreaming", true);
pref("targetLanguage", "Chinese");
pref("translateSystemPrompt", "You are a precise academic translator.");
pref("chatSystemPrompt", "You are a helpful research assistant.");
