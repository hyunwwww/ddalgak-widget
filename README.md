# Ddalgak Widget

A clean, interactive desktop widget that keeps your text snippets as cards —
**click a card to copy its full text** to the clipboard.

![Ddalgak Widget](screenshot/074030.png)

## Features

- **Click a card body → copies the full text** (not just the visible part).
- Overflowing text fades out; each card shows ~4 lines.
- **Mouse wheel** and **‹ / ›** arrows scroll the card strip horizontally.
- **N** button creates a new memo; the **⚙** gear edits one.
- Settings popup opens **right below the clicked card** — Enter saves
  (Shift+Enter for a newline), Delete removes.
- **Drag** to move, grab the side **edges** to resize.
- Sits **behind other apps** like a desktop widget; **click it to bring it to the front**.
- Reachable from the system **tray** (Show / New Memo / Quit).

## Getting started

```bash
git clone https://github.com/hyunwwww/ddalgak-widget.git
cd ddalgak-widget
npm install

npm start          # run from source
npm run dist       # build the Windows installer -> dist/Ddalgak Widget Setup 1.0.0.exe
```

## Tests

```bash
npm test                       # Playwright end-to-end UI tests
node tests/drag-math.test.js   # move/resize geometry unit tests
```

## Docs

- [`SPEC.md`](SPEC.md) — full functional specification
- [`EDGE_CASES.md`](EDGE_CASES.md) — edge/bug cases handled
- [`CHANGELOG.md`](CHANGELOG.md) — development history

> The installer is unsigned, so Windows SmartScreen may show a
> "More info → Run anyway" prompt on first install.
