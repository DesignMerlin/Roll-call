# Contributing to Rollcall

Thanks for helping out. Bug reports, fixes, tests, accessibility improvements and clearer docs are all welcome.

For a small fix, open a pull request directly. For a new feature, a new permission or a large refactor,
[open an issue](https://github.com/DesignMerlin/Roll-call/issues) first so we can agree on the approach before
you spend time on it.

## Never share real contact data

Rollcall handles people's phone numbers, and everything in this repository is public. Keep real names, numbers,
group names and contact files out of issues, screenshots, tests and commits.

- Use made-up names.
- For sample numbers, use ones reserved for fiction, such as `+44 7700 900000` to `+44 7700 900999`.
- Blur or crop screenshots of WhatsApp Web before posting them.

## What Rollcall will and won't do

Changes need to keep these promises to users:

- **Read-only.** It never sends messages, clicks WhatsApp's buttons, changes a group, or calls WhatsApp's internal
  APIs. It reads what is on the page and scrolls the members list.
- **Started by the user.** Nothing runs until someone clicks **Check** or **Extract**.
- **Local only.** No server, analytics, remote code or network requests. Fonts, icons and flags ship with the
  extension.
- **Few permissions.** A new one needs a strong reason, agreed in an issue first.
- **No guessing.** Similar contact names are never matched without the user confirming them.

We won't accept bulk messaging, spam tools, or ways around WhatsApp's privacy settings, such as revealing hidden
numbers.

## Set up the project

You need Git, Chrome, and Node 22.22.2 or later (on Node 24, use 24.15 or later).

1. Fork the repository on GitHub, then clone your fork:

   ```bash
   git clone https://github.com/YOUR-USERNAME/Roll-call.git
   cd Roll-call
   npm ci
   npm run build
   ```

2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `dist/` folder.

After a code change, run `npm run build` again, click the reload icon on the extension's card, and refresh the
WhatsApp Web tab.

### Work on the popup without WhatsApp

```bash
npm run dev:popup
```

This serves the popup at `http://localhost:5173` with sample data. Run `npm run build` once beforehand, because it
also copies in the country flags. Add these to the address to see other screens:

| Address | Shows |
| --- | --- |
| `?s=idle` | Before extraction |
| `?s=running` | Extraction in progress |
| `?s=done` | Finished (the default) |
| `?s=stopped` | Stopped early |
| `?s=error` | Members list not found |
| `?tab=other` | WhatsApp Web isn't the open tab |
| `?c=1` | Saved contacts already imported |
| `?theme=light` or `?theme=dark` | A fixed theme |

Combine them with `&`, for example `?s=done&c=1&theme=dark`.

## Where things are

| Path | What's there |
| --- | --- |
| `src/content/selectors.ts` | Everything that depends on WhatsApp Web's HTML |
| `src/content/collector.ts` | Scrolling the list and collecting members |
| `src/lib/` | Phone numbers, contact matching and exports |
| `src/popup/` | The popup's screens and state |
| `src/components/` | Shared interface components |
| `tests/` | Automated tests |
| `video/` | Source for the launch video, with its own packages |

## Make your change

1. Create a branch: `git switch -c fix-member-count`.
2. Keep the pull request to one fix or feature.
3. Add or update a test when you change behaviour in `src/lib/` or `src/content/`.
4. Run both checks. The build includes the type check.

   ```bash
   npm test
   npm run build
   ```

5. If you touched extraction, try it on a real group in WhatsApp Web. The automated tests use made-up HTML, so they
   can't catch a change in WhatsApp's page.
6. If you touched the popup, check it in light and dark mode, using only the keyboard, and with your system's
   reduced-motion setting on.

### Code conventions

- Write TypeScript and match the style of the code around you.
- Keep WhatsApp selectors in `src/content/selectors.ts`. Use roles, `title` attributes and page structure, not
  WhatsApp's class names, which change often.
- Reuse the components in `src/components/ui/`, and use Hugeicons for icons.
- Explain any new dependency in the pull request, since it adds to the size of the extension.
- Don't commit `dist/`, `release/`, `public/flags/` or `video/out/`. They are generated.

## When WhatsApp Web changes

If **Check** stops finding the members list, WhatsApp has probably changed its page. This is the most common cause of
breakage, and fixing it is one of the most useful things you can contribute. Follow
[Updating selectors](README.md#updating-selectors) in the README, and add a sample of the new HTML to
`tests/selectors.test.ts` with made-up names and numbers.

## Report a bug

Check the [known limitations](README.md#known-limitations) first. Then
[open an issue](https://github.com/DesignMerlin/Roll-call/issues/new) with:

- what you did, what you expected and what happened
- the exact error message, if there was one
- your Chrome version, operating system and Rollcall version
- the language WhatsApp Web is set to, and the rough size of the group

**Found a security or privacy problem?** Don't post it in a public issue. Use the contact details in the
[privacy policy](https://designmerlin.github.io/rollcall-privacy/) instead.

## Open a pull request

Push your branch to your fork and open a pull request against `main`. In the description, include:

- what changed and why
- how you tested it
- before and after screenshots for interface changes
- a link to the related issue, if there is one

GitHub runs the tests and the build on every pull request. Please get them passing before you ask for a review. The check also
fails if the extension's permissions change, so a newly agreed permission has to be added to `scripts/check-package.mjs`.

If your change affects what data Rollcall reads, stores or exports, say so clearly, because the privacy policy may
need updating too.

Please be respectful and assume good intent in issues and reviews.

## License

Rollcall is released under the [MIT License](LICENSE). By contributing, you agree that your contributions are
licensed under it too.
