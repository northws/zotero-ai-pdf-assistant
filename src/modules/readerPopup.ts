import { chatWithSelection, translateSelection } from "./aiService";
import { getString } from "../utils/locale";
import { renderMarkdownToHtml } from "../utils/markdown";

export function registerReaderPopup() {
  Zotero.Reader.registerEventListener(
    "renderTextSelectionPopup",
    (event) => {
      const selected = (event as any).params?.annotation?.text?.trim?.() || "";
      if (!selected) {
        return;
      }
      const doc = (event as any).doc as Document;
      ensureReaderMathStyles(doc);
      const popup = createAIPopup(doc, selected);
      (event as any).append(popup);
    },
    addon.data.config.addonID,
  );
}

function ensureReaderMathStyles(doc: Document) {
  const baseId = `${addon.data.config.addonRef}-reader-katex-style`;
  if (doc.getElementById(baseId)) {
    return;
  }

  const katexLink = doc.createElement("link");
  katexLink.id = baseId;
  katexLink.setAttribute("rel", "stylesheet");
  katexLink.setAttribute("type", "text/css");
  katexLink.setAttribute(
    "href",
    `chrome://${addon.data.config.addonRef}/content/katex.min.css`,
  );
  doc.head?.appendChild(katexLink);

  const fallbackStyle = doc.createElement("style");
  fallbackStyle.id = `${baseId}-fallback`;
  fallbackStyle.textContent = `
    .katex-mathml {
      position: absolute !important;
      width: 1px !important;
      height: 1px !important;
      padding: 0 !important;
      margin: -1px !important;
      overflow: hidden !important;
      clip: rect(0, 0, 0, 0) !important;
      white-space: nowrap !important;
      border: 0 !important;
    }
  `;
  doc.head?.appendChild(fallbackStyle);
}

function createAIPopup(doc: Document, selectedText: string): HTMLDivElement {
  const container = doc.createElement("div");
  container.className = `${addon.data.config.addonRef}-popup-container`;

  const buttonRow = doc.createElement("div");
  buttonRow.className = `${addon.data.config.addonRef}-popup-buttons`;

  const translateButton = doc.createElement("button");
  translateButton.className = "toolbar-button wide-button";
  translateButton.textContent = getString("reader-popup-translate");

  const chatButton = doc.createElement("button");
  chatButton.className = "toolbar-button wide-button";
  chatButton.textContent = getString("reader-popup-chat");

  const stopButton = doc.createElement("button");
  stopButton.className = "toolbar-button wide-button";
  stopButton.textContent = getString("reader-popup-stop");
  stopButton.disabled = true;

  const output = doc.createElement("div");
  output.className = `${addon.data.config.addonRef}-popup-output`;
  output.setAttribute(
    "data-placeholder",
    getString("reader-popup-output-placeholder"),
  );

  const renderOutput = (text: string) => {
    const content = (text || "").trim();
    if (!content) {
      output.innerHTML = "";
      return;
    }
    output.innerHTML = renderMarkdownToHtml(text);
    output.scrollTop = output.scrollHeight;
  };

  const chatHistory: Array<{ role: "user" | "assistant"; content: string }> =
    [];
  let currentCancel: (() => void) | null = null;
  let cancelledByUser = false;
  let currentOutputText = "";

  const setLoading = (loading: boolean, loadingText?: string) => {
    translateButton.disabled = loading;
    chatButton.disabled = loading;
    stopButton.disabled = !loading;
    if (loading) {
      renderOutput(loadingText || getString("reader-popup-loading"));
    }
  };

  stopButton.addEventListener("click", () => {
    if (!currentCancel) {
      return;
    }
    cancelledByUser = true;
    currentCancel();
    currentCancel = null;
    setLoading(false);
    const withStoppedMark = currentOutputText
      ? `${currentOutputText}\n\n${getString("reader-popup-stopped")}`
      : getString("reader-popup-stopped");
    renderOutput(withStoppedMark);
  });

  translateButton.addEventListener("click", async () => {
    try {
      cancelledByUser = false;
      setLoading(true, getString("reader-popup-translating"));
      renderOutput("");
      currentOutputText = "";
      const translated = await translateSelection(selectedText, {
        onToken: (text) => {
          currentOutputText = text;
          renderOutput(text);
        },
        onCancelAvailable: (cancel) => {
          currentCancel = cancel;
        },
      });
      currentOutputText = translated;
      renderOutput(translated);
    } catch (error) {
      if (!cancelledByUser) {
        renderOutput(`${getString("reader-popup-error")}\n${String(error)}`);
      }
    } finally {
      currentCancel = null;
      setLoading(false);
    }
  });

  chatButton.addEventListener("click", async () => {
    const win = doc.defaultView as Window;
    const question = win.prompt(getString("reader-popup-question"), "");
    if (!question?.trim()) {
      return;
    }

    try {
      cancelledByUser = false;
      setLoading(true, getString("reader-popup-chatting"));
      renderOutput("");
      currentOutputText = "";
      const result = await chatWithSelection(selectedText, question.trim(), {
        historyMessages: chatHistory,
        onToken: (text) => {
          currentOutputText = text;
          renderOutput(text);
        },
        onCancelAvailable: (cancel) => {
          currentCancel = cancel;
        },
      });
      currentOutputText = result;
      renderOutput(result);
      chatHistory.push({ role: "user", content: question.trim() });
      chatHistory.push({ role: "assistant", content: result });
    } catch (error) {
      if (!cancelledByUser) {
        renderOutput(`${getString("reader-popup-error")}\n${String(error)}`);
      }
    } finally {
      currentCancel = null;
      setLoading(false);
    }
  });

  buttonRow.appendChild(translateButton);
  buttonRow.appendChild(chatButton);
  buttonRow.appendChild(stopButton);
  container.appendChild(buttonRow);
  container.appendChild(output);

  return container;
}
