import {
  getOllamaModels,
  testOllamaConnection,
  benchmarkOllamaModel,
  pullOllamaModel,
  type OllamaModel,
  type OllamaBenchmarkResult,
} from "./aiService";
import { getPref, setPref } from "../utils/prefs";

function getPrefElement(_window: Window, key: string): HTMLElement | null {
  const addonRef = addon?.data?.config?.addonRef || "";
  const exactId = addonRef
    ? `zotero-prefpane-${addonRef}-${key}`
    : `zotero-prefpane-__addonRef__-${key}`;

  return (
    (_window.document.getElementById(exactId) as HTMLElement | null) ||
    (_window.document.getElementById(
      `zotero-prefpane-__addonRef__-${key}`,
    ) as HTMLElement | null) ||
    (_window.document.querySelector(
      `[id^="zotero-prefpane-"][id$="-${key}"]`,
    ) as HTMLElement | null)
  );
}

function resolveOllamaModelName(model: any): string {
  return String(model?.name || model?.model || "").trim();
}

export async function registerPrefsScripts(_window: Window) {
  addon.data.prefs = {
    window: _window,
    columns: [],
    rows: [],
  };

  // Handle AI Provider change
  const initializeProviderUI = () => {
    const aiProviderSelect = getPrefElement(
      _window,
      "aiProvider",
    ) as HTMLSelectElement | null;
    const openaiConfigBox = _window.document.getElementById(
      "openai-config-box",
    ) as HTMLElement | null;
    const ollamaConfigBox = _window.document.getElementById(
      "ollama-config-box",
    ) as HTMLElement | null;

    if (!aiProviderSelect || !openaiConfigBox || !ollamaConfigBox) {
      return;
    }

    const updateVisibility = () => {
      const provider = aiProviderSelect.value;
      if (provider === "ollama") {
        openaiConfigBox.style.display = "none";
        ollamaConfigBox.style.display = "block";
        // Initialize Ollama UI when switched to it
        initializeOllamaUI();
      } else {
        openaiConfigBox.style.display = "block";
        ollamaConfigBox.style.display = "none";
      }
    };

    // Initial setup
    updateVisibility();

    // Event listener for changes
    if (!(aiProviderSelect as any)._ollamaBound) {
      aiProviderSelect.addEventListener("change", updateVisibility);
      (aiProviderSelect as any)._ollamaBound = true;
    }
  };

  // Initialize Ollama UI components
  const initializeOllamaUI = async () => {
    const testBtn = _window.document.getElementById(
      "ollama-test-connection-btn",
    ) as HTMLElement | null;
    const refreshBtn = _window.document.getElementById(
      "ollama-refresh-models-btn",
    ) as HTMLElement | null;
    const benchmarkBtn = _window.document.getElementById(
      "ollama-benchmark-btn",
    ) as HTMLElement | null;
    const downloadBtn = _window.document.getElementById(
      "ollama-download-btn",
    ) as HTMLElement | null;
    const downloadStartBtn = _window.document.getElementById(
      "ollama-download-start-btn",
    ) as HTMLElement | null;
    const downloadCancelBtn = _window.document.getElementById(
      "ollama-download-cancel-btn",
    ) as HTMLElement | null;
    const recQwen08Btn = _window.document.getElementById(
      "ollama-rec-model-qwen35-08b",
    ) as HTMLElement | null;
    const recQwen2Btn = _window.document.getElementById(
      "ollama-rec-model-qwen35-2b",
    ) as HTMLElement | null;
    const recQwen4Btn = _window.document.getElementById(
      "ollama-rec-model-qwen35-4b",
    ) as HTMLElement | null;
    const recGemmaBtn = _window.document.getElementById(
      "ollama-rec-model-gemma4-e2b",
    ) as HTMLElement | null;
    const menulist = getPrefElement(_window, "ollamaModel") as any;
    const manualInput = getPrefElement(
      _window,
      "ollamaModel-manual",
    ) as HTMLInputElement | null;

    if (testBtn && !(testBtn as any)._ollamaBound) {
      testBtn.addEventListener("click", () => handleTestConnection(_window));
      (testBtn as any)._ollamaBound = true;
    }
    if (refreshBtn && !(refreshBtn as any)._ollamaBound) {
      refreshBtn.addEventListener("click", () => handleRefreshModels(_window));
      (refreshBtn as any)._ollamaBound = true;
    }
    if (benchmarkBtn && !(benchmarkBtn as any)._ollamaBound) {
      benchmarkBtn.addEventListener("click", () =>
        handleBenchmarkModel(_window),
      );
      (benchmarkBtn as any)._ollamaBound = true;
    }
    if (downloadBtn && !(downloadBtn as any)._ollamaBound) {
      downloadBtn.addEventListener("click", () =>
        handleToggleDownloadUI(_window),
      );
      (downloadBtn as any)._ollamaBound = true;
    }
    if (downloadStartBtn && !(downloadStartBtn as any)._ollamaBound) {
      downloadStartBtn.addEventListener("click", () =>
        handleDownloadModel(_window),
      );
      (downloadStartBtn as any)._ollamaBound = true;
    }
    if (downloadCancelBtn && !(downloadCancelBtn as any)._ollamaBound) {
      downloadCancelBtn.addEventListener("click", () =>
        handleToggleDownloadUI(_window),
      );
      (downloadCancelBtn as any)._ollamaBound = true;
    }
    if (recQwen08Btn && !(recQwen08Btn as any)._ollamaBound) {
      recQwen08Btn.addEventListener("click", () =>
        handlePickRecommendedModel(_window, "qwen3.5:0.8b"),
      );
      (recQwen08Btn as any)._ollamaBound = true;
    }
    if (recQwen2Btn && !(recQwen2Btn as any)._ollamaBound) {
      recQwen2Btn.addEventListener("click", () =>
        handlePickRecommendedModel(_window, "qwen3.5:2b"),
      );
      (recQwen2Btn as any)._ollamaBound = true;
    }
    if (recQwen4Btn && !(recQwen4Btn as any)._ollamaBound) {
      recQwen4Btn.addEventListener("click", () =>
        handlePickRecommendedModel(_window, "qwen3.5:4b"),
      );
      (recQwen4Btn as any)._ollamaBound = true;
    }
    if (recGemmaBtn && !(recGemmaBtn as any)._ollamaBound) {
      recGemmaBtn.addEventListener("click", () =>
        handlePickRecommendedModel(_window, "gemma4:e2b"),
      );
      (recGemmaBtn as any)._ollamaBound = true;
    }
    if (menulist && !(menulist as any)._ollamaBound) {
      const syncFromMenulist = () => {
        const selectedModel =
          menulist.value ||
          menulist.selectedItem?.value ||
          menulist.selectedItem?.getAttribute?.("value") ||
          "";
        if (selectedModel) {
          applySelectedModel(_window, selectedModel);
        }
      };
      menulist.addEventListener("command", syncFromMenulist);
      menulist.addEventListener("change", syncFromMenulist);
      (menulist as any)._ollamaBound = true;
    }
    if (manualInput && !(manualInput as any)._ollamaBound) {
      const syncFromManual = () => {
        const modelName = String(manualInput.value || "").trim();
        if (modelName) {
          applySelectedModel(_window, modelName, false);
        }
      };
      manualInput.addEventListener("change", syncFromManual);
      manualInput.addEventListener("blur", syncFromManual);
      (manualInput as any)._ollamaBound = true;
    }

    // Load models on initial load
    await handleRefreshModels(_window);
  };

  if (_window.document.readyState === "loading") {
    _window.document.addEventListener("DOMContentLoaded", initializeProviderUI);
  } else {
    initializeProviderUI();
  }
}

function applySelectedModel(
  _window: Window,
  modelName: string,
  syncManualInput: boolean = true,
) {
  const model = String(modelName || "").trim();
  if (!model) {
    return;
  }

  setPref("ollamaModel", model);

  const menulist = getPrefElement(_window, "ollamaModel") as any;
  if (menulist) {
    menulist.value = model;
  }

  if (syncManualInput) {
    const manualInput = getPrefElement(
      _window,
      "ollamaModel-manual",
    ) as HTMLInputElement | null;
    if (manualInput) {
      manualInput.value = model;
    }
  }
}

function handlePickRecommendedModel(_window: Window, modelName: string) {
  const input = _window.document.getElementById(
    "ollama-download-model-input",
  ) as HTMLInputElement | null;
  const progressBox = _window.document.getElementById(
    "ollama-progress-box",
  ) as HTMLElement | null;
  const progressText = _window.document.getElementById(
    "ollama-progress-text",
  ) as HTMLElement | null;

  if (!input) return;

  input.value = modelName;
  applySelectedModel(_window, modelName);

  if (progressBox && progressText) {
    progressBox.style.display = "block";
    progressText.style.color = "#0066cc";
    progressText.textContent = `Selected model: ${modelName}`;
  }
}

async function handleTestConnection(_window: Window) {
  const statusEl = _window.document.getElementById(
    "ollama-connection-status",
  ) as HTMLElement | null;
  if (!statusEl) return;

  statusEl.textContent = "Testing connection...";
  statusEl.style.color = "#0066cc";

  try {
    const result = await testOllamaConnection();
    if (result.status === "success") {
      statusEl.textContent = `✓ ${result.message} (${result.responseTime}ms)`;
      statusEl.style.color = "#00aa00";
    } else {
      statusEl.textContent = `✗ ${result.message}`;
      statusEl.style.color = "#cc0000";
    }
  } catch (error) {
    statusEl.textContent = `✗ Connection test failed`;
    statusEl.style.color = "#cc0000";
  }
}

async function handleRefreshModels(_window: Window) {
  const menulist = getPrefElement(_window, "ollamaModel") as any;
  const statusEl = _window.document.getElementById(
    "ollama-connection-status",
  ) as HTMLElement | null;

  if (!menulist) return;

  if (typeof menulist.removeAllItems === "function") {
    menulist.removeAllItems();
  }
  if (typeof menulist.appendItem === "function") {
    menulist.appendItem("Loading models...", "");
  }
  if (statusEl) statusEl.textContent = "Loading...";

  try {
    const rawModels = await getOllamaModels();
    const models = rawModels
      .map((m) => ({
        name: resolveOllamaModelName(m),
        size: Number((m as any)?.size || 0),
      }))
      .filter((m) => m.name.length > 0);

    if (models.length === 0) {
      if (typeof menulist.removeAllItems === "function") {
        menulist.removeAllItems();
      }
      if (typeof menulist.appendItem === "function") {
        menulist.appendItem("No models found. Download one first.", "");
      }
      if (statusEl) statusEl.textContent = "No models installed";
      return;
    }

    if (typeof menulist.removeAllItems === "function") {
      menulist.removeAllItems();
    }

    models.forEach((model) => {
      const sizeInGB =
        model.size > 0
          ? ` (${(model.size / 1024 / 1024 / 1024).toFixed(1)}GB)`
          : "";
      const label = `${model.name}${sizeInGB}`;
      if (typeof menulist.appendItem === "function") {
        menulist.appendItem(label, model.name);
      }
    });

    const prefModel = String(getPref("ollamaModel") || "").trim();
    const selectedModel =
      models.find((m) => m.name === prefModel)?.name || models[0].name;
    applySelectedModel(_window, selectedModel);

    if (statusEl) statusEl.textContent = `Found ${models.length} model(s) ✓`;
  } catch (error) {
    if (typeof menulist.removeAllItems === "function") {
      menulist.removeAllItems();
    }
    if (typeof menulist.appendItem === "function") {
      menulist.appendItem("Failed to load models. Check connection.", "");
    }
    if (statusEl) statusEl.textContent = "Connection failed ✗";
  }
}

async function handleBenchmarkModel(_window: Window) {
  const menulist = getPrefElement(_window, "ollamaModel") as any;
  const progressBox = _window.document.getElementById(
    "ollama-progress-box",
  ) as HTMLElement | null;
  const progressText = _window.document.getElementById(
    "ollama-progress-text",
  ) as HTMLElement | null;

  if (!menulist || !progressBox || !progressText) return;

  const model = menulist.value || menulist.selectedItem?.value;
  if (!model) {
    progressText.textContent = "Please select a model first";
    progressText.style.color = "#cc0000";
    progressBox.style.display = "block";
    return;
  }

  progressBox.style.display = "block";
  progressText.textContent = `Benchmarking ${model}...`;

  try {
    const result: OllamaBenchmarkResult = await benchmarkOllamaModel(model);

    if (result.success) {
      progressText.innerHTML = `
        <strong>Benchmark Results for ${result.model}:</strong><br/>
        Response Time: ${result.responseTime}ms<br/>
        Estimated Speed: ${result.tokensPerSecond.toFixed(2)} tokens/sec<br/>
      `;
      progressText.style.color = "#00aa00";
    } else {
      progressText.textContent = `Benchmark failed: ${result.error}`;
      progressText.style.color = "#cc0000";
    }
  } catch (error) {
    progressText.textContent = "Benchmark error";
    progressText.style.color = "#cc0000";
  }
}

function handleToggleDownloadUI(_window: Window) {
  const downloadSection = _window.document.getElementById(
    "ollama-download-section",
  ) as HTMLElement | null;
  if (!downloadSection) return;

  downloadSection.style.display =
    downloadSection.style.display === "none" ? "block" : "none";
}

async function handleDownloadModel(_window: Window) {
  const input = _window.document.getElementById(
    "ollama-download-model-input",
  ) as HTMLInputElement | null;
  const progressBox = _window.document.getElementById(
    "ollama-progress-box",
  ) as HTMLElement | null;
  const progressText = _window.document.getElementById(
    "ollama-progress-text",
  ) as HTMLElement | null;
  const downloadSection = _window.document.getElementById(
    "ollama-download-section",
  ) as HTMLElement | null;

  if (!input || !progressBox || !progressText) return;

  const modelName = input.value.trim();
  if (!modelName) {
    progressText.textContent = "Please enter a model name";
    progressText.style.color = "#cc0000";
    progressBox.style.display = "block";
    return;
  }

  progressBox.style.display = "block";
  progressText.innerHTML = `Preparing download for ${modelName}...`;
  progressText.style.color = "#0066cc";

  try {
    const result = await pullOllamaModel(modelName, (status) => {
      if (progressText) {
        progressText.textContent = status;
      }
    });

    if (result.success) {
      progressText.textContent = `✓ ${result.message}`;
      progressText.style.color = "#00aa00";
      if (downloadSection) downloadSection.style.display = "none";
      input.value = "";
      // Refresh model list
      setTimeout(() => handleRefreshModels(_window), 1000);
    } else {
      progressText.textContent = `✗ ${result.message}`;
      progressText.style.color = "#cc0000";
    }
  } catch (error) {
    progressText.textContent = `Error: ${error instanceof Error ? error.message : "Unknown error"}`;
    progressText.style.color = "#cc0000";
  }
}
