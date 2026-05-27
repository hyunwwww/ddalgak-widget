# Edge Cases & Bug Cases — handled

This document enumerates the edge/bug cases considered for the Ddalgak clipboard-snippet
widget and where each is handled.

## Data / persistence
1. **First launch (no data file)** → seed a single sample memo ("Sample Memo" / "Click here to copy"). `store.js: ensureSeed()`
2. **All memos deleted (file present, empty array)** → show empty state, do NOT reseed. `widget.js: render()`
3. **Corrupt / unparseable data file** → back it up as `*.corrupt-<ts>` and reset to defaults. `store.js: readJson()`
4. **Crash mid-write corruption** → atomic write (temp file + rename). `store.js: writeJson()`
5. **Missing userData dir** → created on demand. `store.js`

## Memo content
6. **Empty title** → shown as "(Untitled)" in the card header; saving allowed if body non-empty. `widget.js`, `popup.js`
7. **Empty body** → card shows muted placeholder; clicking copy does nothing and shows a "Nothing to copy" toast. `widget.js: copyMemo()`
8. **Both title and body empty** → Save button disabled. `popup.js: validate()`
9. **Very long body (overflow)** → fixed card height + bottom fade/blur mask; FULL text still copied (not just visible). `widget.css .card-body`, `main.js clipboard:copy reads full body from store`
10. **Long title** → ellipsis truncation in header. `widget.css .card-title`
11. **Newlines / tabs / whitespace** → preserved exactly on copy (copied from stored source). 
12. **Unicode / emoji / CJK** → preserved; clipboard uses `clipboard.writeText`.
13. **Clipboard write failure** → caught, shows error toast. `main.js`, `widget.js`

## Window: move / resize / position
14. **Resize below min / above max width** → clamped (min 260, max = display work-area width). `main.js: clampBounds()`
15. **Resize height out of range** → clamped (min 140, max = work-area height).
16. **Drag window off-screen** → clamped so it stays within the combined display area with a visible margin. `main.js: clampBounds()`
17. **Multi-monitor** → restored bounds validated against ALL displays; reset to default if off every display. `windowState.js: validate()`
18. **Click vs drag ambiguity** → 4px movement threshold distinguishes a copy-click from a window-move. `widget.js: pointer gesture`
19. **DPI / scaling** → bounds are in DIP; Electron handles scaling.

## Interaction
20. **Mouse-wheel over widget** → vertical wheel scrolls the card strip horizontally. `widget.js: wheel handler`
21. **Nav arrows at the ends** → disabled when no further scroll possible. `widget.js: updateNav()`
22. **Settings popup already open** → focus the existing popup instead of opening a duplicate. `main.js: openPopup()`
23. **Popup parent (widget) closed** → popup closes with it (child window). `main.js`
24. **Delete confirmation** → confirm dialog prevents accidental data loss. `popup.js`
25. **Escape in popup** → closes without saving. `popup.js`
26. **Ctrl+Enter in popup** → saves. `popup.js`
27. **Rapid repeated copy clicks** → toast simply re-triggers; no stacking. `widget.js`
28. **Second app instance** → single-instance lock focuses the existing widget instead. `main.js`
29. **No way to quit a frameless widget** → tray icon (Show/Hide/Quit) + right-click context menu + hover close button. `main.js`, `widget.js`
30. **Window state save spam** → debounced persistence on move/resize; flushed on close. `main.js`
31. **Window grows infinitely on header click/drag** → move/resize are driven by the real OS cursor (`screen.getCursorScreenPoint`) in the main process, not DOM event coords, so there is no coordinate feedback loop; resize handles also start below the header. `main.js: startDrag()`, `dragMath.js`, `widget.css .resize-handle`
32. **Widget should stay behind other apps** → non-activating window (`focusable:false` + `showInactive`), not always-on-top; reachable via tray. `main.js: createWidget/sendToBack`
33. **Stuck drag (pointerup lost)** → main-process drag loop self-cancels after a 30s safety cap and on window close. `main.js: startDrag()`
