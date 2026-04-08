export async function registerPrefsScripts(_window: Window) {
  addon.data.prefs = {
    window: _window,
    columns: [],
    rows: [],
  };

  // Handle AI Provider change
  const initializeProviderUI = () => {
    const aiProviderSelect = _window.document.getElementById(
      "zotero-prefpane-__addonRef__-aiProvider",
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
      } else {
        openaiConfigBox.style.display = "block";
        ollamaConfigBox.style.display = "none";
      }
    };

    // Initial setup
    updateVisibility();

    // Event listener for changes
    aiProviderSelect.addEventListener("change", updateVisibility);
  };

  if (_window.document.readyState === "loading") {
    _window.document.addEventListener("DOMContentLoaded", initializeProviderUI);
  } else {
    initializeProviderUI();
  }
}

