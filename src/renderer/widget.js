'use strict';
// Wrapped in an IIFE: `window.api` is exposed by the preload via contextBridge as a
// NON-CONFIGURABLE global property, so a top-level `const api` would throw
// "Identifier 'api' has already been declared" and abort the whole script. Function
// scope lets the local binding shadow the global property safely.
(() => {
const api = window.api;
const strip = document.getElementById('strip');
const navLeft = document.getElementById('navLeft');
const navRight = document.getElementById('navRight');
const toastEl = document.getElementById('toast');
let toastTimer = null;

function toast(msg, isErr) {
  toastEl.textContent = msg;
  toastEl.classList.toggle('error', !!isErr);
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1400);
}

function el(tag, cls, txt) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt != null) e.textContent = txt;
  return e;
}

// Opens the settings popup anchored directly below the given element (a card, or
// the N button) by converting its viewport rect into absolute screen coordinates.
async function openPopupFor(id, anchorEl) {
  const r = anchorEl.getBoundingClientRect();
  let b = null;
  try { b = await api.getBounds(); } catch (_) {}
  const anchor = b
    ? { x: b.x + r.left, y: b.y + r.top, width: r.width, height: r.height }
    : null;
  api.openPopup(id, anchor);
}

async function render() {
  const memos = await api.listMemos();
  strip.innerHTML = '';
  if (!memos.length) {
    const es = el('div', 'empty-state');
    es.appendChild(el('b', null, 'No memos yet'));
    const hint = el('span'); hint.innerHTML = 'Press <b>N</b> to create one';
    es.appendChild(hint);
    strip.appendChild(es);
    updateNav();
    return;
  }
  for (const m of memos) strip.appendChild(buildCard(m));
  // Detect overflow after layout to enable the fade mask + scroll arrows.
  requestAnimationFrame(() => {
    strip.querySelectorAll('.card-body').forEach(b => {
      if (b.scrollHeight > b.clientHeight + 1) b.classList.add('overflow');
    });
    updateNav();
  });
}

function buildCard(m) {
  const card = el('div', 'card');
  card.dataset.id = m.id;

  const head = el('div', 'card-head');
  const title = el('span', 'card-title');
  if (m.title && m.title.trim()) {
    title.textContent = m.title;
  } else {
    title.textContent = '(Untitled)';
    title.classList.add('untitled');
  }
  const gear = el('button', 'gear', '⚙');
  gear.title = 'Settings';
  gear.addEventListener('click', (ev) => { ev.stopPropagation(); openPopupFor(m.id, card); });
  head.appendChild(title);
  head.appendChild(gear);

  const body = el('div', 'card-body');
  if (m.body && m.body.length) {
    body.textContent = m.body;
  } else {
    body.textContent = '(empty)';
    body.classList.add('empty');
  }

  card.appendChild(head);
  card.appendChild(body);
  return card;
}

async function copyMemo(card) {
  const res = await api.copyMemo(card.dataset.id);
  if (res && res.ok) {
    card.classList.remove('copied'); void card.offsetWidth; card.classList.add('copied');
    toast('Copied ✓  ' + res.length + ' chars');
  } else if (res && res.reason === 'empty') {
    toast('Nothing to copy', true);
  } else {
    toast('Copy failed', true);
  }
}

// ---- A click on a card copies it; a drag (>THRESH px) anywhere on the
// header/background/card moves the widget. The move itself is performed by the
// MAIN process from the real OS cursor position, so it can never feed back and
// grow the window. The renderer only detects the click-vs-drag intent here. ----
let gesture = null;
const THRESH = 4;

document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  if (e.target.closest('.icon-btn, .gear, .nav, .resize-handle')) return;
  gesture = { sx: e.screenX, sy: e.screenY, moved: false, card: e.target.closest('.card') };
  try { document.body.setPointerCapture(e.pointerId); } catch (_) {}
});

document.addEventListener('pointermove', (e) => {
  if (!gesture || gesture.moved) return; // once moving, the main process drives it
  if (Math.hypot(e.screenX - gesture.sx, e.screenY - gesture.sy) > THRESH) {
    gesture.moved = true;
    api.dragStart('move');
  }
});

function endGesture(e, cancelled) {
  if (!gesture) return;
  const g = gesture; gesture = null;
  try { if (e) document.body.releasePointerCapture(e.pointerId); } catch (_) {}
  if (g.moved) api.dragEnd();
  else if (!cancelled && g.card) copyMemo(g.card);
}
document.addEventListener('pointerup', (e) => endGesture(e, false));
document.addEventListener('pointercancel', (e) => endGesture(e, true));

// ---- Width resize from the left / right edge handles (also main-cursor driven). ----
function setupResize(handle, side) {
  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    api.dragStart(side === 'left' ? 'resize-left' : 'resize-right');
    const stop = (ev) => {
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
      try { handle.releasePointerCapture(ev.pointerId); } catch (_) {}
      api.dragEnd();
    };
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  });
}
setupResize(document.getElementById('resizeLeft'), 'left');
setupResize(document.getElementById('resizeRight'), 'right');

// ---- Mouse wheel scrolls the card strip horizontally. ----
strip.addEventListener('wheel', (e) => {
  const delta = e.deltaY !== 0 ? e.deltaY : e.deltaX;
  if (delta !== 0) { strip.scrollLeft += delta; e.preventDefault(); }
  updateNav();
}, { passive: false });

// ---- Nav arrows. ----
function pageScroll(dir) {
  strip.scrollBy({ left: dir * Math.max(160, strip.clientWidth * 0.8), behavior: 'smooth' });
  setTimeout(updateNav, 240);
}
navLeft.addEventListener('click', () => pageScroll(-1));
navRight.addEventListener('click', () => pageScroll(1));
function updateNav() {
  const max = strip.scrollWidth - strip.clientWidth - 1;
  navLeft.disabled = strip.scrollLeft <= 0;
  navRight.disabled = strip.scrollLeft >= max;
}
strip.addEventListener('scroll', updateNav);
window.addEventListener('resize', updateNav);

// ---- Top bar buttons. ----
document.getElementById('newBtn').addEventListener('click', (ev) => openPopupFor(null, ev.currentTarget));
document.getElementById('closeBtn').addEventListener('click', () => api.closeWidget());

api.onChanged(() => render());
render();
})();
