# Changelog

Each version's section becomes the notes on its [GitHub release](https://github.com/DesignMerlin/Roll-call/releases). Keep each paragraph and bullet on one line, because release pages turn line breaks into new lines.

## 1.0.1

- **Fixed:** the icon in warning and error messages covered the first letters of the text, for example in "Fewer members than expected". The icon now sits beside the text.

To update a copy you installed from this page, download `rollcall-1.0.1.zip` below, replace the files in your Rollcall folder with the new ones, then click the reload icon on Rollcall's card in `chrome://extensions`.

## 1.0.0

The first release of Rollcall, a Chrome extension that exports the phone numbers shown in a WhatsApp Web group to CSV or Excel.

### What it does

- **Collects the group's numbers.** Open the members list and click **Extract**. Rollcall scrolls the list and reads it for you, and you can stop at any time and keep what it has found.
- **Cleans them up.** Every number is saved in international format, such as `+14155550132`. Duplicates and invalid numbers are left out.
- **Exports in one click.** Copy all the numbers, or download them as CSV or Excel.
- **Matches saved contacts (optional).** WhatsApp shows people you've saved by name instead of number. Import a Google Contacts CSV or a vCard file to fill in their numbers. Anything uncertain waits for you to confirm it.

### Privacy

Rollcall runs only in your browser. It has no server, account or tracking, and it never sends messages or changes the group. Read the [privacy policy](https://designmerlin.github.io/rollcall-privacy/).

### Install from this page

1. Download `rollcall-1.0.0.zip` below and unzip it into its own folder.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose that folder.

### Good to know

- Numbers that WhatsApp hides, as it does in some communities and large groups, can't be read.
- The expected member count only shows when WhatsApp Web is in English. Extraction still works in other languages.
- Only contact people who've agreed to hear from you.

Rollcall is not affiliated with WhatsApp or Meta.
