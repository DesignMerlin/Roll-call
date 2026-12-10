/** Popup-side helpers for finding the WhatsApp tab and talking to the content script. */
import type { ExtractionState, PanelCheck, PopupToContent } from '../lib/messages';

export const WA_ORIGIN = 'https://web.whatsapp.com';

export async function getActiveWaTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id != null && tab.url?.startsWith(WA_ORIGIN) ? tab : null;
}

/** Switch to an existing WhatsApp Web tab, or open one. */
export async function openWhatsApp(): Promise<void> {
  const [existing] = await chrome.tabs.query({ url: `${WA_ORIGIN}/*` });
  if (existing?.id != null) {
    await chrome.tabs.update(existing.id, { active: true });
    if (existing.windowId != null) await chrome.windows.update(existing.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: `${WA_ORIGIN}/` });
  }
  window.close();
}

function send<T>(tabId: number, msg: PopupToContent): Promise<T> {
  return chrome.tabs.sendMessage(tabId, msg) as Promise<T>;
}

/** True if the content script is already running in the tab (no injection). */
export async function isInjected(tabId: number): Promise<boolean> {
  try {
    await send(tabId, { type: 'WAX_PING' });
    return true;
  } catch {
    return false;
  }
}

/** Inject the content script on demand (user clicked Check or Extract). */
export async function ensureInjected(tabId: number): Promise<void> {
  if (await isInjected(tabId)) return;
  await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
}

export async function checkPanel(tabId: number): Promise<PanelCheck> {
  await ensureInjected(tabId);
  return send<PanelCheck>(tabId, { type: 'WAX_CHECK' });
}

export async function startExtraction(tabId: number, defaultCountry: string): Promise<void> {
  await ensureInjected(tabId);
  await send(tabId, { type: 'WAX_START', defaultCountry: defaultCountry as never });
}

export async function stopExtraction(tabId: number): Promise<void> {
  await send(tabId, { type: 'WAX_STOP' });
}

/** Current state if the script is already there; null otherwise. */
export async function getState(tabId: number): Promise<ExtractionState | null> {
  if (!(await isInjected(tabId))) return null;
  return send<ExtractionState>(tabId, { type: 'WAX_STATE' });
}

// ── Preferences (chrome.storage.local) ──

export async function loadPref<T>(key: string, fallback: T): Promise<T> {
  try {
    const got = await chrome.storage.local.get(key);
    return (got[key] as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export async function savePref(key: string, value: unknown): Promise<void> {
  try {
    if (value === undefined || value === null) await chrome.storage.local.remove(key);
    else await chrome.storage.local.set({ [key]: value });
  } catch {
    /* storage unavailable — preferences are optional */
  }
}
