import { getString, initLocale } from "./utils/locale";
import { registerPrefsScripts } from "./modules/preferenceScript";
import { registerReaderPopup } from "./modules/readerPopup";

async function onStartup() {
  await Promise.all([
    Zotero.initializationPromise,
    Zotero.unlockPromise,
    Zotero.uiReadyPromise,
  ]);

  initLocale();
  registerPrefs();
  registerReaderPopup();

  await Promise.all(
    Zotero.getMainWindows().map((win) => onMainWindowLoad(win)),
  );

  // Mark initialized as true to confirm plugin loading status
  // outside of the plugin (e.g. scaffold testing process)
  addon.data.initialized = true;
}

async function onMainWindowLoad(win: _ZoteroTypes.MainWindow): Promise<void> {
  win.MozXULElement.insertFTLIfNeeded(
    `${addon.data.config.addonRef}-mainWindow.ftl`,
  );
  win.MozXULElement.insertFTLIfNeeded(
    `${addon.data.config.addonRef}-addon.ftl`,
  );
  registerStyles(win);

  new ztoolkit.ProgressWindow(addon.data.config.addonName)
    .createLine({
      text: `${getString("startup-begin")} -> ${getString("startup-finish")}`,
      type: "success",
      progress: 100,
    })
    .show();
}

function registerStyles(win: _ZoteroTypes.MainWindow) {
  const doc = win.document;
  if (doc.getElementById(`${addon.data.config.addonRef}-style`)) {
    return;
  }

  const katexStyles = doc.createElement("link");
  katexStyles.id = `${addon.data.config.addonRef}-katex-style`;
  katexStyles.setAttribute("rel", "stylesheet");
  katexStyles.setAttribute("type", "text/css");
  katexStyles.setAttribute(
    "href",
    `chrome://${addon.data.config.addonRef}/content/katex.min.css`,
  );
  doc.documentElement?.appendChild(katexStyles);

  const styles = doc.createElement("link");
  styles.id = `${addon.data.config.addonRef}-style`;
  styles.setAttribute("rel", "stylesheet");
  styles.setAttribute("type", "text/css");
  styles.setAttribute(
    "href",
    `chrome://${addon.data.config.addonRef}/content/zoteroPane.css`,
  );
  doc.documentElement?.appendChild(styles);
}

async function onMainWindowUnload(win: Window): Promise<void> {
  ztoolkit.unregisterAll();
  addon.data.dialog?.window?.close();
}

function onShutdown(): void {
  ztoolkit.unregisterAll();
  addon.data.dialog?.window?.close();
  // Remove addon object
  addon.data.alive = false;
  // @ts-expect-error - Plugin instance is not typed
  delete Zotero[addon.data.config.addonInstance];
}

/**
 * This function is just an example of dispatcher for Notify events.
 * Any operations should be placed in a function to keep this funcion clear.
 */
async function onNotify(
  event: string,
  type: string,
  ids: Array<string | number>,
  extraData: { [key: string]: any },
) {
  ztoolkit.log("notify", event, type, ids, extraData);
}

/**
 * This function is just an example of dispatcher for Preference UI events.
 * Any operations should be placed in a function to keep this funcion clear.
 * @param type event type
 * @param data event data
 */
async function onPrefsEvent(type: string, data: { [key: string]: any }) {
  switch (type) {
    case "load":
      registerPrefsScripts(data.window);
      break;
    case "aiProviderChange":
      if (data?.window) {
        await registerPrefsScripts(data.window);
      }
      break;
    default:
      return;
  }
}

function onShortcuts(type: string) {
  ztoolkit.log("shortcuts", type);
}

function onDialogEvents(type: string) {
  ztoolkit.log("dialog", type);
}

function registerPrefs() {
  Zotero.PreferencePanes.register({
    pluginID: addon.data.config.addonID,
    src: rootURI + "content/preferences.xhtml",
    label: getString("prefs-title"),
    image: `chrome://${addon.data.config.addonRef}/content/icons/favicon.png`,
  });
}

// Add your hooks here. For element click, etc.
// Keep in mind hooks only do dispatch. Don't add code that does real jobs in hooks.
// Otherwise the code would be hard to read and maintain.

export default {
  onStartup,
  onShutdown,
  onMainWindowLoad,
  onMainWindowUnload,
  onNotify,
  onPrefsEvent,
  onShortcuts,
  onDialogEvents,
};
