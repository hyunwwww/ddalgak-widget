'use strict';
// See widget.js: contextBridge exposes `api` as a non-configurable global, so a
// top-level `const api` would crash the script. Scope it inside an IIFE.
(() => {
const api = window.api;
const titleEl = document.getElementById('title');
const bodyEl = document.getElementById('body');
const saveBtn = document.getElementById('saveBtn');
const deleteBtn = document.getElementById('deleteBtn');
const popTitle = document.getElementById('popTitle');
let currentId = null;

function validate() {
  // Allow saving when there is something to save (title or body non-empty).
  saveBtn.disabled = !(titleEl.value.trim().length > 0 || bodyEl.value.length > 0);
}

async function load(id) {
  currentId = id || null;
  if (currentId) {
    const m = await api.getMemo(currentId);
    if (m) { titleEl.value = m.title || ''; bodyEl.value = m.body || ''; }
    else { titleEl.value = ''; bodyEl.value = ''; }
    popTitle.textContent = 'Edit Memo';
    deleteBtn.disabled = false;
  } else {
    titleEl.value = ''; bodyEl.value = '';
    popTitle.textContent = 'New Memo';
    deleteBtn.disabled = true;
  }
  validate();
  titleEl.focus();
}

async function doSave() {
  if (saveBtn.disabled) return;
  saveBtn.disabled = true;
  await api.save({ id: currentId, title: titleEl.value, body: bodyEl.value });
  api.close();
}

async function doDelete() {
  if (!currentId) return;
  if (await api.confirmDelete()) { await api.remove(currentId); api.close(); }
}

titleEl.addEventListener('input', validate);
bodyEl.addEventListener('input', validate);
saveBtn.addEventListener('click', doSave);
deleteBtn.addEventListener('click', doDelete);
document.getElementById('cancelBtn').addEventListener('click', () => api.close());
document.getElementById('cancelX').addEventListener('click', () => api.close());

document.addEventListener('keydown', (e) => {
  // Enter saves; Shift+Enter inserts a newline in the body so multi-line memos
  // are still possible.
  if (e.key === 'Escape') { e.preventDefault(); api.close(); }
  else if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); doSave(); }
});

// Re-load when an already-open popup is retargeted to another memo.
api.onSet((id) => load(id));

(async () => { load(await api.getId()); })();
})();
