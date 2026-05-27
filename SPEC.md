# Ddalgak Widget — Complete Functional Specification

Derived strictly from the reference image (`딸깍위젯.pdf`). Every annotation in the
drawing is mapped to a numbered requirement below. UI language: **English**.

The screen has three depicted states:
- **(A) Main widget** — the always-on-top horizontal bar of memo cards.
- **(B) Settings popup (pop1)** — opens from a card's gear button or the N button.
- **(C) First-install state** — what the widget shows on the very first launch.

---

## A. Main widget (the horizontal bar)

### A1. Card strip (the row of memo cards)
- A1.1 The widget shows a **horizontal row of memo cards**. The drawing shows several:
  "코딩지시용 프롬프트", "이름미지정", "Loop 작업지시 3m", "리팩토링 프롬프트", "메모", and a
  partially-visible one on the far right.
- A1.2 Each card displays a **title** at the top and the memo's **body text** below it.
- A1.3 There are **more cards than fit** on screen → the strip is horizontally scrollable.

### A2. Card title
- A2.1 Each card shows its **title** in the header (annotation: "제목입력시여기반환" — the title
  typed in the popup is reflected here).
- A2.2 The title shown on the card is the same value entered in the popup's title field
  (annotation in pop1: "Main에 뜨는 제목" — the title that appears in Main).

### A3. Click body → copy to clipboard  *(core feature)*
- A3.1 Clicking the **body area** of a card copies that memo to the clipboard
  (annotation: "본문부분클릭시 클립보드로 자동복사").
- A3.2 It copies the **entire content, not only the visible portion**
  (annotation: "보이는부분만 복사가 아닌 전체 내용이복사"). Even if the card visually truncates the
  text, the full stored text is copied.

### A4. Overflow fade / blur
- A4.1 When a card's content **does not fully fit in the frame**, the cut-off edge shows a
  **blurry / faded truncation effect** (annotation: "프레임에 다안들어오면 흐릿하게 짤리는효과").
  This is the rightmost partially-shown card in the drawing.

### A5. Horizontal scroll
- A5.1 The card strip **scrolls left/right** (annotation: "좌우 스크롤가능").
- A5.2 Scrolling is done by **hovering over the widget and using the mouse wheel**
  (annotation: "위젯위에 올리고마우스휠").
- A5.3 There are **left/right arrow controls** (‹ ›) on the sides of the strip for scrolling
  (drawn as arrows on both ends of the bar, and on the first-install card).

### A6. Settings (gear) button — per card
- A6.1 Each card has a **gear/settings button** ⚙ (annotation: "설정버튼").
- A6.2 Clicking a card's gear **opens the settings popup (pop1)** pre-loaded with that card's
  data (the drawing shows pop1 displaying the "코딩지시용 프롬프트" card's contents).

### A7. N button — new memo
- A7.1 There is an **"N" button** at the top-right (annotation: "신규생성").
- A7.2 Pressing N **opens pop1** for creating a new memo (annotation: "누르면 pop1 열림").

### A8. Move the widget
- A8.1 **Dragging inside the widget moves the widget's position**
  (annotation: "위젯 안쪽 드래그해서 위젯위치 이동가능").

### A9. Resize the widget
- A9.1 **Grabbing the border and dragging left/right resizes the widget**
  (annotation: "보더잡고 좌우로 잡고크기조절가능"). The width is adjustable.

### A10. Always-on-top desktop widget
- A10.1 It is a **PC desktop widget** (label: "PC화면") — a floating panel on the desktop,
  not a normal windowed app.

---

## B. Settings popup — pop1

Opened by a card's gear (A6) or the N button (A7).
(Annotation: "설정버튼 클릭시 뜨는 창 (pop1)".)

### B1. Title input
- B1.1 A labeled **"제목입력" (Title) text input** (drawing shows it containing
  "코딩지시용 프롬프트").
- B1.2 The value entered here becomes the **card's title in Main** (annotation: "Main에 뜨는 제목").

### B2. Body input
- B2.1 A large **multi-line text area** for the memo body (drawing shows the full prompt text).
- B2.2 The body text area is **scrollable** (annotation: "스크롤가능").

### B3. Delete button
- B3.1 A red **"삭제" (Delete)** button at the bottom-left that removes this memo.

### B4. Save button
- B4.1 A blue **"저장" (Save)** button at the bottom-right that saves the title + body.
- B4.2 Saving updates the corresponding card in Main (or creates it, if opened via N).

---

## C. First-install state

(Label: "Widget 처음 설치시화면" — the widget's first-install screen.)
- C1.1 On first launch the widget shows a **single sample memo card**.
- C1.2 The sample card's title is **"샘플메모" (Sample Memo)**.
- C1.3 Its body reads **"여기를눌러 복사하세요" (Click here to copy)**.
- C1.4 The sample card has the same gear ⚙, the N button, and the ‹ › scroll arrows.

---

## Behavior summary (the click-map the user expects to work)

| Element                     | Action            | Result                                            |
|-----------------------------|-------------------|---------------------------------------------------|
| Card **body**               | Click             | Copy the **full** memo text to clipboard (A3)     |
| Card **gear** ⚙             | Click             | Open pop1 for that card (A6)                       |
| **N** button                | Click             | Open pop1 to create a new memo (A7)               |
| **‹ / ›** arrows            | Click             | Scroll the strip left / right (A5.3)              |
| Widget body                 | Mouse wheel       | Scroll the strip horizontally (A5)                |
| Widget body                 | Drag              | Move the widget on screen (A8)                    |
| Widget **border**           | Drag left/right   | Resize widget width (A9)                          |
| pop1 **Title** field        | Type              | Sets the card title (B1)                          |
| pop1 **Content** area       | Type / scroll     | Edits the memo body; scrollable (B2)              |
| pop1 **Delete**             | Click             | Delete the memo (B3)                              |
| pop1 **Save**               | Click             | Save title + body, refresh Main (B4)              |

---

## Revision 2 — refinements

- **R1. Header height → 2/3.** The topbar (header) height is reduced to about two-thirds of
  the original (slimmer padding, smaller controls).
- **R2. Overall height → 2/3.** The default widget height is reduced to two-thirds
  (240 → 160 px). Minimum height lowered accordingly.
- **R3. pop1 anchors below the card.** The settings popup opens **attached directly below the
  clicked card** (anchored to that card's on-screen rect), **not** centered on the screen.
  Opening via the N button anchors below the N button. If the popup would overflow the bottom
  of the display it flips to open **above** the card, and it is clamped horizontally to stay
  fully on-screen.

---

## Revision 3 — refinements

- **R4. Behind by default, click to front.** The widget is **not** always-on-top and starts in
  the background (shown inactive), so it does not cover other apps. It is focusable, so
  **clicking it raises it to the front** like a normal window. Reachable via the tray icon.
- **R6. Size migration.** `state.json` carries a layout version; when it predates the current
  version the saved size is replaced with the current default (position kept), so size changes
  (e.g. the 2/3 height) take effect even though `state.json` persists across installs.
- **R5. Fix — header no longer grows infinitely.** Move and resize are now driven by the real
  OS cursor position in the main process (not DOM event coordinates), which removes the
  feedback loop that made the widget grow when the header was clicked. Resize handles also start
  below the header so a header click can never land on one.
