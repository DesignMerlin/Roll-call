/**
 * Content script. Injected into web.whatsapp.com by the popup (via
 * chrome.scripting.executeScript) only when the user clicks Check or Extract.
 * It never sends messages, clicks anything, or touches WhatsApp's internals:
 * it reads the DOM and moves the members list's scrollTop.
 */
import { collectMembers } from './collector';
import { findMembersPanel, memberRowReader, readExpectedCount, readGroupName } from './selectors';
import { PANEL_NOT_FOUND, type ExtractionState, type PanelCheck, type PopupToContent } from '../lib/messages';

declare global {
  interface Window {
    __rollcall?: boolean;
  }
}

if (!window.__rollcall) {
  window.__rollcall = true;

  let state: ExtractionState = {
    status: 'idle',
    groupName: null,
    expected: null,
    progress: null,
    result: null,
    error: null,
  };
  let controller: AbortController | null = null;

  const publish = (patch: Partial<ExtractionState>) => {
    state = { ...state, ...patch };
    // The popup may be closed; that's fine — it asks for WAX_STATE when reopened.
    chrome.runtime.sendMessage({ type: 'WAX_PROGRESS', state }).catch(() => {});
  };

  const check = (): PanelCheck => {
    const panel = findMembersPanel(document);
    const groupName = readGroupName(document);
    const expected = readExpectedCount(document);
    return {
      panelOpen: !!panel,
      groupName,
      expected,
      message: panel ? 'Members panel found.' : PANEL_NOT_FOUND,
    };
  };

  const start = async (defaultCountry: Parameters<typeof collectMembers>[0]['defaultCountry']) => {
    if (state.status === 'running') return;
    const panel = findMembersPanel(document);
    const groupName = readGroupName(document);
    const expected = readExpectedCount(document);
    if (!panel) {
      publish({ status: 'error', error: PANEL_NOT_FOUND, groupName, expected, result: null, progress: null });
      return;
    }
    controller = new AbortController();
    publish({ status: 'running', error: null, groupName, expected, result: null, progress: null });
    try {
      const result = await collectMembers({
        scroller: panel.scroller,
        listRoot: panel.listRoot,
        reader: memberRowReader,
        defaultCountry,
        signal: controller.signal,
        onProgress: (progress) => publish({ progress }),
      });
      publish({
        status: result.stoppedBy === 'aborted' ? 'stopped' : 'done',
        result,
        progress: result,
        // The count is often only readable once the list has rendered.
        expected: expected ?? readExpectedCount(document),
      });
    } catch (err) {
      publish({ status: 'error', error: err instanceof Error ? err.message : String(err) });
    } finally {
      controller = null;
    }
  };

  chrome.runtime.onMessage.addListener((msg: PopupToContent, _sender, sendResponse) => {
    switch (msg?.type) {
      case 'WAX_PING':
        sendResponse({ ok: true });
        break;
      case 'WAX_CHECK':
        sendResponse(check());
        break;
      case 'WAX_START':
        void start(msg.defaultCountry);
        sendResponse({ ok: true });
        break;
      case 'WAX_STOP':
        controller?.abort();
        sendResponse({ ok: true });
        break;
      case 'WAX_STATE':
        sendResponse(state);
        break;
    }
    return false;
  });
}
