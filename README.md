# Rollcall

[![CI](https://github.com/DesignMerlin/Roll-call/actions/workflows/ci.yml/badge.svg)](https://github.com/DesignMerlin/Roll-call/actions/workflows/ci.yml)

A Chrome extension (Manifest V3) that collects the phone numbers of a WhatsApp group's members from
[web.whatsapp.com](https://web.whatsapp.com) and exports them as CSV or Excel.

- **Read-only.** It never sends messages, clicks buttons, changes the group, or calls WhatsApp's internal
  APIs or webpack modules. It reads what is visible in the page and scrolls the members list.
- **You start it.** Nothing runs until you click **Check** or **Extract** in the popup. The content script is
  injected at that moment, not on page load.
- **100% local.** No backend, no analytics, no network requests. Fonts are bundled.
- **Output:** one column, `phone_number`, in E.164 format (e.g. `+2348031234567`), with duplicates removed.

> Only contact people who've consented to hear from you. Bulk messaging people who haven't opted in breaks
> WhatsApp's terms and, in many countries, data-protection law.

## Install

Requires Node 22.22.2 or later (on Node 24, 24.15 or later).

```bash
npm install
npm run build
```

1. Open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the `dist/` folder.
4. Pin the extension from the puzzle-piece menu.

After changing the code, run `npm run build` again and click the reload icon on the extension's card.

## Usage

1. Open **web.whatsapp.com** and sign in.
2. Open the **group chat**.
3. Click the **group name** at the top of the chat to open **Group info**.
4. In the members section, click **View all** (or **See all**). Leave that panel open.
5. Click the extension icon, then **Check**. It should say *Members panel open · N members*.
6. Pick the **default country** if your group has numbers written in local format (default: Nigeria).
7. Click **Extract**. The list scrolls by itself. Progress shows as *Collected 143 of ~250 members*.
   - Click **Stop** at any time and keep what has been collected so far.
   - You can close the popup while it runs. Reopen it to see the result. Keep the WhatsApp tab open.
8. Review the summary, then **Copy all**, **Download CSV** or **Download Excel (.xlsx)**.
   Files are named `<group-name>-numbers-YYYY-MM-DD`.

### Resolving saved contacts (optional)

WhatsApp Web shows people you've saved **by name**, not by number. To fill those in:

1. Export your contacts:
   - **Google Contacts** → Export → *Google CSV*, or
   - **iPhone / Android / Outlook** → export as **vCard (.vcf)**.
2. After an extraction, click **Choose contacts file** under *Import my contacts*.
3. Exact name matches with one clear mobile number are added automatically.
4. Check the **Needs review** list. For each name you can **Use number** or **Skip**:
   - *Same name, several contacts*: more than one contact has that name.
   - *Similar name — confirm*: the same first and last name, or the same words in a different order.
     These are never accepted automatically.
   - *Several numbers*: the contact has more than one mobile number.
5. The summary shows how many names were **matched automatically**, **confirmed by you**, and
   are **still unresolved**.

The file is read in the popup and is gone when the popup closes. It is only kept if you tick
**Remember contacts on this device**, which stores it in the extension's local storage. Untick the box to delete it.

## Known limitations

- **Saved contacts appear as names.** Their numbers aren't in the page, so they can only be resolved
  through the contacts import above.
- **Hidden numbers.** In Communities, announcement groups, and some large groups, WhatsApp hides members'
  phone numbers. Hidden numbers can't be read, so the collected count may be lower than the member count.
- **Member count is English-only.** The expected count is read from text such as "250 members".
  In other languages the count may not show. Extraction still works.
- **Two members with the same saved name** are merged into one entry. The list re-renders as it scrolls,
  so separate rows can't be told apart by name alone.
- **WhatsApp changes its DOM.** If **Check** reports *Couldn't find the members list*, the selectors need
  updating (see below).

## Updating selectors

Everything that depends on WhatsApp Web's HTML is in **`src/content/selectors.ts`**. It avoids hashed class
names and relies on ARIA roles, `title` attributes and page structure:

| Constant / function | What it finds |
| --- | --- |
| `PANEL_ROOT_SELECTORS` | Where to look for the full members list (the "View all" dialog first). |
| `EXCLUDED_AREAS` | Areas that are never the members list (`#pane-side`, `#side`, `#main`). |
| `LIST_ROLE_SELECTOR` | ARIA list containers, used when present. |
| `ROW_MARKER_SELECTOR` | What makes an element a member row (contains a `[title]`). |
| `VIEW_ALL_RE` | Detects the short Group info preview, which is skipped until "View all" is clicked. |
| `ROW_LABELS_TO_IGNORE` | Row labels that aren't names ("Group admin"…). |
| `CHAT_HEADER_TITLE_SELECTOR` | The group name in the chat header. |
| `MEMBER_COUNT_RE` | "250 members" / "1,024 participants". |

To update:

1. Open the members panel and open DevTools (F12).
2. Right-click the members list → **Inspect**. Find the element that contains all the rows, and its
   scrollable parent.
3. Run this in the DevTools console to see what the extension can find:
   ```js
   document.querySelectorAll('[role="dialog"]').length   // is the panel a dialog?
   $0.closest('[role]')?.getAttribute('role')               // role near the selected element
   [...$0.querySelectorAll('[title]')].map(e => e.title)    // texts the reader will see
   ```
4. Adjust the constants above. Add a sample of the new HTML (with fake names and numbers) to
   `tests/selectors.test.ts`, then run `npm test` and `npm run build`.

## Development

Want to help? Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

```bash
npm test          # Vitest: normalisation, collector, contacts, exporters, selectors
npm run build     # type-check, build popup, build content script → dist/
npm run icons     # re-render PNG icons from public/icons/icon.svg
npm run package   # test, build and zip for the Chrome Web Store → release/
```

GitHub Actions runs the tests and the build on every push to `main` and every pull request, and keeps the packaged
zip for 14 days.

### Publish a version

1. Set the same new version in `package.json` and `public/manifest.json`, and run `npm install`.
2. Describe what changed under a new `## 1.0.1` heading in [CHANGELOG.md](CHANGELOG.md). This becomes the release notes.
3. Commit to `main`.
4. Tag that commit and push the tag:

   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```

The release workflow repeats the checks, stops if the tag and version differ or the notes are missing, and publishes a
[GitHub release](https://github.com/DesignMerlin/Roll-call/releases) with the zip attached. Upload that zip to the
Chrome Web Store yourself. To correct the notes later, edit `CHANGELOG.md` on `main` and the release page updates itself.

```
src/
  content/
    selectors.ts   all DOM selectors and detection heuristics
    collector.ts   scroll + collect loop (virtualised list), dedupe/stop logic
    index.ts       content script: message handling, Check/Start/Stop
  lib/
    normalize.ts   phone cleaning, validation (libphonenumber-js), classification
    contacts.ts    Google CSV / vCard parsing, name normalisation, matching
    exporters.ts   CSV (UTF-8 + BOM) and XLSX (SheetJS)
    messages.ts    popup ⇄ content-script protocol
  popup/           React + Tailwind popup (Geist font, WhatsApp palette)
tests/             Vitest suites (jsdom for DOM tests)
public/            manifest.json and icons
```

Two Vite builds run: the popup (`vite.config.ts`), and the content script as a single IIFE
(`vite.content.config.ts`). The content script is a single file because `chrome.scripting.executeScript`
only accepts classic scripts.

**Permissions:** `activeTab` and `scripting` (inject on click), `downloads` (save exports),
`storage` (default country and, only if you opt in, imported contacts), and host access to
`https://web.whatsapp.com/*` only.

The icon is original artwork in WhatsApp's brand colours. It is not WhatsApp's logo, so the extension
doesn't look like an official WhatsApp product. This project is not affiliated with WhatsApp or Meta.

## License

[MIT](LICENSE)
