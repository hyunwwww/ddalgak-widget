# Changelog — Ddalgak Widget

All notable work on the project. Dates are local (2026).

---

## 2026-05-28

### v1.0.0 — Initial build
A PC desktop clipboard-snippet widget built from the reference drawing (`딸깍위젯.pdf`),
English UI. Stack: **Electron + electron-builder (NSIS installer)**.

Features (per `SPEC.md`):
- Horizontal strip of memo cards (title + body + ⚙ gear).
- Click a card body → copies the **full** stored text to the clipboard (not just the
  visible part); overflowing text shows a fade/blur cut-off.
- Mouse-wheel + ‹ › arrows scroll the strip horizontally.
- **N** button creates a new memo; ⚙ opens the settings popup (pop1) with Title, scrollable
  Content, Delete, Save.
- Drag to move; edge handles to resize width.
- First-launch seeds a "Sample Memo / Click here to copy" card.
- 30 edge/bug cases handled (`EDGE_CASES.md`): atomic writes + corrupt-file recovery,
  off-screen/multi-monitor clamping, single-instance lock, delete confirmation, etc.
- Output: `dist/Ddalgak Widget Setup 1.0.0.exe` (NSIS, unsigned).

### Fix — "nothing was clickable"
- **Cause:** `const api = window.api;` at the top of the renderer scripts collided with the
  non-configurable `window.api` global created by `contextBridge` → `SyntaxError` aborted the
  whole script, so no event listeners attached.
- **Fix:** wrapped `widget.js` / `popup.js` bodies in an IIFE so `api` is function-scoped.
- **Lesson:** verifying the main process booted is not enough — the renderer must be verified
  too. Added a headless renderer probe.

### Revision 2 — layout refinements
- Header (topbar) height reduced to ~2/3 (≈28.8px).
- Overall widget height reduced to 2/3 (default 240 → 160px).
- Settings popup now opens **attached directly below the clicked card** (anchored to the
  card's screen position; below the N button for new memos), clamped to the display and
  flipped above the card if it would overflow the bottom — no longer screen-centered.

### Revision 3 — behavior fixes
- **Fix — header grew infinitely on click/drag.** Move/resize previously used DOM
  `e.screenX`, which feeds back on a transparent frameless window (moving the window changes
  the cursor's window-relative coords → another move → runaway). Now move/resize are driven by
  the **real OS cursor** (`screen.getCursorScreenPoint()`) in the main process; geometry math
  extracted to a pure, unit-tested module (`src/main/dragMath.js`). Resize handles moved below
  the header so a header click can never land on one.
- **Stays behind other apps.** The widget is no longer always-on-top; it is a non-activating
  desktop widget (`focusable:false` + `showInactive`), so clicking it or another app never
  raises it above other windows. Reachable via the tray icon. The settings popup remains
  focusable + on top so it stays usable.

### Revision 4 — back-by-default + click-to-front; size migration
- **Click brings it to the front.** The widget is focusable again and starts in the background
  (shown inactive); clicking it raises it to the front like a normal window (no longer
  permanently non-activating). Still not always-on-top.
- **Height now actually shrinks for existing installs.** `state.json` gained a layout version;
  an older saved size is migrated to the current default on launch (position kept), so the 2/3
  height applies even though `state.json` persists in `%APPDATA%` across installs.

### Revision 5 — card readability + popup save
- Removed the persistent "Click to copy" hint text on cards.
- Slimmer header + tighter card padding/margins so ~4 lines of body are visible.
- Card width reduced to 4/5 (200 → 160px).
- App corner radius reduced ~20% (16 → 13px); panel background made ~30% translucent
  (opacity 0.94 → 0.7).
- pop1: **Enter saves** (Shift+Enter inserts a newline in the body).

### Testing
- Added **Playwright** Electron E2E (`tests/e2e.js`, `npm test`) — drives real clicks, reads
  the OS clipboard and real window geometry. **20/20 checks pass**, including the
  header-does-not-grow regression and the behind-other-apps assertions.
- Added pure unit tests for drag geometry (`tests/drag-math.test.js`) — **7/7 pass**,
  including max-width clamp / "same delta → same bounds" (proves no feedback growth).

### Build artifacts
- `dist/Ddalgak Widget Setup 1.0.0.exe` — last rebuilt 07:09 with all of the above.
- Note: unsigned, so Windows SmartScreen shows a "More info → Run anyway" prompt on install.
