/* eslint-disable */
import { getPref } from "../utils/prefs";

type ChatRole = "system" | "user" | "assistant";

interface ChatMessage {
  role: ChatRole;
  content: string;
}

interface RequestOptions {
  stream?: boolean;
  onToken?: (text: string) => void;
  onCancelAvailable?: (cancel: () => void) => void;
  historyMessages?: ChatMessage[];
}

function normalizeEndpoint(url: string, isOllama: boolean = false): string {
  const endpoint = (url || "").trim().replace(/\/$/, "");
  if (!endpoint) {
    return isOllama
      ? "http://localhost:11434/api/chat"
      : "https://api.openai.com/v1/chat/completions";
  }
  if (isOllama) {
    return `${normalizeOllamaBaseUrl(endpoint)}/api/chat`;
  }
  // For OpenAI
  if (endpoint.endsWith("/chat/completions")) {
    return endpoint;
  }
  if (endpoint.endsWith("/v1")) {
    return `${endpoint}/chat/completions`;
  }
  return `${endpoint}/v1/chat/completions`;
}

function normalizeOllamaBaseUrl(url: string): string {
  const raw = (url || "").trim().replace(/\/$/, "");
  if (!raw) {
    return "http://localhost:11434";
  }

  // Users may paste endpoint paths; normalize them back to base URL.
  return raw.replace(/\/(api(?:\/(?:chat|generate|tags|pull|version))?)$/i, "");
}

function getRequiredStringPref(key: any, name: string): string {
  const value = String(getPref(key) || "").trim();
  if (!value) {
    throw new Error(
      `${name} is empty. Please configure it in plugin settings.`,
    );
  }
  return value;
}

function parseSSEChunk(chunk: string) {
  const lines = chunk
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("data:"));

  return lines.map((line) => line.slice(5).trim()).filter(Boolean);
}

function parseJSONLinesChunk(chunk: string) {
  // ollama returns JSON Lines format (one JSON object per line)
  const lines = chunk
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines;
}

function errorToMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message || String(error);
  }
  if (typeof error === "string") {
    return error;
  }
  try {
    return JSON.stringify(error);
  } catch (_e) {
    return String(error);
  }
}

function isCancelledError(error: unknown): boolean {
  return /REQUEST_CANCELLED/i.test(errorToMessage(error));
}

function messagesToOllamaPrompt(messages: ChatMessage[]): string {
  const prompt = messages
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n\n");
  return `${prompt}\n\nASSISTANT:`;
}

async function requestChatCompletionStream(
  url: string,
  headers: Record<string, string>,
  body: Record<string, unknown>,
  options: RequestOptions = {},
) {
  const { onToken, onCancelAvailable } = options;
  let fullText = "";
  let buffer = "";
  let consumedLength = 0;
  let done = false;
  let cancelled = false;

  const appendChunk = (raw: string) => {
    if (!raw) {
      return;
    }

    buffer += raw;
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() || "";

    for (const chunk of chunks) {
      const events = parseSSEChunk(chunk);
      for (const payload of events) {
        if (payload === "[DONE]") {
          done = true;
          return;
        }

        try {
          const data = JSON.parse(payload);
          const delta = data?.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta.length > 0) {
            fullText += delta;
            onToken?.(fullText);
          }
        } catch (_error) {
          // Ignore malformed SSE lines and continue parsing subsequent chunks.
        }
      }
    }
  };

  let xhr: XMLHttpRequest;
  try {
    xhr = await Zotero.HTTP.request("POST", url, {
      headers: {
        ...headers,
        Accept: "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
      body: JSON.stringify({ ...body, stream: true }),
      responseType: "text",
      timeout: 0,
      cancellerReceiver: (canceller: () => void) => {
        onCancelAvailable?.(() => {
          cancelled = true;
          canceller();
        });
      },
      requestObserver: (req: XMLHttpRequest) => {
        req.onprogress = () => {
          const text = req.responseText || "";
          if (text.length <= consumedLength) {
            return;
          }
          const chunk = text.slice(consumedLength);
          consumedLength = text.length;
          appendChunk(chunk);
        };
      },
    });
  } catch (error) {
    if (cancelled) {
      throw new Error("REQUEST_CANCELLED");
    }
    throw error;
  }

  onCancelAvailable?.(() => {});

  const finalText = xhr.responseText || "";
  if (finalText.length > consumedLength) {
    appendChunk(finalText.slice(consumedLength));
  }

  if (!done && fullText.length === 0) {
    // Some providers may ignore stream=true and return a regular JSON body.
    try {
      const data = JSON.parse(finalText);
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim()) {
        fullText = content.trim();
        onToken?.(fullText);
      }
    } catch (_error) {
      // Ignore JSON parse failure and rely on whatever has been parsed.
    }
  }

  if (!fullText.trim()) {
    throw new Error("No streaming content received from API.");
  }

  return fullText.trim();
}

async function requestOllamaChatStream(
  url: string,
  body: Record<string, unknown>,
  options: RequestOptions = {},
) {
  const { onToken, onCancelAvailable } = options;
  let fullText = "";
  let buffer = "";
  let consumedLength = 0;
  let cancelled = false;

  const appendChunk = (raw: string) => {
    if (!raw) {
      return;
    }

    buffer += raw;
    const lines = buffer.split("\n");
    // Keep the last incomplete line in buffer
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (!line.trim()) {
        continue;
      }

      try {
        const data = JSON.parse(line);
        const message =
          typeof data?.message?.content === "string"
            ? data.message.content
            : typeof data?.response === "string"
              ? data.response
              : "";
        if (typeof message === "string" && message.length > 0) {
          fullText += message;
          onToken?.(fullText);
        }
        // Check if this is the last message
        if (data?.done === true) {
          // Stream complete
        }
      } catch (_error) {
        // Ignore malformed JSON lines
      }
    }
  };

  let xhr: XMLHttpRequest;
  try {
    xhr = await Zotero.HTTP.request("POST", url, {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...body, stream: true }),
      responseType: "text",
      timeout: 0,
      cancellerReceiver: (canceller: () => void) => {
        onCancelAvailable?.(() => {
          cancelled = true;
          canceller();
        });
      },
      requestObserver: (req: XMLHttpRequest) => {
        req.onprogress = () => {
          const text = req.responseText || "";
          if (text.length <= consumedLength) {
            return;
          }
          const chunk = text.slice(consumedLength);
          consumedLength = text.length;
          appendChunk(chunk);
        };
      },
    });
  } catch (error) {
    if (cancelled) {
      throw new Error("REQUEST_CANCELLED");
    }
    throw error;
  }

  onCancelAvailable?.(() => {});

  const finalText = xhr.responseText || "";
  if (finalText.length > consumedLength) {
    appendChunk(finalText.slice(consumedLength));
  }

  if (!fullText.trim()) {
    throw new Error("No streaming content received from ollama.", {
      cause: new Error("Empty response"),
    });
  }

  return fullText.trim();
}

export async function requestChatCompletion(
  messages: ChatMessage[],
  options: RequestOptions = {},
) {
  const aiProvider = String(getPref("aiProvider") || "openai").toLowerCase();

  if (aiProvider === "ollama") {
    return requestOllamaChatCompletion(messages, options);
  }

  // Default to OpenAI
  return requestOpenAIChatCompletion(messages, options);
}

async function requestOpenAIChatCompletion(
  messages: ChatMessage[],
  options: RequestOptions = {},
) {
  const apiKey = getRequiredStringPref("apiKey", "API Key");
  const model = getRequiredStringPref("model", "Model");
  const apiBaseUrl = String(getPref("apiBaseUrl") || "");
  const temperature = Number(getPref("temperature") ?? 0.2);
  const useStream =
    options.stream !== undefined
      ? options.stream
      : Boolean(getPref("enableStreaming"));

  const url = normalizeEndpoint(apiBaseUrl, false);
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${apiKey}`,
  };
  const body = {
    model,
    messages,
    temperature,
  };

  if (useStream) {
    try {
      return await requestChatCompletionStream(url, headers, body, options);
    } catch (error) {
      if (error instanceof Error && error.message === "REQUEST_CANCELLED") {
        throw error;
      }
      ztoolkit.log("stream fallback", error);
    }
  }

  options.onCancelAvailable?.(() => {});

  const xhr = await Zotero.HTTP.request("POST", url, {
    headers,
    body: JSON.stringify({ ...body, stream: false }),
    responseType: "json",
  });

  if (!xhr || xhr.status !== 200) {
    throw new Error(`Request failed: ${xhr?.status || "unknown status"}`);
  }

  const response = xhr.response;
  const content = response?.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new Error("No valid assistant content returned by API.");
  }

  return content.trim();
}

async function requestOllamaChatCompletion(
  messages: ChatMessage[],
  options: RequestOptions = {},
) {
  const model = getRequiredStringPref("ollamaModel", "Ollama Model");
  const ollamaThink = Boolean(getPref("ollamaThink"));
  const ollamaDisableThink = Boolean(getPref("ollamaDisableThink"));
  const ollamaBaseUrl = normalizeOllamaBaseUrl(
    String(getPref("ollamaBaseUrl") || "http://localhost:11434"),
  );
  const temperature = Number(getPref("temperature") ?? 0.2);
  const useStream =
    options.stream !== undefined
      ? options.stream
      : Boolean(getPref("enableStreaming"));

  const chatUrl = `${ollamaBaseUrl}/api/chat`;
  const generateUrl = `${ollamaBaseUrl}/api/generate`;
  const thinkPayload = ollamaDisableThink
    ? { think: false }
    : ollamaThink
      ? { think: true }
      : {};
  const chatBody = {
    model,
    messages,
    ...thinkPayload,
    options: {
      temperature,
    },
  };
  const generateBody = {
    model,
    prompt: messagesToOllamaPrompt(messages),
    ...thinkPayload,
    options: {
      temperature,
    },
  };

  if (useStream) {
    try {
      return await requestOllamaChatStream(chatUrl, chatBody, options);
    } catch (chatError) {
      if (isCancelledError(chatError)) {
        throw chatError;
      }
      try {
        return await requestOllamaChatStream(
          generateUrl,
          generateBody,
          options,
        );
      } catch (generateError) {
        ztoolkit.log("ollama stream fallback failed", {
          chatError: errorToMessage(chatError),
          generateError: errorToMessage(generateError),
        });
        throw new Error(
          `Ollama request failed on both endpoints. /api/chat: ${errorToMessage(chatError)}; /api/generate: ${errorToMessage(generateError)}`,
        );
      }
    }
  }

  options.onCancelAvailable?.(() => {});

  try {
    const xhr = await Zotero.HTTP.request("POST", chatUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...chatBody, stream: false }),
      responseType: "json",
    });

    if (!xhr || xhr.status !== 200) {
      throw new Error(`Request failed: ${xhr?.status || "unknown status"}`);
    }

    const response = xhr.response;
    const content = response?.message?.content;
    if (!content || typeof content !== "string") {
      throw new Error("No valid response returned by ollama /api/chat.");
    }

    return content.trim();
  } catch (chatError) {
    try {
      const xhr = await Zotero.HTTP.request("POST", generateUrl, {
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...generateBody, stream: false }),
        responseType: "json",
      });

      if (!xhr || xhr.status !== 200) {
        throw new Error(`Request failed: ${xhr?.status || "unknown status"}`);
      }

      const response = xhr.response;
      const content =
        typeof response?.response === "string"
          ? response.response
          : typeof response?.message?.content === "string"
            ? response.message.content
            : "";

      if (!content) {
        throw new Error(
          "No valid response returned by ollama fallback /api/generate.",
        );
      }

      return content.trim();
    } catch (generateError) {
      throw new Error(
        `Ollama request failed on both endpoints. /api/chat: ${errorToMessage(chatError)}; /api/generate: ${errorToMessage(generateError)}`,
        { cause: generateError },
        { cause: chatError },
      );
    }
  }
}

export async function translateSelection(
  text: string,
  options: RequestOptions = {},
) {
  const targetLanguage = String(getPref("targetLanguage") || "Chinese");
  const systemPrompt =
    String(getPref("translateSystemPrompt") || "").trim() ||
    "You are a precise academic translator.";

  return requestChatCompletion(
    [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Translate the following text into ${targetLanguage}. Return translation only.\n\n${text}`,
      },
    ],
    options,
  );
}

export async function chatWithSelection(
  text: string,
  question: string,
  options: RequestOptions = {},
) {
  const systemPrompt =
    String(getPref("chatSystemPrompt") || "").trim() ||
    "You are a helpful research assistant.";

  const historyMessages = options.historyMessages || [];

  return requestChatCompletion(
    [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `Context (selected text):\n${text}`,
      },
      ...historyMessages,
      {
        role: "user",
        content: question,
      },
    ],
    options,
  );
}

/**
 * Ollama Service Management Functions
 */

export interface OllamaModel {
  name: string;
  modified_at: string;
  size: number;
  digest: string;
}

export interface OllamaBenchmarkResult {
  model: string;
  responseTime: number; // milliseconds
  tokensPerSecond: number;
  success: boolean;
  error?: string;
}

/**
 * Get list of available models from Ollama service
 */
export async function getOllamaModels(): Promise<OllamaModel[]> {
  const ollamaBaseUrl = normalizeOllamaBaseUrl(
    String(getPref("ollamaBaseUrl") || "http://localhost:11434"),
  );
  const tagsUrl = `${ollamaBaseUrl}/api/tags`;

  try {
    const xhr = await Zotero.HTTP.request("GET", tagsUrl, {
      responseType: "json",
    });

    if (!xhr || xhr.status !== 200) {
      throw new Error(
        `Failed to fetch models: ${xhr?.status || "unknown status"}`,
      );
    }

    const models = xhr.response?.models || [];
    return models as OllamaModel[];
  } catch (error) {
    ztoolkit.log("Error fetching Ollama models:", error);
    throw error;
  }
}

/**
 * Test connection to Ollama service
 */
export async function testOllamaConnection(): Promise<{
  status: "success" | "failed";
  message: string;
  responseTime?: number;
}> {
  const ollamaBaseUrl = normalizeOllamaBaseUrl(
    String(getPref("ollamaBaseUrl") || "http://localhost:11434"),
  );
  const versionUrl = `${ollamaBaseUrl}/api/version`;
  const tagsUrl = `${ollamaBaseUrl}/api/tags`;

  const startTime = Date.now();

  try {
    // Prefer lightweight health endpoint first.
    await Zotero.HTTP.request("GET", versionUrl, {
      responseType: "json",
      timeout: 5000,
    });

    const responseTime = Date.now() - startTime;
    return {
      status: "success",
      message: `Connected to Ollama at ${ollamaBaseUrl}`,
      responseTime,
    };
  } catch (_error) {
    // Fallback for older/newer variants.
    try {
      await Zotero.HTTP.request("GET", tagsUrl, {
        responseType: "json",
        timeout: 5000,
      });
      const responseTime = Date.now() - startTime;
      return {
        status: "success",
        message: `Connected to Ollama at ${ollamaBaseUrl}`,
        responseTime,
      };
    } catch (error) {
      return {
        status: "failed",
        message: `Connection failed. Check URL (${ollamaBaseUrl}) and Ollama service: ${error instanceof Error ? error.message : "Unknown error"}`,
      };
    }
  }
}

/**
 * Benchmark a model's response time
 */
export async function benchmarkOllamaModel(
  modelName: string,
  testPrompt: string = "Hello, how are you?",
): Promise<OllamaBenchmarkResult> {
  const ollamaBaseUrl = normalizeOllamaBaseUrl(
    String(getPref("ollamaBaseUrl") || "http://localhost:11434"),
  );
  const generateUrl = `${ollamaBaseUrl}/api/generate`;

  const startTime = Date.now();

  try {
    const xhr = await Zotero.HTTP.request("POST", generateUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelName,
        prompt: testPrompt,
        stream: false,
      }),
      responseType: "json",
      timeout: 60000,
    });

    const responseTime = Date.now() - startTime;

    if (!xhr || xhr.status !== 200) {
      throw new Error(`Request failed: ${xhr?.status || "unknown"}`);
    }

    const response = xhr.response;
    const responseStr = response?.response || "";
    // Rough estimation: assume ~4 chars per token
    const estimatedTokens = Math.max(1, Math.ceil(responseStr.length / 4));
    const tokensPerSecond = (estimatedTokens * 1000) / responseTime;

    return {
      model: modelName,
      responseTime,
      tokensPerSecond,
      success: true,
    };
  } catch (error) {
    const responseTime = Date.now() - startTime;
    return {
      model: modelName,
      responseTime,
      tokensPerSecond: 0,
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Trigger model download on Ollama service
 */
export async function pullOllamaModel(
  modelName: string,
  onProgress?: (status: string) => void,
): Promise<{ success: boolean; message: string }> {
  const ollamaBaseUrl = normalizeOllamaBaseUrl(
    String(getPref("ollamaBaseUrl") || "http://localhost:11434"),
  );
  const pullUrl = `${ollamaBaseUrl}/api/pull`;

  try {
    onProgress?.(`Downloading model: ${modelName}...`);

    const xhr = await Zotero.HTTP.request("POST", pullUrl, {
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name: modelName }),
      responseType: "text",
      timeout: 600000, // 10 minutes for large models
      requestObserver: (req: XMLHttpRequest) => {
        req.onprogress = () => {
          const text = req.responseText || "";
          const lines = text.split("\n");
          const lastLine = lines[lines.length - 2] || "";
          if (lastLine.trim()) {
            try {
              const data = JSON.parse(lastLine);
              const status = data?.status || "Downloading...";
              const digest = data?.digest || "";
              const total = data?.total || 0;
              const completed = data?.completed || 0;

              if (total > 0) {
                const percent = Math.round((completed / total) * 100);
                onProgress?.(`${status} (${percent}%)`);
              } else {
                onProgress?.(`${status}`);
              }
            } catch (_e) {
              // Ignore parse errors
            }
          }
        };
      },
    });

    if (!xhr || xhr.status !== 200) {
      throw new Error(`Download failed: ${xhr?.status || "unknown"}`);
    }

    return {
      success: true,
      message: `Model ${modelName} downloaded successfully`,
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to download ${modelName}: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}
