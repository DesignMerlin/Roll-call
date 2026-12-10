/** Message protocol between the popup and the content script. */
import type { CollectorProgress, CollectResult } from '../content/collector';
import type { CountryCode } from './normalize';

export type ExtractionStatus = 'idle' | 'running' | 'done' | 'stopped' | 'error';

export interface PanelCheck {
  /** The "View all members" panel is open and its list was found. */
  panelOpen: boolean;
  groupName: string | null;
  expected: number | null;
  message: string;
}

export interface ExtractionState {
  status: ExtractionStatus;
  groupName: string | null;
  expected: number | null;
  progress: CollectorProgress | null;
  result: CollectResult | null;
  error: string | null;
}

export type PopupToContent =
  | { type: 'WAX_PING' }
  | { type: 'WAX_CHECK' }
  | { type: 'WAX_START'; defaultCountry: CountryCode }
  | { type: 'WAX_STOP' }
  | { type: 'WAX_STATE' };

export type ContentToPopup = { type: 'WAX_PROGRESS'; state: ExtractionState };

export const PANEL_NOT_FOUND =
  "Couldn't find the members list — WhatsApp may have updated. Make sure the 'View all members' panel is open.";
