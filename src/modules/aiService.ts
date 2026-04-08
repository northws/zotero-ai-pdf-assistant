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

function normalizeEndpoint(url: string): string {
  const endpoint = (url || "").trim().replace(/\/$/, "");
  if (!endpoint) {
    return "https://api.openai.com/v1/chat/completions";
  }
  if (endpoint.endsWith("/chat/completions")) {
    return endpoint;
  }
  if (endpoint.endsWith("/v1")) {
    return `${endpoint}/chat/completions`;
  }
  return `${endpoint}/v1/chat/completions`;
}

function getRequiredStringPref(key: any, name: string): string {
  const value = String(getPref(key) || "").trim();
  if (!value) {
    throw new Error(`${name} is empty. Please configure it in plugin settings.`);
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

export async function requestChatCompletion(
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

  const url = normalizeEndpoint(apiBaseUrl);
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
      return await requestChatCompletionStream(
        url,
        headers,
        body,
        options,
      );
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
